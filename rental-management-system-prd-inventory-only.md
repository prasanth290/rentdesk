# PRD Extract — Inventory Module
## Rental Management System — Axium Health Solutions Pvt Ltd (AeonCare)

**Note:** This is the Inventory-only slice of the full unified PRD (`rental-management-system-prd-unified.md` v1.1). Kept here standalone for quick reference; the unified file remains the single source of truth if the two ever diverge.

---

## 1. Functional Requirements

Inventory sits alongside Assets as the stock-movement layer — Assets defines *what* an item is (name, pricing, brand); Inventory tracks *how many, where, and in what state*.

- **Stock Overview tab** — summary cards: Total Stock Value (₹), Low Stock Items, Out of Stock, Damaged/Repair, In Transit, Pending Returns. Filters: Search Assets, All Branches, All categories, a "LOW STOCK" quick-filter button, Refresh, export. Table columns per asset: Total qty, **Available**, **Out on Rent**, **Upcoming**, **In Repair**, **Low Stock**, **Waitlist**, and a 3-icon quick-action group per row (adjust stock / transfer / purchase, color-coded green/purple/orange).
- **Serial Numbers tab** — (named, not yet screenshotted) implied per-unit tracking for assets with `enable_serial_number = true`.
- **Adjustment Orders** — list: Number (ADJ1001…), source (e.g. "Asset Creation," or blank "—" for a manual entry), Date, Branch, Reason (e.g. "Initial stock on asset creation," "correction"), Created by, Status (Approved), Actions. **Confirmed insight: every new Asset automatically generates an Adjustment Order** with source "Asset Creation" and reason "Initial stock on asset creation" — this is how initial stock enters the ledger, not a separate direct-write to stock. Create form: Adjustment Date, Branch*, Reason, Notes, a repeating "Adjustment Items" table (asset, quantity, serials) added via barcode scan or search.
- **Transfer Orders** — list: Number, From branch, From branch responsible, To branch, To branch responsible, Status, Delivery date, Receive date, Notes, Actions. Create form: Order date, Delivery date, Receive date (defaults to +1 day), From-branch details (branch + responsible person), To-branch details (branch + responsible person), Notes, Items table with **Transfer qty / Delivered qty / Received qty as three separate columns** — meaning a transfer can be partially delivered and partially received, tracked independently.
- **Purchase Orders** — list: PO Number, Order date, Supplier, Grand total, Paid, Payment status, Status, Expected Delivery, Actions. Create form: Supplier*, Order date, Expected Delivery, Branch*, Responsible, GST rate, Shipping amount, Notes, Terms & Conditions, Order Items table (asset, qty, unit price, discount, total), computed Subtotal and Grand total.
- **Return Orders** — (returns *to* a supplier, distinct from a customer/rentout return). Create form: Return date, Supplier*, Branch*, an optional link to the originating **Purchase Order**, Reason* (required), GST rate, Shipping amount, Notes, Return Items table (asset, return qty, **serial number**, unit price, total). Buttons: Cancel / Create Return Order.

---

## 2. Backend — Data Model

```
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
```

**Derived/computed fields:**
- `AssetStock.quantity` (per asset+branch) = Σ **approved** `AdjustmentOrderItem.quantity` for that asset+branch — the running ledger balance, not a directly-editable field (see §3.1 below)
- `AssetStock.available_qty` = `total_qty` − `out_on_rent_qty` − `upcoming_qty` − `in_repair_qty`
- `Inventory.total_stock_value` = Σ (`Asset.purchase_price` × `AssetStock.total_qty`) across all assets/branches in scope
- `Inventory.low_stock_items` = count of assets where `available_qty` ≤ `Asset.low_stock_threshold`
- `Inventory.out_of_stock` = count of assets where `available_qty` = 0

---

## 3. Backend — Business Logic

### 3.1 Inventory stock ledger (single source of truth)
The confirmed pattern — every new Asset auto-generates an Adjustment Order with reason "Initial stock on asset creation" — implies **AdjustmentOrder is the canonical, append-only ledger for all stock movement**, not a side log. Recommended rule: `AssetStock.quantity` is never written directly; it is always the sum of approved `AdjustmentOrderItem.quantity` deltas for that asset+branch. Every other stock-affecting flow creates its own Adjustment Order automatically, tagged by `source`:
- **Asset creation** → `source='asset_creation'`, positive quantity (confirmed).
- **Manual correction** → `source='manual_correction'`, positive or negative (confirmed — "ADJ1020 / correction" had no linked source reference).
- **Purchase Order received** → on marking a PO "received" (in full or partially), an Adjustment Order is generated with `source='purchase_order'` and a positive quantity equal to the received qty per line.
- **Transfer Order received** → generates **two** Adjustment Orders: a negative one at the From branch (on delivery) and a positive one at the To branch (on receipt), keyed off `delivered_qty`/`received_qty` respectively — this is what lets Transfer Orders show three independent qty columns (Transfer/Delivered/Received) while stock stays consistent per branch.
- **Return Order to supplier** → `source='return_order'`, negative quantity (stock leaves the business).
This gives one auditable trail for "why does this asset have this many units at this branch," answerable by filtering Adjustment Orders by asset — which is exactly what the Adjustment Orders list already exposes.

### 3.2 Low stock / out of stock thresholds
`Asset.low_stock_threshold` (not directly visible in the screenshots, but required to make the "Low Stock Items" KPI and "LOW STOCK" quick-filter meaningful) should be a per-asset, per-branch configurable value, defaulting to 0 or 1 unless set. `out_of_stock` is unambiguous (`available_qty = 0`); `low_stock` needs this threshold to be more than a synonym for out-of-stock.

---

## 4. Backend — API Surface

```
# Stock Overview
GET    /inventory/stock?branch_id=&category_id=&q=&low_stock=true
GET    /inventory/summary?branch_id=                // total stock value, low stock, out of stock, damaged, in transit, pending returns
GET    /inventory/serial-numbers?asset_id=&branch_id=&status=

# Adjustment Orders
GET    /adjustment-orders?branch_id=&source=&status=&q=
POST   /adjustment-orders                           // manual correction; system also creates these internally (§3.1)
GET    /adjustment-orders/:id
PATCH  /adjustment-orders/:id                       // e.g. approve
DELETE /adjustment-orders/:id

# Transfer Orders
GET    /transfer-orders?from_branch_id=&to_branch_id=&status=&q=
POST   /transfer-orders
GET    /transfer-orders/:id
PATCH  /transfer-orders/:id                         // update delivered_qty / received_qty per line, triggers §3.1 ledger entries

# Purchase Orders
GET    /purchase-orders?supplier_id=&status=&payment_status=&q=
POST   /purchase-orders
GET    /purchase-orders/:id
PATCH  /purchase-orders/:id                         // mark received (full/partial) → triggers §3.1 ledger entry
POST   /purchase-orders/:id/payments                // supplier-side payment, separate from customer rentout payments

# Return Orders (to supplier)
GET    /return-orders?supplier_id=&purchase_order_id=&status=&q=
POST   /return-orders
GET    /return-orders/:id
PATCH  /return-orders/:id
```

---

## 5. User Stories

- As a warehouse operator, I can see per-asset stock broken into Available/Out on rent/Upcoming/In repair/Waitlist, not just one raw number, so I know why an asset shows as unavailable.
- As an operator moving stock between branches, I record a Transfer Order and the system tracks delivered vs. received quantity separately, so a short-shipment is visible rather than silently reconciled.
- As a purchaser, I raise a Purchase Order against a supplier, and receiving it (fully or partially) updates stock automatically without a separate manual adjustment.
- As an operator returning defective stock to a supplier, I record a Return Order against the original Purchase Order with a required reason and serial number, and stock decreases accordingly.

---

## 6. Acceptance Criteria

- `AssetStock.quantity` always equals the sum of that asset+branch's approved Adjustment Order line items — no code path writes to stock directly.
- A Transfer Order's Delivered qty can be less than Transfer qty (partial shipment) and Received qty can differ again from Delivered qty (shrinkage/loss in transit); the system does not force these to match.
- Marking a Purchase Order "received" (in full or part) creates the corresponding Adjustment Order automatically — a user cannot receive a PO and separately have to remember to adjust stock.
- A Return Order cannot be created without a Reason (confirmed required field) and, when linked to a Purchase Order, only allows returning assets/quantities present on that PO.

---

## 7. Open Questions

1. What is the actual `low_stock_threshold` mechanism — a global default, per-category, or per-asset setting? Not directly visible; "Low Stock Items" currently reads 0 with no threshold shown in the UI.
2. Does "Waitlist" (a column on Stock Overview, always showing "—" in the sample data) represent customer demand queued against an out-of-stock asset — and if so, does it auto-notify when stock frees up?
3. Are Purchase Order supplier payments tracked in the same `Payment` table as customer rentout payments, or in a separate ledger (the PO list's "Paid"/"Payment status" columns suggest they may need their own record type)?
4. Does a Return Order's GST/shipping recompute affect the original Purchase Order's Grand total, or stand alone as its own debit note?
