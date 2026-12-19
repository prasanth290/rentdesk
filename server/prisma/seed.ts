import { prisma } from "../src/lib/prisma.js";
import { runAsSystem, runAsTenant } from "../src/lib/tenant.js";
import { addDays, computePricing, todayInKolkata } from "@aeoncare/shared";
import { createAdjustmentOrder } from "../src/services/adjustmentOrders.service.js";
import { nextInventoryOrderId } from "../src/services/numbering.service.js";
import { createPurchaseOrder, updatePurchaseOrder, recordPurchaseOrderPayment } from "../src/services/purchaseOrders.service.js";
import { createTransferOrder, updateTransferOrder } from "../src/services/transferOrders.service.js";
import { createReturnOrder } from "../src/services/returnOrders.service.js";


const GST_BP = 1800; // 18.00%

// Flat/Hour prices aren't given exact figures in the PRD's confirmed sample catalog
// (only Day/Month prices are confirmed) — these are reasonable placeholder figures
// for the methods the PRD lists as available per asset. Rupee figures below are
// converted to paise (cents) at seed time.
const ASSETS = [
  {
    name: "AC9983 – Basic Foldable Wheelchair Vissco",
    barcode: "AC9983",
    category: "Wheelchairs",
    methods: [
      { method: "Day", price: 100 },
      { method: "Month", price: 1800 },
    ],
    purchasePrice: 9500,
    hsnCode: "9021",
  },
  {
    name: "ACHB435 – Three Function Cot Manual w/ Wheel",
    barcode: "ACHB435",
    category: "Hospital Bed",
    methods: [
      { method: "Day", price: 200 },
      { method: "Month", price: 6000 },
      { method: "Flat", price: 15000 },
    ],
    purchasePrice: 32000,
    hsnCode: "9402",
  },
  {
    name: "ACHB475 – Double Function Cot Manual w/ Wheel",
    barcode: "ACHB475",
    category: "Hospital Bed",
    methods: [
      { method: "Day", price: 133 },
      { method: "Month", price: 4000 },
      { method: "Flat", price: 10000 },
    ],
    purchasePrice: 24000,
    hsnCode: "9402",
  },
  {
    name: "ACHB9046 – Three Function Cot Electric w/ Wheel",
    barcode: "ACHB9046",
    category: "Hospital Bed",
    methods: [
      { method: "Day", price: 233 },
      { method: "Month", price: 7000 },
      { method: "Flat", price: 18000 },
    ],
    purchasePrice: 48000,
    hsnCode: "9402",
  },
  {
    name: "ACWC110A – Basic Electric Wheelchair for Rent",
    barcode: "ACWC110A",
    category: "Wheelchairs",
    methods: [
      { method: "Day", price: 233 },
      { method: "Month", price: 7000 },
      { method: "Flat", price: 18000 },
    ],
    purchasePrice: 42000,
    hsnCode: "9021",
  },
  {
    name: "EVOX – Oxygen Concentrator 5-Litre",
    barcode: "EVOX",
    category: "Respiratory",
    methods: [
      { method: "Day", price: 233 },
      { method: "Month", price: 7000 },
      { method: "Flat", price: 18000 },
    ],
    purchasePrice: 39000,
    hsnCode: "9019",
  },
] as const;

const PLACEHOLDER_IMAGE = "https://placehold.co/400x300/0F5D52/FFFFFF?text=AeonCare";

function toCents(rupees: number): number {
  return Math.round(rupees * 100);
}

function priceWithGstCents(priceCents: number, gstBp: number): number {
  return Math.round((priceCents * (10000 + gstBp)) / 10000);
}

const CUSTOMERS = [
  { name: "Ganesh Iyer", mobile: "9840011122" },
  { name: "Girija Nair", mobile: "9840011123" },
  { name: "Suresh Kumar", mobile: "9840011124" },
  { name: "Meena Pillai", mobile: "9840011125" },
  { name: "Arvind Rajan", mobile: "9840011126" },
  { name: "Lakshmi Devi", mobile: "9840011127" },
  { name: "Kavitha Ram", mobile: "9840011128" },
  { name: "Bala Subramaniam", mobile: "9840011129" },
  { name: "Divya Krishnan", mobile: "9840011130" },
  { name: "Ramesh Chandran", mobile: "9840011131" },
] as const;

const RENTAL_PURPOSES = [
  "Post-surgery home care",
  "Elderly mobility support",
  "ICU-to-home transition",
  "Short-term respiratory support",
  "Physiotherapy recovery",
];

async function main() {
  console.log("Clearing existing data...");
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.rentoutLineItem.deleteMany();
  await prisma.rentoutPricing.deleteMany();
  await prisma.rentout.deleteMany();
  await prisma.counter.deleteMany();
  await prisma.returnOrderItem.deleteMany();
  await prisma.returnOrder.deleteMany();
  await prisma.purchaseOrderPayment.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.transferOrderItem.deleteMany();
  await prisma.transferOrder.deleteMany();
  await prisma.adjustmentOrderItem.deleteMany();
  await prisma.adjustmentOrder.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.stock.deleteMany();
  await prisma.assetImage.deleteMany();
  await prisma.calculationMethod.deleteMany();
  await prisma.packageItem.deleteMany();
  await prisma.assetLink.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.category.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.customerCategory.deleteMany();
  await prisma.user.deleteMany();
  await prisma.branch.deleteMany();

  console.log("Seeding reference data...");
  const [porur, annaNagar] = await Promise.all([
    prisma.branch.create({ data: { name: "AeonCare Porur" } }),
    prisma.branch.create({ data: { name: "AeonCare Anna Nagar" } }),
  ]);

  const categoryNames = ["Wheelchairs", "Hospital Bed", "Respiratory"];
  const categories = new Map<string, { id: number }>();
  for (const name of categoryNames) {
    categories.set(name, await prisma.category.create({ data: { name } }));
  }

  const brand = await prisma.brand.create({ data: { name: "AeonCare" } });

  const userSpecs = [
    { name: "Priya Raman", role: "Operations Manager" },
    { name: "Karthik Selvam", role: "Staff" },
    { name: "Divya Menon", role: "Staff" },
    { name: "Arjun Bala", role: "Accounts" },
  ];
  const users = await Promise.all(userSpecs.map((u) => prisma.user.create({ data: u })));

  console.log("Seeding customer categories...");
  const customerCategoryNames = ["Regular", "Corporate", "VIP"];
  const customerCategories = new Map<string, { id: number }>();
  for (const name of customerCategoryNames) {
    customerCategories.set(name, await prisma.customerCategory.create({ data: { name } }));
  }

  console.log("Seeding customers...");
  const customerAddressLines = CUSTOMERS.map((_, i) => `${12 + i}, ${i % 2 === 0 ? "Anna Salai" : "GST Road"}, Chennai, Tamil Nadu, 600001`);
  const customers = await Promise.all(
    CUSTOMERS.map((c, i) => {
      const addressLine1 = `${12 + i}, ${i % 2 === 0 ? "Anna Salai" : "GST Road"}`;
      return prisma.customer.create({
        data: {
          customerType: i % 5 === 0 ? "business" : "individual",
          name: c.name,
          mobile: c.mobile,
          email: `${c.name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
          customerCategoryId: customerCategories.get(customerCategoryNames[i % customerCategoryNames.length])!.id,
          isActive: true,
          verified: i % 3 !== 0,
          homeBranchId: i % 2 === 0 ? porur.id : annaNagar.id,
          addresses: {
            create: [
              {
                addressLine1,
                city: "Chennai",
                state: "Tamil Nadu",
                country: "India",
                zipCode: "600001",
                addressType: "Home",
                isBillingAddress: true,
                isShippingAddress: true,
              },
            ],
          },
        },
      });
    }),
  );
  const customerAddressById = new Map<number, string>(customers.map((c, i) => [c.id, customerAddressLines[i]]));

  console.log("Seeding assets...");
  const assetByBarcode = new Map<string, { id: number }>();
  for (const spec of ASSETS) {
    const purchasePriceCents = toCents(spec.purchasePrice);
    const asset = await prisma.asset.create({
      data: {
        name: spec.name,
        barcode: spec.barcode,
        purchasePriceCents,
        purchaseDate: addDays(todayInKolkata(), -400),
        unit: "Piece",
        description: `${spec.name} — AeonCare rental fleet unit.`,
        brandId: brand.id,
        model: spec.barcode,
        categoryId: categories.get(spec.category)!.id,
        hsnCode: spec.hsnCode,
        depositCents: Math.round(purchasePriceCents * 0.1),
        gstPercentBasisPoints: GST_BP,
        discountType: null,
        discountValue: null,
        noInventoryTracking: false,
        enableSerialNumber: false,
        images: { create: [{ url: PLACEHOLDER_IMAGE, sortOrder: 0 }] },
        calculationMethods: {
          create: spec.methods.map((m) => {
            const priceCents = toCents(m.price);
            return { method: m.method, priceCents, priceWithGstCents: priceWithGstCents(priceCents, GST_BP) };
          }),
        },
        stocks: {
          create: [
            { branchId: porur.id, quantity: 1, underMaintenance: 0 },
            { branchId: annaNagar.id, quantity: 0, underMaintenance: 0 },
          ],
        },
      },
    });
    assetByBarcode.set(spec.barcode, asset);
  }

  console.log("Backfilling asset-creation adjustment orders...");
  const seedStocks = await prisma.stock.findMany({ where: { quantity: { gt: 0 } } });
  for (const stock of seedStocks) {
    const adjId = await nextInventoryOrderId("adjustment");
    await prisma.adjustmentOrder.create({
      data: {
        id: adjId,
        adjustmentDate: addDays(todayInKolkata(), -400),
        branchId: stock.branchId,
        source: "asset_creation",
        reason: "Initial stock on asset creation",
        status: "approved",
        items: { create: [{ assetId: stock.assetId, quantity: stock.quantity }] },
      },
    });
  }

  console.log("Seeding suppliers...");
  const [medEquip, mobilityMart, respiroSupply] = await Promise.all([
    prisma.supplier.create({ data: { name: "MedEquip Distributors", contactInfo: "sales@medequip.example, 044-4001 2233" } }),
    prisma.supplier.create({ data: { name: "Mobility Mart Chennai", contactInfo: "orders@mobilitymart.example, 044-4009 8877" } }),
    prisma.supplier.create({ data: { name: "Respiro Supply Co.", contactInfo: "contact@respirosupply.example, 044-4550 1122" } }),
  ]);

  const today = todayInKolkata();

  interface RentoutSpec {
    id: string;
    type: "rentout" | "quotation";
    customer: (typeof CUSTOMERS)[number]["name"];
    asset: (typeof ASSETS)[number]["barcode"];
    status: string;
    from: number;
    to: number;
    branch: { id: number };
  }

  const rentoutSpecs: RentoutSpec[] = [
    { id: "R100001", type: "rentout", customer: "Ganesh Iyer", asset: "AC9983", status: "Ongoing", from: -2, to: 3, branch: porur },
    { id: "R100002", type: "rentout", customer: "Girija Nair", asset: "ACWC110A", status: "Upcoming", from: 0, to: 4, branch: porur },
    { id: "R100003", type: "rentout", customer: "Suresh Kumar", asset: "EVOX", status: "Ongoing", from: -5, to: 0, branch: annaNagar },
    { id: "R100004", type: "rentout", customer: "Meena Pillai", asset: "ACHB9046", status: "Overdue", from: -10, to: -3, branch: porur },
    { id: "R100005", type: "rentout", customer: "Arvind Rajan", asset: "ACHB435", status: "Completed", from: -20, to: -15, branch: porur },
    { id: "R100006", type: "rentout", customer: "Lakshmi Devi", asset: "ACHB475", status: "Completed", from: -14, to: -8, branch: annaNagar },
    { id: "R100007", type: "rentout", customer: "Kavitha Ram", asset: "AC9983", status: "Draft", from: 7, to: 10, branch: porur },
    { id: "R100008", type: "rentout", customer: "Bala Subramaniam", asset: "ACHB435", status: "Delivered", from: -1, to: 3, branch: porur },
    { id: "R100009", type: "rentout", customer: "Divya Krishnan", asset: "ACHB475", status: "Pending Cancel", from: 2, to: 6, branch: porur },
    { id: "R100010", type: "rentout", customer: "Ramesh Chandran", asset: "ACHB9046", status: "Postponed", from: 10, to: 14, branch: annaNagar },
    { id: "R100011", type: "rentout", customer: "Ganesh Iyer", asset: "EVOX", status: "Cancelled", from: 1, to: 5, branch: porur },
    { id: "R100012", type: "rentout", customer: "Girija Nair", asset: "ACWC110A", status: "Completed", from: -25, to: -20, branch: porur },
    { id: "R100013", type: "rentout", customer: "Suresh Kumar", asset: "ACHB435", status: "Partially delivered", from: -3, to: 2, branch: annaNagar },
    { id: "Q100001", type: "quotation", customer: "Meena Pillai", asset: "AC9983", status: "Draft", from: 5, to: 8, branch: porur },
    { id: "Q100002", type: "quotation", customer: "Lakshmi Devi", asset: "ACHB475", status: "Upcoming", from: 3, to: 6, branch: porur },
    { id: "Q100003", type: "quotation", customer: "Kavitha Ram", asset: "EVOX", status: "Postponed", from: 9, to: 12, branch: annaNagar },
    { id: "Q100004", type: "quotation", customer: "Bala Subramaniam", asset: "ACWC110A", status: "Cancelled", from: -5, to: -2, branch: porur },
  ];

  console.log("Seeding rentouts + quotations...");
  const createdIds: string[] = [];
  for (const [i, spec] of rentoutSpecs.entries()) {
    const user = users[i % users.length];
    const assignedUser = users[(i + 1) % users.length];
    const customer = customers.find((c) => c.name === spec.customer)!;
    const assetSpec = ASSETS.find((a) => a.barcode === spec.asset)!;
    const asset = assetByBarcode.get(spec.asset)!;
    const dayMethod = assetSpec.methods.find((m) => m.method === "Day")!;
    const days = Math.max(1, spec.to - spec.from);

    const assetPriceCents = priceWithGstCents(toCents(dayMethod.price), GST_BP);
    const totalPriceCents = assetPriceCents * days;
    const depositCents = Math.round(toCents(assetSpec.purchasePrice) * 0.1);

    const hasDiscount = i % 4 === 0;
    const hasShipping = i % 3 !== 0;
    const roundOff = i % 2 === 0;

    const shippingAmountCents = hasShipping ? 15000 : 0;
    const labourChargesCents = i % 5 === 0 ? 10000 : 0;

    const pricingResult = computePricing({
      rentAmountCents: totalPriceCents,
      discountType: hasDiscount ? "percent" : null,
      discountValue: hasDiscount ? 1000 : 0, // 10.00%
      shippingAmountCents,
      labourChargesCents,
      gstEnabled: true,
      gstPercentBasisPoints: GST_BP,
      roundOffEnabled: roundOff,
      roundOffMode: "nearest_one",
    });

    await prisma.rentout.create({
      data: {
        id: spec.id,
        type: spec.type,
        status: spec.status,
        customerId: customer.id,
        assignedToId: assignedUser.id,
        createdById: user.id,
        rentoutMethod: "day_hour",
        transportDate: spec.type === "rentout" ? addDays(today, spec.from) : null,
        transportType: spec.type === "rentout" ? (i % 2 === 0 ? "Delivery" : "Customer Pickup") : null,
        bookingDate: addDays(today, spec.from - 3),
        rentFrom: addDays(today, spec.from),
        rentTo: addDays(today, spec.to),
        rentalDurationValue: days,
        rentalDurationUnit: "day",
        referralPerson: i % 6 === 0 ? "Dr. Anand Clinic" : null,
        sourceCode: ["WEBSITE", "PHONE", "WALK-IN"][i % 3],
        branchId: spec.branch.id,
        billingAddress: customerAddressById.get(customer.id) ?? null,
        shippingAddress: customerAddressById.get(customer.id) ?? null,
        rentalPurpose: RENTAL_PURPOSES[i % RENTAL_PURPOSES.length],
        notes: i % 4 === 1 ? "Handle with care — patient is bed-bound." : null,
        termsTemplate: "Standard Rental Terms v1",
        orderSource: "direct",
        lineItems: {
          create: [
            {
              assetId: asset.id,
              unit: "Day",
              transportDate: spec.type === "rentout" ? addDays(today, spec.from) : null,
              rentFrom: addDays(today, spec.from),
              rentTo: addDays(today, spec.to),
              qty: 1,
              branchId: spec.branch.id,
              serialNo: null,
              assetPriceCents,
              totalPriceCents,
              depositCents,
              totalDepositCents: depositCents,
              comment: null,
            },
          ],
        },
        pricing: {
          create: {
            rentAmountCents: pricingResult.rentAmountCents,
            discountType: hasDiscount ? "percent" : null,
            discountValue: hasDiscount ? 1000 : 0,
            shippingAmountCents,
            labourChargesCents,
            gstEnabled: true,
            gstPercentBasisPoints: GST_BP,
            cgstAmountCents: pricingResult.cgstAmountCents,
            sgstAmountCents: pricingResult.sgstAmountCents,
            roundOffEnabled: roundOff,
            roundOffMode: "nearest_one",
            totalAmountCents: pricingResult.totalAmountCents,
            grandTotalCents: pricingResult.grandTotalCents,
            depositTotalCents: depositCents,
          },
        },
      },
    });
    createdIds.push(spec.id);

    // Payments: deposit on booking for anything past Draft, plus a payment/refund reflecting status.
    if (spec.status !== "Draft") {
      await prisma.payment.create({
        data: {
          rentoutId: spec.id,
          amountCents: depositCents,
          paymentDate: addDays(today, spec.from - 3),
          paidBy: customer.name,
          paymentPurpose: "deposit",
          paymentMode: i % 2 === 0 ? "cash" : "upi",
          referenceNumber: i % 2 === 0 ? null : `UPI${1000 + i}`,
          createdById: user.id,
        },
      });
    }

    if (["Completed", "Ongoing", "Delivered", "Partially delivered"].includes(spec.status)) {
      const isFull = spec.status === "Completed";
      await prisma.payment.create({
        data: {
          rentoutId: spec.id,
          amountCents: isFull ? pricingResult.grandTotalCents : Math.round(pricingResult.grandTotalCents * 0.6),
          paymentDate: addDays(today, spec.from),
          paidBy: customer.name,
          paymentPurpose: "payment",
          paymentMode: i % 2 === 0 ? "cash" : "upi",
          createdById: user.id,
        },
      });
    }

    if (spec.status === "Pending Cancel" || spec.status === "Cancelled") {
      await prisma.payment.create({
        data: {
          rentoutId: spec.id,
          amountCents: Math.round(depositCents * 0.5),
          paymentDate: addDays(today, spec.from - 1),
          paidBy: customer.name,
          paymentPurpose: "refund",
          paymentMode: "cash",
          notes: "Partial refund on cancellation.",
          createdById: user.id,
        },
      });
    }
  }

  console.log("Seeding numbering counters...");
  await prisma.counter.create({ data: { scope: "rentout", value: 100013 } });
  await prisma.counter.create({ data: { scope: "quotation", value: 100004 } });

  console.log("Seeding expense categories...");
  const expenseCategoryNames = ["Fuel", "Maintenance", "Salaries", "Utilities", "Marketing"];
  const expenseCategories = new Map<string, { id: number }>();
  for (const name of expenseCategoryNames) {
    expenseCategories.set(name, await prisma.expenseCategory.create({ data: { name } }));
  }

  console.log("Seeding expenses...");
  let expenseIndex = 0;
  let expenseNumberSeq = 1000;
  for (let d = 45; d >= 1; d -= 3) {
    const date = addDays(today, -d);
    const categoryName = expenseCategoryNames[d % expenseCategoryNames.length];
    const user = users[d % users.length];
    const linkToRentout = expenseIndex % 4 === 0;
    const rentoutId = linkToRentout ? createdIds[expenseIndex % createdIds.length] : null;
    expenseNumberSeq++;
    await prisma.expense.create({
      data: {
        number: `EXP${expenseNumberSeq}`,
        title: `${categoryName} expense`,
        expenseDate: date,
        expenseType: rentoutId ? "rentout" : "global",
        categoryId: expenseCategories.get(categoryName)!.id,
        userId: user.id,
        amountCents: toCents(300 + Math.round(Math.random() * 3200)),
        rentoutId,
      },
    });
    expenseIndex++;
  }
  await prisma.counter.create({ data: { scope: "expense", value: expenseNumberSeq } });

  console.log("Seeding inventory example orders...");
  const wheelchair = assetByBarcode.get("AC9983")!;
  const cot = assetByBarcode.get("ACHB435")!;
  const oxygen = assetByBarcode.get("EVOX")!;

  await createAdjustmentOrder({
    adjustmentDate: addDays(today, -5).toISOString(),
    branchId: porur.id,
    reason: "correction",
    notes: "Recount after stocktake — one extra unit found in storage.",
    createdById: users[0].id,
    items: [{ assetId: wheelchair.id, quantity: 1 }],
  });

  const po = await createPurchaseOrder({
    supplierId: medEquip.id,
    orderDate: addDays(today, -10).toISOString(),
    expectedDelivery: addDays(today, -3).toISOString(),
    branchId: porur.id,
    responsibleId: users[3].id,
    gstPercentBasisPoints: GST_BP,
    shippingAmountCents: toCents(150),
    notes: "Restock ahead of festival-season demand.",
    items: [{ assetId: wheelchair.id, qty: 3, unitPriceCents: toCents(8500) }],
  });
  await updatePurchaseOrder(po.id, { items: po.items.map((i) => ({ id: i.id!, receivedQty: i.qty })) });
  await recordPurchaseOrderPayment(po.id, {
    amountCents: po.grandTotalCents,
    paymentDate: addDays(today, -3).toISOString(),
    paymentMode: "bank_transfer",
    referenceNumber: "NEFT2205117",
  });

  const transfer = await createTransferOrder({
    orderDate: addDays(today, -2).toISOString(),
    deliveryDate: addDays(today, -1).toISOString(),
    fromBranchId: porur.id,
    fromBranchResponsibleId: users[1].id,
    toBranchId: annaNagar.id,
    toBranchResponsibleId: users[2].id,
    notes: "Balancing cot stock across branches.",
    items: [{ assetId: cot.id, transferQty: 1 }],
  });
  await updateTransferOrder(transfer.id, { items: transfer.items.map((i) => ({ id: i.id!, deliveredQty: i.transferQty })) });

  await createReturnOrder({
    returnDate: addDays(today, -1).toISOString(),
    supplierId: respiroSupply.id,
    branchId: porur.id,
    reason: "Defective unit — regulator failure on delivery inspection.",
    gstPercentBasisPoints: GST_BP,
    items: [{ assetId: oxygen.id, returnQty: 1, unitPriceCents: toCents(500) }],
  });

  console.log("Seeding notifications...");
  const formatCentsINR = (cents: number): string => `₹${(cents / 100).toLocaleString("en-IN")}`;
  const notifRentouts = await prisma.rentout.findMany({ include: { customer: true }, orderBy: { createdAt: "desc" }, take: 6 });
  const notifSpecs: { rentout: (typeof notifRentouts)[number]; type: string; category: string; title: string; description: string; daysAgo: number }[] =
    notifRentouts.slice(0, 6).map((r, i) => {
      const kinds = [
        {
          type: "rent_payment_received",
          category: "payment",
          title: "Rent payment received",
          description: `Payment of ${formatCentsINR(toCents(2500))} received from ${r.customer.name} for ${r.id} on ${addDays(today, -i).toISOString().slice(0, 10)} by ${users[i % users.length].name}.`,
        },
        {
          type: "assets_delivered",
          category: "rent",
          title: "Assets delivered",
          description: `Assets for ${r.id} were delivered to ${r.customer.name} on ${addDays(today, -i).toISOString().slice(0, 10)}.`,
        },
        {
          type: "rent_starting",
          category: "rent",
          title: "Rent starting today",
          description: `Rent ${r.id} for ${r.customer.name} starts today.`,
        },
        {
          type: "payment_reminder",
          category: "payment",
          title: "Payment reminder",
          description: `${r.customer.name} has an outstanding balance on ${r.id}.`,
        },
        {
          type: "refund_made",
          category: "payment",
          title: "Refund made",
          description: `Refund of ${formatCentsINR(toCents(500))} issued to ${r.customer.name} for ${r.id}.`,
        },
        {
          type: "assets_received",
          category: "rent",
          title: "Assets received",
          description: `Assets for ${r.id} were received back from ${r.customer.name}.`,
        },
      ];
      return { rentout: r, daysAgo: i, ...kinds[i % kinds.length] };
    });

  for (const spec of notifSpecs) {
    await prisma.notification.create({
      data: {
        type: spec.type,
        category: spec.category,
        title: spec.title,
        description: spec.description,
        relatedRentoutId: spec.rentout.id,
        relatedCustomerId: spec.rentout.customerId,
        read: spec.daysAgo > 3,
        readAt: spec.daysAgo > 3 ? addDays(today, -spec.daysAgo + 1) : null,
        createdAt: addDays(today, -spec.daysAgo),
      },
    });
  }

  console.log("Seed complete.");
}

/**
 * Sample data for a brand-new development database only. The database now holds many businesses,
 * so the seed refuses to run when any organisation exists (it would otherwise wipe their data).
 */
async function seedEmptyDatabase() {
  const existing = await runAsSystem(() => prisma.organization.count());
  if (existing > 0) {
    throw new Error(`Refusing to seed: the database already has ${existing} organisation(s). Seed only runs on an empty database.`);
  }
  const org = await runAsSystem(() => prisma.organization.create({ data: { name: "Demo Medical Rentals", slug: "demo-medical", industry: "medical" } }));
  await runAsTenant({ organizationId: org.id, userId: null, role: "owner" }, main);
  console.log(`Seeded organisation ${org.id}. Start the server to get its owner setup link.`);
}

seedEmptyDatabase()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
