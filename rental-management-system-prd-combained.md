# Product Requirements Document (PRD) — v1.0 (Unified)
## Rental Management System — Medical/Mobility Equipment Rental Platform

**Business:** Axium Health Solutions Pvt Ltd (brand: AeonCare), Chennai — rents wheelchairs, hospital beds/cots, oxygen concentrators, and related mobility/respiratory equipment.
**Scope:** Full functional spec, backend architecture, and redesigned UI/UX for ten modules: **Dashboard, Calendar, Assets, Rentouts, Quotations, Payments, Inventory, Customers, Notifications, Expenses.**
**Companion file:** `rental-system-redesign-mockup.html` — interactive mockup of the redesigned UI for Dashboard, Calendar, and Assets.
**Supersedes:** `rental-management-system-prd-v2.md` (Dashboard/Calendar/Assets) and `rental-management-system-prd-v3-rentout-quotation-payments.md` (Rentout/Quotation/Payments) — this file merges both into one schema and one API surface. Treat this as the single source going forward.

---

## 1. Design Direction (UI/UX)

The reference app is a competent generic admin panel: full-width navy sidebar, dense unstyled tables, one long scrolling create-form. The redesign keeps 100% of the functional data (same fields, filters, statuses) but restructures the *information architecture* so the highest-value information surfaces first.

**Token system**

| Token | Value | Use |
|---|---|---|
| Background | `#F2F5F3` | App canvas |
| Surface | `#FFFFFF` | Cards, panels |
| Primary | `#0F5D52` (deep pine/teal) | Nav, primary actions, "upcoming" status |
| Amber | `#E2A33D` | "Due today / ongoing" — attention, not alarm |
| Coral | `#D6584A` | Overdue / rented-out / refund — urgency |
| Sage | `#4C9A73` | Available / completed — positive |
| Ink / Muted | `#132420` / `#5E7B73` | Text hierarchy |

**Type system** — Space Grotesk (headings), Inter (body/UI), IBM Plex Mono (all numbers — prices, counts, dates), so figures are instantly scannable against prose in a data-dense screen.

**Layout signature**
- A **slim icon rail** (64px) replaces the always-expanded labeled sidebar, reclaiming horizontal space for wide tables (Assets alone has 17+ columns; Rentouts has 18+).
- Dashboard leads with an **attention strip** (Due out today / Due back today / Overdue) ahead of static KPI cards.
- Calendar defaults to a **timeline/Gantt view** (asset rows × date columns, rentals as spanning bars) instead of a month grid — the real scheduling problem is date-range overlap per asset.
- Assets defaults to a **card grid** with availability badges; asset creation becomes a 4-step wizard instead of one long form.
- Rentout/Quotation creation keeps its existing 3-step and 2-step flows (Details → Choose assets → Payments) since that structure already matches how staff think about a booking — the redesign here is visual only (status pills, live-calculating pricing panel styled consistently with the rest of the app), not structural.

---

## 2. Confirmed Functional Requirements by Module

### 2.1 Dashboard
- Summary counts: Customers, Quotations, Rentout, Assets, Stock overview (available/total), Revenue (Overall filter)
- **Revenue report**: filters — Branch, Report type (Rent), Duration, Rent from/to, View (Day/Week/Month), Rent status. Outputs Total revenue, Total balance, bar/trend chart by date.
- **Rentout report**: counts by status (Upcoming, Ongoing, Delivered, Partially delivered, Postponed, Cancelled, Completed, Overdue, Draft), filterable by duration/customer/branch, tabbed by Status/Created by/Assigned to.
- **Expense report**: filters — duration, category, user; tabbed Year/Month/Week/Day and Category/User.
- **Credit report**: per-user Credit vs Expense vs Balance.
- **Redesign additions:** Attention Strip (Due out today / Due back today / Overdue, clickable, deep-links to filtered Rentouts), Fleet Health donut (Available / Rented out / Under maintenance).

### 2.2 Calendar
- Toolbar: + CREATE NEW dropdown, prev/next/first/last nav, Today, "View Details On Hover", "More Records: Dialog View", month/year label, Rent/Quotation toggle, Month/Week/Day toggle.
- Left panel: Status filter — View all + Draft, Upcoming, Delivered, Ongoing, Pending Cancel, Postponed, Completed, Cancelled, Overdue, each color-swatched.
- Event render: `RentID-CustomerName-Status` on its start date.
- **Redesign addition:** default **Timeline view** (rentals as date-spanning bars per asset row), Month and Agenda kept as alternates.

### 2.3 Assets
- List columns: Images, Name, Calculation method, Purchase price, Purchase date, Day/Hour/Month price, Flat rate, Available qty, Total qty, Unit name, Model name, Brand name, Category name, HSN Code, Total Rentals, Actions.
- Create Asset form: Name*, Purchase date, Barcode, Purchase price, Unit, Description, Brand, Model, Category, HSN Code, Deposit, GST %, Discount (%/₹), No Inventory Tracking, Enable serial number, Stock Configuration (branch × quantity), Asset images, repeatable Rental calculation method rows (method + price + GST-inclusive price), Package items, Asset links.
- **Redesign additions:** card grid default view with availability badges, 4-step creation wizard (Details → Pricing → Stock & branch → Media & links).

### 2.4 Rentouts
- **List:** Number, Rental purpose, Rent from/to, Transport type, Customer, Mobile, Assigned to, Grand total, Rent paid, Rent balance/Refund, Status (color pill), Order source, Referral person, Notes, Booking date, Shipping amount, Labour charges, Deposit, Actions. Toolbar: + Rentout, Search, "Search on assets also", export, filter. Sum row + pagination.
- **Create flow (3 steps):**
  1. *Rentout details* — customer*, transport date/type, booking date, assigned to, Rentout methods (Day/Hour or Month), rent from/to, referral person, source code, default branch*, billing/shipping address, rental purpose, T&C template, rental duration (auto-updates rent to), notes.
  2. *Choose assets* — barcode scan, All/Any category filter, asset picker (out-of-stock assets disabled/labeled), line items (qty, branch, serial no, asset price, total price, deposit, total deposit, comment), running totals. Can finalize directly here (CREATE RENT) without visiting payments.
  3. *Add payments* — structurally the same as the per-rentout Payments tab (§2.6).
- **Rentout detail record:** header (number, status pill, computed duration, customer, dates, booking date) + tabs Details / Rent items / Deliver assets / Payments / Expenses / Documents.

### 2.5 Quotations
- **Create flow (2 steps):** *Quotation details* (same as Rentout details, minus transport-specific fields) → *Choose assets*, which adds a live pricing panel: Rent amount, Discount (%/₹), Shipping amount, Labour charges, GST (checkbox + %) → CGST/SGST, Total amount, Round off (nearest ten/one), Grand total. Button: CREATE QUOTATION.

### 2.6 Payments
- **Flat ledger (all rentouts):** Rent number, Amount, Payment date, Paid by, Notes, Reference number, Payment purpose (Deposit / Payment / Deposit refund / Refund), Payment mode (Cash confirmed, UPI ID field implies more), Receipt, Actions. Sum row + pagination.
- **Per-rentout Payments tab:** left panel — Deposited, Deposit refundable, Rent amount, Discount, Shipping, Labour, GST/CGST/SGST, Total amount, Round off, Grand total, Advance amount, Paid, Total paid, UPDATE PAYMENT. Right panel — Refund / Deposit refund tabs: Amount, Payment date, Reference number, Note, Upload receipt.
- **Confirmed rule:** issuing a refund shows *"Making this refund will cancel this order"* with an UNDO action — a refund is an order-cancelling event, not a routine adjustment.

### 2.7 Inventory
Inventory sits alongside Assets as the stock-movement layer — Assets defines *what* an item is (name, pricing, brand); Inventory tracks *how many, where, and in what state*.
- **Stock Overview tab** — summary cards: Total Stock Value (₹), Low Stock Items, Out of Stock, Damaged/Repair, In Transit, Pending Returns. Filters: Search Assets, All Branches, All categories, a "LOW STOCK" quick-filter button, Refresh, export. Table columns per asset: Total qty, Available, Out on Rent, Upcoming, In Repair, Low Stock, Waitlist, and a 3-icon quick-action group per row (adjust stock / transfer / purchase, color-coded green/purple/orange).
- **Serial Numbers tab** — per-unit tracking for assets with `enable_serial_number = true`.
- **Adjustment Orders** — the canonical stock-movement ledger. **Every new Asset automatically generates an Adjustment Order** (source "Asset Creation", reason "Initial stock on asset creation") — this is how initial stock enters the ledger, not a separate direct write to stock. List: Number (ADJ1001…), source, Date, Branch, Reason, Created by, Status, Actions. Create form: Adjustment Date, Branch*, Reason, Notes, a repeating Adjustment Items table (asset, quantity, serials) added via barcode scan or search.
- **Transfer Orders** — move stock between branches. List: Number, From/To branch + responsible person, Status, Delivery date, Receive date, Notes, Actions. Create form: Order date, Delivery date, Receive date (defaults to +1 day), From/To-branch details, Notes, and an Items table with **Transfer qty / Delivered qty / Received qty as three separate columns** — a transfer can be partially delivered and partially received, tracked independently.
- **Purchase Orders** — buy stock from a Supplier. List: PO Number, Order date, Supplier, Grand total, Paid, Payment status, Status, Expected Delivery, Actions. Create form: Supplier*, Order date, Expected Delivery, Branch*, Responsible, GST rate, Shipping amount, Notes, T&C, Order Items table (asset, qty, unit price, discount, total), computed Subtotal and Grand total.
- **Return Orders** — return stock *to* a Supplier (distinct from a customer/rentout return). Create form: Return date, Supplier*, Branch*, an optional link to the originating Purchase Order, Reason* (required), GST rate, Shipping amount, Notes, Return Items table (asset, return qty, serial number, unit price, total).

### 2.8 Customers
- **List:** Name (avatar + name, clickable), Mobile, Email, Customer type (badge, e.g. "Individual"), Total Rentals, Verified, Active, Actions (edit/delete).
- **Toolbar:** + Customer, Search, Filter.
- **Create/edit form:** Customer type (Individual/Business), Name*, Mobile number, Date of Birth, Alternate mobile 1/2, Email, Customer category (with inline "+ Add category"), GST number, Aadhaar number, Active / Verified checkboxes. **Addresses** — a repeatable list (Address 1/2, Landmark, City, State, Country, ZIP, Address type), each independently flaggable as billing and/or shipping, so a customer can hold multiple addresses.
- **Deviation from source PRD:** the source PRD proposes Customer and Supplier as the *same* underlying entity (a `is_supplier` flag on Customer, referenced by Purchase/Return Orders). This build keeps them as **separate entities** — Inventory's `Supplier` table (§2.7) predates this PRD and was already wired into Purchase/Return Orders; unifying was evaluated and deliberately deferred to avoid a breaking migration of working Inventory code. `Customer` has no `is_supplier` flag in this implementation.
- **Not implemented (scoped out):** VCF/Excel bulk import, "Choose from map" address geocoding, and a live signature-capture pad — a signature/customer photo/document can still be uploaded as a file, just not drawn/geocoded in-app.

### 2.9 Notifications
- **List:** unread count badge in the page header (e.g. "Notifications 28"), a **READ ALL** action, a View filter (All / Unread), and a category filter (Rent / Payment). Each row: icon, bold Title, a system-generated description sentence embedding the rent number, customer name, amount/date, and (where known) the acting user, a relative timestamp, a category tag, and a mark-as-read action.
- **Confirmed notification types:** Payment Reminder, Refund Made, Assets Received, Assets Delivered, Rent Starting, Rent Payment Received — every notification is generated automatically from another module's event (§4.10); there is no "create notification" UI.

### 2.10 Expenses
- **List:** Number, Title, Expense date, Category, User, Expense type, Price, Notes, Bills, Actions.
- **Create form:** Title*, Price*, Expense date, Expense type (Global expense by default; Rentout expense when tied to a specific booking), Expense category (with inline "+ Add category"), Expense by (a user), Notes, Expense bills (file upload).
- The existing per-rentout **Payments tab → Expenses** sub-list (§2.4) is the same underlying Expense record, scoped to `expense_type='rentout'` and a `rentout_id` — recording one there is equivalent to recording a standalone Expense with that rentout attached.

---

## 3. Backend — Unified Data Model

```
Branch
  id, name                                        // e.g. "AeonCare Porur"

Category
  id, name                                        // Wheelchairs, Hospital Bed, Respiratory...

Brand
  id, name                                        // e.g. "AeonCare"

CustomerCategory
  id, name

Customer
  id, customer_type: enum('individual','business')
  name, mobile, alternate_mobile_1, alternate_mobile_2, email, date_of_birth
  customer_category_id, customer_image_url
  gst_number, aadhaar_number
  is_active (bool), verified (bool), signature_url
  home_branch_id
  // billing_address / shipping_address are DERIVED — see CustomerAddress below;
  // not stored directly on Customer.

CustomerAddress
  id, customer_id
  address_line_1, address_line_2, landmark, city, state, country, zip_code
  address_type                                        // free-text label, e.g. "Home", "Office"
  is_billing_address (bool), is_shipping_address (bool)
  // A customer can hold multiple addresses; Customer.billing_address / shipping_address in the
  // API layer are computed by picking the row flagged accordingly and formatting it as one line.

CustomerDocument
  id, customer_id, label, url, uploaded_at

User
  id, name, role                                  // "Assigned to" / "Created by" references this

Asset
  id, name, barcode, purchase_price, purchase_date
  unit, description, brand_id, model, category_id, hsn_code
  deposit, gst_percent, discount_type, discount_value
  no_inventory_tracking (bool), enable_serial_number (bool)
  images[]
  calculation_methods[{ method: day|hour|month|flat, price, price_with_gst }]
  package_items[], asset_links[]

AssetStock
  asset_id, branch_id, quantity                   // per-branch stock; derived — see §4.6 (sum of approved AdjustmentOrderItem deltas), not directly editable

Rentout                                            // shared shape for Rentouts AND Quotations
  id                                               // e.g. "R100001"
  type: enum('rentout','quotation')
  customer_id, assigned_to (user_id)
  status: enum('draft','upcoming','ongoing','delivered','partially_delivered',
                'postponed','completed','cancelled','pending_cancel','overdue')
  rentout_method: enum('day_hour','month')
  transport_date, transport_type                  // rentout only
  booking_date, rent_from, rent_to
  rental_duration_value, rental_duration_unit      // editing this recomputes rent_to
  referral_person_id, source_code, branch_id
  billing_address, shipping_address
  rental_purpose, notes, terms_and_conditions_template_id
  order_source: enum('direct', ...)

RentoutLineItem
  id, rentout_id, asset_id
  unit, transport_date, rent_from, rent_to
  total_qty, qty, branch_id, serial_no
  asset_price, total_price, deposit, total_deposit, comment

RentoutPricing                                     // one row per Rentout/Quotation
  rentout_id
  rent_amount                                      // Σ line_item.total_price
  discount_type: enum('percent','amount'), discount_value
  shipping_amount, labour_charges
  gst_enabled (bool), gst_percent, cgst_amount, sgst_amount
  round_off_enabled (bool), round_off_mode: enum('nearest_ten','nearest_one')
  total_amount, grand_total, deposit_total

Payment
  id, rentout_id, amount, payment_date, paid_by
  payment_purpose: enum('deposit','payment','deposit_refund','refund')
  payment_mode: enum('cash','upi', ...), reference_number, notes, receipt_file_url
  created_by (user_id)

Supplier
  id, name, contact_info

AdjustmentOrder                                     // the canonical stock-movement ledger
  id                                                 // e.g. "ADJ1022"
  adjustment_date, branch_id
  source: enum('asset_creation','manual_correction','purchase_order','transfer_order','return_order')
  source_ref_id (nullable)                           // e.g. the PurchaseOrder/TransferOrder/ReturnOrder that triggered this
  reason, notes, created_by (user_id)
  status: enum('draft','approved')

AdjustmentOrderItem
  id, adjustment_order_id, asset_id
  quantity (signed: + increases stock, − decreases), serials[]

TransferOrder
  id, order_date, delivery_date, receive_date
  from_branch_id, from_branch_responsible (user_id)
  to_branch_id, to_branch_responsible (user_id)
  notes, status: enum('draft','in_transit','partially_delivered','delivered','received')

TransferOrderItem
  id, transfer_order_id, asset_id
  transfer_qty, delivered_qty, received_qty          // tracked independently — enables partial delivery/receipt

PurchaseOrder
  id                                                  // PO number
  supplier_id, order_date, expected_delivery, branch_id, responsible (user_id)
  gst_rate, shipping_amount, notes, terms_and_conditions
  subtotal, grand_total
  paid_amount, payment_status: enum('unpaid','partial','paid')
  status: enum('draft','ordered','partially_received','received','cancelled')

PurchaseOrderItem
  id, purchase_order_id, asset_id, qty, unit_price, discount, total

ReturnOrder                                          // return to supplier (not a customer/rentout return)
  id, return_date, supplier_id, branch_id
  purchase_order_id (nullable — links back to the originating PO)
  reason*, gst_rate, shipping_amount, notes
  status: enum('draft','submitted','completed')

ReturnOrderItem
  id, return_order_id, asset_id, return_qty, serial_number, unit_price, total

ExpenseCategory
  id, name

Expense
  id, number                                          // e.g. "EXP1001"
  title, expense_date
  expense_type: enum('global','rentout')              // default 'global'; 'rentout' always carries rentout_id
  category_id, user_id (— "Expense by"), amount, notes
  rentout_id (nullable — populated when expense_type='rentout')

ExpenseBill
  id, expense_id, url, filename, uploaded_at

Notification                                          // §4.10 — event-driven, never authored directly
  id, type: enum('payment_reminder','refund_made','assets_received','assets_delivered',
                  'rent_starting','rent_payment_received')
  category: enum('rent','payment')
  title, description                                    // rendered template, e.g.
                                                          // "Payment of {amount} received from {customer} for {rentout_id} on {date} by {user}"
  related_rentout_id (nullable), related_customer_id (nullable), related_payment_id (nullable)
  triggered_by (user_id, nullable), read (bool), read_at (nullable), created_at
```

**Derived/computed fields** (not stored):
- `Rentout.deposited` = Σ Payment.amount(purpose='deposit') − Σ (purpose='deposit_refund')
- `Rentout.paid` = Σ Payment.amount(purpose='payment') − Σ (purpose='refund')
- `Rentout.rent_balance_or_refund` = `RentoutPricing.grand_total` − `Rentout.paid`
- `Asset.available_qty(branch, date_range)` = `AssetStock.quantity` − Σ overlapping `RentoutLineItem.qty` for active (non-cancelled) rentouts in that window
- `Dashboard.fleet_health_pct` = count(assets currently available) / count(assets not `no_inventory_tracking`)
- `Dashboard.due_out_today` / `due_back_today` = Rentouts where `rent_from`/`rent_to` = today and status not in (cancelled, completed)
- `Dashboard.overdue_count` = Rentouts where `rent_to` < today and status not in (cancelled, completed) — same rule that sets `status='overdue'` (see §4.4)
- `AssetStock.available_qty` (Stock Overview) = `total_qty` − `out_on_rent_qty` − `upcoming_qty` − `in_repair_qty`
- `Inventory.total_stock_value` = Σ (`Asset.purchase_price` × `AssetStock.total_qty`) across all assets/branches in scope
- `Inventory.low_stock_items` = count of assets where `available_qty` ≤ `Asset.low_stock_threshold`
- `Inventory.out_of_stock` = count of assets where `available_qty` = 0

---

## 4. Backend — Business Logic

### 4.1 Pricing calculation (Quotation panel & Rentout Payments tab — identical formula)
```
rent_amount     = Σ line_item.total_price
discount_amount = discount_type=='percent' ? rent_amount * discount_value/100 : discount_value
taxable_amount  = rent_amount − discount_amount + shipping_amount + labour_charges
gst_amount      = gst_enabled ? taxable_amount * gst_percent/100 : 0
cgst_amount     = gst_amount / 2
sgst_amount     = gst_amount / 2
total_amount    = taxable_amount + gst_amount
grand_total     = round_off_enabled ? round(total_amount, mode) : total_amount
```
Recalculates live on every field change. Use fixed-point/decimal arithmetic (not float) for GST compliance.

### 4.2 Rent-to auto-update
`rent_to = rent_from + rental_duration_value (unit)`. Editing duration recomputes rent_to (confirmed). Editing rent_to directly should recompute duration for consistency (assumption — not directly observed).

### 4.3 Stock availability (asset picker + Dashboard Fleet Health + Calendar Timeline)
An asset is selectable only if `available_qty(asset_id, branch_id, rent_from–rent_to) > 0` — a **date-range overlap query** against all other active line items for that asset/branch, not the static Assets-list "Available qty" alone. This same query powers: the out-of-stock disabled state in the picker, the Fleet Health donut, and what renders as a booked bar on the Calendar Timeline.

### 4.4 Status state machine
`Draft → Upcoming → Ongoing → Delivered → Partially delivered → Postponed → Completed`, with `Cancelled`/`Pending Cancel` and `Overdue` as exception branches. **Overdue is derived, not user-set** — a scheduled job (or a read-time check) flags any Rentout where `rent_to < today` and status not in `(completed, cancelled)`.

### 4.5 Refund-cancels-order rule
Recording a `refund` payment sets `status = 'pending_cancel'` (pending user confirmation past the warning) then `'cancelled'` on confirm. Payment insert + status update must be one transaction; UNDO rolls back both.

### 4.6 Quotation → Rentout conversion
Not directly captured in screenshots but implied by the shared `Rentout` shape and shared parent menu. Recommended: `convert_to_rentout` copies details/line items into a new record with `type='rentout'`, assigns the next number, and keeps a back-reference to the source quotation (see Open Questions §7.1).

### 4.7 Report aggregations (Dashboard)
- Revenue report groups `Payment.amount` (purpose='payment', minus 'refund') by the selected `view` granularity (Day/Week/Month) within `rent_from`–`rent_to` filters, scoped by branch and rent status.
- Rentout-by-status report is a `COUNT(*) GROUP BY status` over the filtered Rentout set.
- Expense report is `SUM(Expense.amount) GROUP BY category|user` within the duration filter.
- Credit report plots `Payment` inflow vs `Expense` outflow per user to derive a running balance.

### 4.8 Inventory stock ledger (single source of truth)
The confirmed pattern — every new Asset auto-generates an Adjustment Order with reason "Initial stock on asset creation" — implies **AdjustmentOrder is the canonical, append-only ledger for all stock movement**, not a side log. `AssetStock.quantity` is never written directly; it is always the sum of approved `AdjustmentOrderItem.quantity` deltas for that asset+branch. Every other stock-affecting flow creates its own Adjustment Order automatically, tagged by `source`:
- **Asset creation** → `source='asset_creation'`, positive quantity (confirmed).
- **Manual correction** → `source='manual_correction'`, positive or negative.
- **Purchase Order received** → on marking a PO "received" (in full or partially), an Adjustment Order is generated with `source='purchase_order'` and a positive quantity equal to the received qty per line.
- **Transfer Order received** → generates **two** Adjustment Orders: a negative one at the From branch (on delivery) and a positive one at the To branch (on receipt), keyed off `delivered_qty`/`received_qty` respectively.
- **Return Order to supplier** → `source='return_order'`, negative quantity (stock leaves the business).
This gives one auditable trail for "why does this asset have this many units at this branch," answerable by filtering Adjustment Orders by asset.

### 4.9 Low stock / out of stock thresholds
`Asset.low_stock_threshold` should be a per-asset, per-branch configurable value, defaulting to 0 or 1 unless set. `out_of_stock` is unambiguous (`available_qty = 0`); `low_stock` needs this threshold to be more than a synonym for out-of-stock.

### 4.10 Notification generation (event-driven, not authored)
Every confirmed notification type maps to a lifecycle event elsewhere in the system — Notifications has no "create" UI of its own:

| Notification type | Triggered by |
|---|---|
| Rent Payment Received | `Payment` insert with purpose='payment' |
| Refund Made | `Payment` insert with purpose='refund' or 'deposit_refund' |
| Assets Delivered | Rentout status transitions to Delivered/Partially delivered |
| Assets Received | Rentout status transitions to Completed |
| Rent Starting | scheduled check, once per rentout, when `Rentout.rent_from` is reached |
| Payment Reminder | scheduled check, once per rentout per day, while `rent_to` has passed with an outstanding balance |

Each is inserted as a `Notification` row at the moment its trigger fires (deposit/refund/status-change events), or by a recurring scheduled check for the two date-driven types. This build runs that check in-process on server startup and every 15 minutes (no external cron/queue).

### 4.11 Customer/Category and Expense/Category conventions
- Customer categories and Expense categories are simple lookup tables (`CustomerCategory`, `ExpenseCategory`), each addable inline from the respective create form rather than pre-seeded as a closed list.
- An Expense with `expense_type='rentout'` always carries a `rentout_id`; an Expense with `expense_type='global'` never does (enforced at write time).

---

## 5. Backend — Unified API Surface

```
# Customers
GET    /customers?q=&is_active=&customer_type=
POST   /customers
GET    /customers/:id
PATCH  /customers/:id
DELETE /customers/:id
POST   /customers/:id/image                         // customer photo
POST   /customers/:id/signature                     // signature upload (file, not a live capture pad)
POST   /customers/:id/documents
DELETE /customers/:id/documents/:documentId
GET    /customer-categories
POST   /customer-categories

# Assets
GET    /assets?category_id=&branch_id=&q=
POST   /assets                          // wizard steps 1-4 submitted together or incrementally
GET    /assets/:id
PATCH  /assets/:id
GET    /assets/available?branch_id=&rent_from=&rent_to=&category_id=&match=all|any

# Rentouts & Quotations (shared)
GET    /rentouts?type=rentout|quotation&status=&branch_id=&customer_id=&q=
POST   /rentouts                        // step 1: details
GET    /rentouts/:id
PATCH  /rentouts/:id

POST   /rentouts/:id/line-items         // step 2: choose assets
PATCH  /rentouts/:id/line-items/:lineId
DELETE /rentouts/:id/line-items/:lineId

GET    /rentouts/:id/pricing
PATCH  /rentouts/:id/pricing            // discount, shipping, labour, GST, round-off

POST   /rentouts/:id/create-rent        // finalize a rentout
POST   /rentouts/:id/create-quotation   // finalize a quotation
POST   /rentouts/:id/convert            // quotation → rentout

# Payments
GET    /payments?rentout_id=&purpose=&mode=&q=
POST   /rentouts/:id/payments           // purpose: deposit | payment
POST   /rentouts/:id/payments/refund    // purpose: refund | deposit_refund → triggers §4.5
PATCH  /payments/:id
DELETE /payments/:id

# Inventory
GET    /inventory/stock?branch_id=&category_id=&q=&low_stock=true
GET    /inventory/summary?branch_id=                // total stock value, low stock, out of stock, damaged, in transit, pending returns
GET    /inventory/serial-numbers?asset_id=&branch_id=&status=

GET    /adjustment-orders?branch_id=&source=&status=&q=
POST   /adjustment-orders                           // manual correction; system also creates these internally (§4.8)
GET    /adjustment-orders/:id
PATCH  /adjustment-orders/:id                       // e.g. approve
DELETE /adjustment-orders/:id

GET    /transfer-orders?from_branch_id=&to_branch_id=&status=&q=
POST   /transfer-orders
GET    /transfer-orders/:id
PATCH  /transfer-orders/:id                         // update delivered_qty / received_qty per line, triggers §4.8 ledger entries

GET    /purchase-orders?supplier_id=&status=&payment_status=&q=
POST   /purchase-orders
GET    /purchase-orders/:id
PATCH  /purchase-orders/:id                         // mark received (full/partial) → triggers §4.8 ledger entry
POST   /purchase-orders/:id/payments                // supplier-side payment, separate from customer rentout payments

GET    /return-orders?supplier_id=&purchase_order_id=&status=&q=
POST   /return-orders
GET    /return-orders/:id
PATCH  /return-orders/:id

# Notifications
GET    /notifications?read=&category=rent|payment
POST   /notifications/read-all
PATCH  /notifications/:id/read

# Expenses
GET    /expenses?expense_type=global|rentout&category_id=&user_id=&q=
POST   /expenses
GET    /expenses/:id
PATCH  /expenses/:id
DELETE /expenses/:id
POST   /expenses/:id/bills
GET    /expense-categories
POST   /expense-categories

# Dashboard / reports
GET    /reports/revenue?branch_id=&duration=&rent_from=&rent_to=&view=&status=
GET    /reports/rentouts-by-status?duration=&customer_id=&branch_id=
GET    /reports/expenses?duration=&category_id=&user_id=
GET    /reports/credit?user_id=
GET    /dashboard/summary                // counts + fleet health + attention strip

# Calendar
GET    /calendar?view=timeline|month|agenda&type=rent|quotation&status[]=&date_from=&date_to=
```

---

## 6. User Stories (all modules)

- As an operator, I open the app and immediately see what's due out/back today and whether anything's overdue, before checking any report.
- As an operator, I create a rentout in three focused steps and the system won't let me select equipment already booked for those dates.
- As an operator, I can quote a full GST-inclusive price before anything is committed, then convert that quote into a booking without retyping data.
- As accounts staff, I see every payment in one ledger and can drill into any rentout for its deposit/balance/refund status.
- As an operator issuing a refund, I'm warned it will cancel the order, with one chance to undo.
- As a warehouse operator, I see per-asset stock broken into Available/Out on rent/Upcoming/In repair/Waitlist, not just one raw number, so I know why an asset shows as unavailable.
- As an operator moving stock between branches, I record a Transfer Order and the system tracks delivered vs. received quantity separately, so a short-shipment is visible rather than silently reconciled.
- As a purchaser, I raise a Purchase Order against a supplier, and receiving it (fully or partially) updates stock automatically without a separate manual adjustment.
- As an operator returning defective stock to a supplier, I record a Return Order against the original Purchase Order with a required reason and serial number, and stock decreases accordingly.
- As an operator, I can store a customer with multiple addresses and mark which one is billing vs. shipping, instead of one flat address field.
- As any staff member, I get a running feed of what's happening across the business (payments received, assets delivered/returned, rents starting, refunds) without having to check each module separately.
- As accounts staff, I can log an expense either as a general business cost or tied to a specific rentout, so rentout-level profitability can be calculated later.
- As a manager, I can tell at a glance what fraction of the fleet is idle vs. rented, and see revenue trend by branch and date range.

---

## 7. Acceptance Criteria

- Attention Strip counts match Rentout records' rent-from/rent-to and status for "today" in the business's local timezone.
- Every filter present in the reference Revenue/Rentout/Expense/Credit reports is preserved in the redesign.
- GST/CGST/SGST/discount/shipping/labour/round-off recompute live and match §4.1 exactly (CGST = SGST = GST ÷ 2).
- Selecting an out-of-stock (for the chosen dates) asset is impossible, not just visually flagged.
- Refund flow always shows the cancellation warning before the rentout's status changes; UNDO fully reverts payment + status.
- The flat Payments ledger and a rentout's own Payments tab always reconcile to the same Paid/Total paid figure.
- `AssetStock.quantity` always equals the sum of that asset+branch's approved Adjustment Order line items — no code path writes to stock directly.
- A Transfer Order's Delivered qty can be less than Transfer qty (partial shipment) and Received qty can differ again from Delivered qty; the system does not force these to match.
- Marking a Purchase Order "received" (in full or part) creates the corresponding Adjustment Order automatically — a user cannot receive a PO and separately have to remember to adjust stock.
- A Return Order cannot be created without a Reason (confirmed required field) and, when linked to a Purchase Order, only allows returning assets/quantities present on that PO.
- Every Payment, refund, delivery, receipt, and rent-start event produces exactly one corresponding Notification — no duplicates, no silent misses (scheduled-check types are deduplicated per rentout per day).
- An Expense with `expense_type='rentout'` always carries a `rentout_id`; an Expense with `expense_type='global'` never does.
- Every field in the reference Create Asset form exists somewhere in the 4-step wizard; draft state persists across steps.
- Every rental with a date range renders as one continuous, correctly clipped bar in Calendar Timeline view.

---

## 8. Non-Functional Requirements

- INR currency, DD.MM.YYYY dates, India/Chennai timezone for all "today" calculations.
- Multi-branch and multi-user-with-roles support throughout (Branch and Assigned-to/Created-by are first-class filters).
- Fixed-point/decimal arithmetic for all financial calculations (GST compliance).
- Refund and cancellation actions audit-logged (who, when, before/after amounts).
- Rentout numbering (`R100001`…) strictly sequential and unique per business (scope TBD — see §9.1).
- Responsive down to tablet width; visible keyboard focus and reduced-motion support in the redesigned UI.

---

## 9. Open Questions

1. Do Quotations get their own numbering series, or share the `R1000xx` sequence with Rentouts?
2. Does converting a Quotation preserve its ID/history, or create a fresh Rentout with a back-reference?
3. Is `deposit_refundable` always equal to `deposited`, or can damage/deduction reduce it before refund?
4. Is "Overdue" purely rent_to-based, or does it also require an incomplete "Deliver assets"/return step?
5. What Payment modes exist beyond Cash and (implied) UPI?
6. Does "Pending Cancel" require a separate approval step before reaching "Cancelled"?
7. Should the Calendar Timeline row-group by Asset (as mocked) or by Branch once multiple branches are active?
8. Does "Enable serial number" need to surface as a sub-list on the Asset card/table (tracking which physical unit is with which customer)?
9. Should "No Inventory Tracking" assets (e.g. consumables) be excluded from the Fleet Health donut?
10. Does multi-branch stock roll up into one Available/Total figure on the Assets list, or is Branch a required filter first?
11. What is the actual `low_stock_threshold` mechanism — a global default, per-category, or per-asset setting? "Low Stock Items" currently reads 0 with no threshold shown in the UI.
12. Does "Waitlist" (a Stock Overview column, always showing "—" in sample data) represent customer demand queued against an out-of-stock asset — and if so, does it auto-notify when stock frees up?
13. Are Purchase Order supplier payments tracked in the same `Payment` table as customer rentout payments, or in a separate ledger (the PO list's "Paid"/"Payment status" columns suggest they may need their own record type)?
14. Does a Return Order's GST/shipping recompute affect the original Purchase Order's Grand total, or stand alone as its own debit note?
15. What determines "Verified" on a Customer — a manual staff action (current implementation), an OTP/document check, or something else?
16. Are Payment Reminder notifications meant to repeat daily until the balance clears (current implementation) or fire only once per rentout?
17. Should Customer and Supplier eventually be unified (per the source PRD's `is_supplier` proposal), and if so, how should the existing Inventory Supplier records be migrated without disrupting Purchase/Return Orders already referencing them?
