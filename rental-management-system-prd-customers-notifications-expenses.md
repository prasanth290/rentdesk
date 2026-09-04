# PRD Extract — Customers, Notifications & Expenses
## Rental Management System — Axium Health Solutions Pvt Ltd (AeonCare)

**Note:** This is the Customers/Notifications/Expenses-only slice of the full unified PRD (`rental-management-system-prd-unified.md` v1.2). Kept here standalone for quick reference; the unified file remains the single source of truth if the two ever diverge.

---

## 1. Functional Requirements

### 1.1 Customers
- **List:** Name (avatar + name, clickable), Mobile, Email, Customer type (badge, e.g. "Individual"), Total Rentals, and several boolean status columns (confirmed: **Verified**; others visible but partially cropped — consistent with the Customer/Supplier/Active flags on the create form), Actions (edit/delete).
- **Toolbar:** + Customer, Search, a bulk-import menu (**Import VCF file**, **Import Excel**, **Download sample file**), Export, Filter.
- **Create form** ("Add new"): *Customer details* — Customer type (e.g. Individual/Business), Name*, Mobile number*, Date of Birth. *Contact details* — Alternate mobile number 1, Alternate mobile number 2, Email. *Other details* — Customer category, Customer image, GST number, Aadhaar number, and three checkboxes: **Customer**, **Supplier**, **Active** (Customer and Active checked by default). *Address details* — Address 1/2, Landmark, City, State, Country, ZIP code, Address type, with **Is billing address** / **Is shipping address** checkboxes (a customer can hold multiple addresses tagged by type). A collapsible **Document details** section and a **Signature** capture pad. A "Choose from map" action geocodes the address. Buttons: Back, Save, Save and Create New.
- **Confirmed cross-module insight:** the **Supplier** checkbox on this same Customer form strongly implies Customers and Suppliers (as referenced from Purchase/Return Orders in the Inventory module) are **the same underlying entity**, distinguished by an `is_supplier` flag rather than being a separate table — see the data model correction below.

### 1.2 Notifications
- **List:** unread count badge in the page header (e.g. "Notifications 28"), a **READ ALL** action, a **View** filter (All / presumably unread-only or by type), and a general Filter icon. Each notification row: icon, bold **Title**, a system-generated description sentence embedding the rent number, customer name, amount, date, and the acting user (e.g. *"Payment of 25000 received from Krishnamoorthy R for R100043 on 2026-09-02 11:54 by Kamal"*), a relative/absolute timestamp, a category tag (confirmed values: **RENT**, **PAYMENT**), and a mark-as-read icon.
- **Confirmed notification types:** Payment Reminder, Refund Made, Assets Received, Assets Delivered, Rent Starting, Rent Payment Received. Every notification is generated automatically from another module's event — this is a read-only feed, not a place where notifications are authored directly.

### 1.3 Expenses
- **List:** Number, Title, Expense date, Category, User, **Expense type**, Price, Notes, Bills, Actions.
- **Create form** ("Add new"): Title*, Price*, Expense date, **Expense type** (dropdown, confirmed default value **"Global expense"** — implying at least one other type exists, e.g. an expense tied to a specific rentout, consistent with the `rentout_id` link modeled below), Expense category, **Expense by** (a user), Notes, **Expense bills** (file upload). Buttons: Back, Save, Save and Create New.

---

## 2. Backend — Data Model

```
Customer                                             // also the Supplier record — see note below
  id, customer_type: enum('individual','business')
  name, mobile, alternate_mobile_1, alternate_mobile_2, email, date_of_birth
  customer_category_id, customer_image_url
  gst_number, aadhaar_number
  is_customer (bool), is_supplier (bool), is_active (bool)
  verified (bool)
  document_details[], signature_url
  home_branch_id

CustomerAddress
  id, customer_id, address_1, address_2, landmark, city, state, country, zip_code
  address_type, is_billing_address (bool), is_shipping_address (bool)
  // NOTE (confirmed): the Customer create form has a "Supplier" checkbox alongside "Customer" —
  // Customer and Supplier are the same Party entity, not separate tables. Any PurchaseOrder.supplier_id
  // or ReturnOrder.supplier_id in the Inventory module should reference Customer.id filtered to
  // is_supplier=true, rather than a standalone Supplier table.

Notification
  id, type: enum('payment_reminder','refund_made','assets_received','assets_delivered',
                  'rent_starting','rent_payment_received', ...)   // confirmed 6 values; extensible
  category: enum('rent','payment')                     // confirmed tag values
  title, description                                    // description is a rendered template, e.g.
                                                          // "Payment of {amount} received from {customer} for {rentout_id} on {date} by {user}"
  related_rentout_id (nullable), related_customer_id (nullable), related_payment_id (nullable)
  triggered_by (user_id), created_at
  read (bool), read_at (nullable)

Expense
  id, number, title, price, expense_date
  expense_type: enum('global','rentout')              // confirmed default "Global expense"; "rentout" ties to rentout_id
  category_id, expense_by (user_id)
  notes, bills[]
  rentout_id (nullable — populated when expense_type='rentout')
```

---

## 3. Backend — Business Logic

### 3.1 Notification generation (event-driven, not authored)
Every confirmed notification type maps to a lifecycle event elsewhere in the system — Notifications has no "create" UI of its own:

| Notification type | Triggered by |
|---|---|
| Rent Starting | scheduled job, when `Rentout.rent_from` is reached |
| Assets Delivered | Rentout "Deliver assets" tab action |
| Assets Received | Rentout return/receipt action |
| Rent Payment Received | `Payment` insert with purpose='payment' |
| Refund Made | `Payment` insert with purpose='refund' or 'deposit_refund' |
| Payment Reminder | scheduled job, comparing `Rentout.rent_to`/balance against today |

Each should be inserted as a `Notification` row at the moment its trigger fires (or, for the two scheduled-job types, by a recurring check), never written directly by a user.

### 3.2 Customer/Supplier unification
Because `is_customer` and `is_supplier` are independent flags on the same record, a single Customer can transact as both — e.g. a supplier who also rents equipment. Any Purchase Order / Return Order Supplier field should be validated against `Customer.is_supplier=true` at write time; a Customer-only record (`is_supplier=false`) should not be selectable there. `verified` (shown in the Customers list) is a separate flag from `is_active` — recommended meaning: `verified` reflects identity/KYC confirmation (relevant given Aadhaar/GST capture on the form), while `is_active` gates whether the record can be used in new transactions at all.

---

## 4. Backend — API Surface

```
# Customers (and Suppliers, via is_supplier flag)
GET    /customers?q=&is_supplier=&is_active=&customer_type=
POST   /customers
GET    /customers/:id
PATCH  /customers/:id
DELETE /customers/:id
POST   /customers/import-vcf
POST   /customers/import-excel
GET    /customers/sample-file

# Notifications
GET    /notifications?read=&category=rent|payment&view=all|unread
POST   /notifications/read-all
PATCH  /notifications/:id/read

# Expenses
GET    /expenses?expense_type=global|rentout&category_id=&user_id=&q=
POST   /expenses
GET    /expenses/:id
PATCH  /expenses/:id
DELETE /expenses/:id
```

---

## 5. User Stories

- As an operator onboarding many existing customers at once, I import them from a VCF or Excel file instead of entering each one by hand.
- As any staff member, I get a running feed of what's happening across the business (payments received, assets delivered/returned, rents starting, refunds) without having to check each module separately.
- As accounts staff, I can log an expense either as a general business cost or tied to a specific rentout, so rentout-level profitability can be calculated later.

---

## 6. Acceptance Criteria

- A Customer record with `is_supplier=false` never appears in a Purchase Order or Return Order's Supplier field.
- Every Payment, refund, delivery, receipt, and rent-start event produces exactly one corresponding Notification — no duplicates, no silent misses.
- An Expense with `expense_type='rentout'` always carries a `rentout_id`; an Expense with `expense_type='global'` never does.

---

## 7. Open Questions

1. What are the two boolean columns after "Verified" on the Customers list — do they correspond exactly to the Customer/Supplier/Active flags on the create form, or is one of them something else (e.g. "Has GST")?
2. What determines "Verified" — a manual staff action, an OTP/document check, or something else? Not captured in the screenshots.
3. Beyond "Global expense," what other `expense_type` values exist — is "Rentout expense" the only other one, or are there more (e.g. per-asset maintenance)?
4. Does the Notifications "View" dropdown (currently showing "All") support more than All/Unread — e.g. filtering by the RENT/PAYMENT category tags directly?
5. Are Payment Reminder notifications sent only once per rentout, or do they repeat on a schedule until the balance is cleared?
