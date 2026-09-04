# Product Requirements Document (PRD) — v0.2
## Rental Management System — Medical/Mobility Equipment Rental Platform

**Business:** Axium Health Solutions Pvt Ltd (brand: AeonCare), Chennai — rents wheelchairs, hospital beds/cots, oxygen concentrators, and related mobility/respiratory equipment.
**Scope of this version:** Full functional spec + redesigned UI/UX for **Dashboard, Calendar, and Assets** only. Other modules (Rentouts, Quotations, Payments, Inventory, Customers, Notifications, Expenses, Settings) are named for context but not yet specced — see §7.
**Companion file:** `rental-system-redesign-mockup.html` — interactive mockup of the new design for all three modules (tabs at top switch between them).

---

## 1. Design Direction (why the UI changed)

The reference app is a competent generic admin panel: full-width navy sidebar, dense unstyled tables, one long scrolling create-form. It works, but every screen looks like every other rental/inventory SaaS. The redesign below keeps 100% of the functional data (same fields, same filters, same statuses) but restructures the *information architecture* so the highest-value information surfaces first.

**Token system**

| Token | Value | Use |
|---|---|---|
| Background | `#F2F5F3` | App canvas — cool, calm, clinical without being sterile white |
| Surface | `#FFFFFF` | Cards, panels |
| Primary | `#0F5D52` (deep pine/teal) | Nav, primary actions, "upcoming" status |
| Amber | `#E2A33D` | "Due today / ongoing" — attention, not alarm |
| Coral | `#D6584A` | Overdue / rented-out — urgency |
| Sage | `#4C9A73` | Available / completed — positive |
| Ink / Muted | `#132420` / `#5E7B73` | Text hierarchy |

**Type system** — Space Grotesk (headings, a geometric display face with a technical feel appropriate for equipment tracking), Inter (body/UI), IBM Plex Mono (all numbers — prices, counts, dates), so figures are instantly scannable against prose in a data-dense screen.

**Layout signature**
- A **slim icon rail** (64px) replaces the always-expanded labeled sidebar, reclaiming horizontal space for the wide tables this business actually needs (Assets alone has 17+ columns in the reference app).
- Dashboard leads with an **"attention strip"** — Due out today / Due back today / Overdue — because for a rental operator, "what needs me right now" matters more than a static KPI card grid.
- Calendar becomes a **timeline/Gantt view by default** instead of a month grid, because the core scheduling problem in equipment rental is *date-range overlap per asset*, which a single-day event label can't show.
- Assets becomes a **card grid by default** (table remains available) and the create-form becomes a **4-step wizard** instead of one long scroll, because the reference form had 20+ fields in a single pass.

These are called out inline below wherever a requirement diverges from the reference screenshots.

---

## 2. Module: Dashboard

### 2.1 Purpose
Give an operator a same-day operational read (what's due, what's overdue) before showing historical/analytical data (revenue, status breakdowns).

### 2.2 Confirmed source data (from reference app)
- Summary counts: Customers, Quotations, Rentout, Assets, Stock overview (available/total), Revenue (with an "Overall" filter dropdown)
- **Revenue report**: filterable by Branch, Report type (Rent), Select duration (All/custom), Rent from / Rent to date range, Select view (Day/Week/Month...), Rent status (All others / specific); outputs Total revenue, Total balance, and a bar chart by date
- **Rentout report**: bar chart of rental counts by status — Upcoming, Ongoing, Delivered, Partially delivered, Postponed, Cancelled, Completed, Overdue, Draft — filterable by duration, customer, branch; tabbed by Status / Created by / Assigned to
- **Expense report**: filterable by duration, category, user; tabbed by Year/Month/Week/Day and Category/User
- **Credit report**: per-customer/user Credit vs Expense vs Balance chart, filterable by user

### 2.3 New requirements (redesign)
| # | Requirement |
|---|---|
| D1 | Display an **Attention Strip** with three live counts: Due out today, Due back today, Overdue returns. Each is clickable and deep-links to a pre-filtered Rentouts list. |
| D2 | Display **KPI row** (Customers, Active rentouts, Open quotations, Revenue MTD) as compact cards with a trend indicator (up/flat/down) versus the prior equivalent period. |
| D3 | Replace the plain revenue bar chart with an **area/line trend chart** with a labeled peak point, while preserving all existing filters (Branch, duration, Rent from/to, view granularity, status). |
| D4 | Add a **Fleet Health** widget: a donut showing Available vs Rented out vs Under maintenance as a percentage, plus a legend with raw counts. This is new — the reference app only showed a flat "Stock overview 5/6" number with no visual breakdown. |
| D5 | Keep **Rentout-by-status** as a horizontal bar list (not a full bar chart) inside a compact card, since dashboard real estate now prioritizes the Attention Strip and Fleet Health. |
| D6 | Expense report and Credit report remain as their own filterable widgets/tabs, reachable from the dashboard, but move below the fold or into a "Reports" sub-tab so the primary dashboard stays operational rather than analytical. |
| D7 | Branch selector persists in the top-right of the dashboard header and scopes every widget on the page. |

### 2.4 User stories
- As an operator, when I open the app in the morning, I see immediately how many units go out and come back today, and whether anything is overdue, without opening a report.
- As a manager, I can filter revenue by date range and branch and see the trend, not just a single period's total.
- As an owner, I can tell at a glance what fraction of my fleet is currently rented vs. sitting idle.

### 2.5 Acceptance criteria
- Attention Strip counts match the underlying Rentout records' rent-from/rent-to dates and status for "today" in the business's local timezone.
- All filters present in the reference Revenue/Rentout/Expense/Credit reports are preserved (no filter capability is dropped in the redesign).
- Fleet Health donut recalculates in real time as assets move between Available/Rented/Maintenance states.

---

## 3. Module: Calendar

### 3.1 Purpose
Schedule and visualize rentals and quotations by date, and quickly see what's happening on/around a given day.

### 3.2 Confirmed source data (from reference app)
- Top toolbar: **+ CREATE NEW** dropdown, prev/next/first/last navigation, **Today** button, "View Details On Hover" toggle, "More Records: Dialog View" toggle, month/year label, **Rent / Quotation** toggle, **Month / Week / Day** view toggle
- Left panel: **Status filter** with "View all" plus individual checkboxes: Draft, Upcoming, Delivered, Ongoing, Pending Cancel, Postponed, Completed, Cancelled, Overdue — each with its own color swatch
- Calendar grid: standard month-cell layout; an event renders as a colored label formatted `RentID-CustomerName-Status` (e.g. `R100001-GIRIJA-Ongoing`) on its start date only

### 3.3 New requirements (redesign)
| # | Requirement |
|---|---|
| C1 | Default to a **Timeline view**: rows = assets (or rentals), columns = days, each rental renders as a horizontal bar spanning its full rent-from → rent-to range, color-coded by status using the same palette as the dashboard/status filter. |
| C2 | Keep **Month** and add **Agenda** (flat chronological list) as alternate views via the same view-toggle control, so users who prefer the original month-grid still have it. |
| C3 | Replace the full-width status filter list with a **compact mini-calendar + status filter panel** on the left (as in the reference), so the main view has more horizontal room for the timeline. |
| C4 | Retain the **Rent / Quotation** toggle and **+ Create New** action, now placed as a primary button above the mini-calendar for thumb/mouse proximity to the date picker. |
| C5 | Hovering (desktop) or tapping (mobile) a timeline bar shows customer name, asset, status, and rent-from/rent-to — equivalent to "View Details On Hover" in the reference, generalized to the new bar format. |
| C6 | Status filter checkboxes stay functionally identical (multi-select, "View all" master toggle) — this is preserved behavior, not redesigned, since it already works well. |

### 3.4 User stories
- As an operator, I can see at a glance which assets are booked over a date range and which are free, instead of clicking into each day.
- As an operator, I can still fall back to a familiar month-grid view if I prefer scanning by calendar date rather than by asset.
- As a front-desk staff member, I can filter the calendar to show only Overdue and Ongoing rentals when I'm doing a daily follow-up pass.

### 3.5 Acceptance criteria
- Every rental with a rent-from/rent-to date range appears as a single continuous bar in Timeline view spanning those dates, correctly clipped at the visible date window's edges.
- Switching between Timeline / Month / Agenda preserves the active status filters and selected date range.
- Rent vs Quotation toggle filters the calendar to only that record type in all three views.

---

## 4. Module: Assets

### 4.1 Purpose
Maintain the equipment catalog: identity, pricing, stock, and tax/compliance fields per asset, and support fast asset creation.

### 4.2 Confirmed source data (from reference app)

**List view columns:** checkbox, Images, Name, Calculation method, Purchase price, Purchase date, Day price, Hour price, Month price, Flat rate, Available qty, Total qty, Unit name, Model name, Brand name, Category name, HSN Code, Total Rentals, Actions (edit/delete)

**Toolbar:** + Asset (create), Search, "Show total revenue" toggle, export/download, additional document-style icons, grid-view icon, workflow icon, Filter

**Confirmed sample catalog (6 assets, brand "AeonCare"):**

| Asset | Category | Method | Day | Month | Avail/Total |
|---|---|---|---|---|---|
| AC9983 – Basic Foldable Wheelchair Vissco | Wheelchairs | Day, Month | ₹100 | ₹1,800 | 0/1 |
| ACHB435 – Three Function Cot Manual w/ Wheel | Hospital Bed | Day, Month, Flat | ₹200 | ₹6,000 | 1/1 |
| ACHB475 – Double Function Cot Manual w/ Wheel | Hospital Bed | Day, Month, Flat | ₹133 | ₹4,000 | 1/1 |
| ACHB9046 – Three Function Cot Electric w/ Wheel | Hospital Bed | Day, Month, Flat | ₹233 | ₹7,000 | 1/1 |
| ACWC110A – Basic Electric Wheelchair for Rent | Wheelchair | Day, Month, Flat | ₹233 | ₹7,000 | 1/1 |
| EVOX – Oxygen Concentrator 5-Litre | Respiratory | Day, Month, Flat | ₹233 | ₹7,000 | 1/1 |

**Create Asset form (confirmed fields):** Name*, Purchase date, Barcode, Purchase price, Unit (e.g. Piece), Description, Brand, Model, Category, HSN Code, Deposit, GST % (e.g. 18%), Discount (% or ₹ toggle), "No Inventory Tracking" checkbox, "Enable serial number" checkbox, **Stock Configuration** (Branch, Quantity, running Total across branches), Asset images upload, **Rental calculation method** (repeatable rows: Method + Price, auto-computed Price with GST; "+" to add more methods e.g. Day/Month/Flat/Hour), collapsible **Package items** section, collapsible **Asset links** section, Save / Save and Create New.

### 4.3 New requirements (redesign)
| # | Requirement |
|---|---|
| A1 | Default to a **card grid view** (image, name, category, day/month price, availability badge, quick actions) with a **table view** toggle for users who want the dense spreadsheet-style list. Both views expose the same data — none of the 17 reference columns is removed, they move into the table view and an asset detail panel. |
| A2 | Availability renders as a colored badge ("1 of 1", "0 of 1") using sage (available) / coral (fully booked), rather than a bare number pair, so scarcity is visible without reading two columns. |
| A3 | Replace the single long Create Asset form with a **4-step wizard**: (1) Details — name, brand, model, category, barcode, description; (2) Pricing — calculation methods, GST, deposit, discount; (3) Stock & branch — branch, quantity, serial number/inventory tracking toggles; (4) Media & links — images, package items, asset links. All fields from the reference form are preserved, just grouped by decision rather than presented at once. |
| A4 | Keep the **rental calculation method** as repeatable Method + Price rows with live GST-inclusive price calculation — this pattern already works well and is carried over unchanged into wizard step 2. |
| A5 | "Show total revenue" and Filter remain available in both Grid and Table views, plus category/availability quick-filter chips in the toolbar (new — the reference relied on the single Filter icon for this). |
| A6 | Search, Export, and per-row Edit/Delete actions are preserved from the reference app in both views. |

### 4.4 User stories
- As an operator scanning inventory, I can tell in one glance which equipment is currently available to rent out, without cross-referencing two numeric columns.
- As an operator adding new stock, I fill in one focused screen at a time (details, then pricing, then stock, then media) instead of scrolling a long form and losing my place.
- As a power user, I can switch to table view for bulk review or export, keeping the dense original layout available.

### 4.5 Acceptance criteria
- Every field present in the reference Create Asset form exists somewhere in the 4-step wizard; no data loss between steps (draft state persists if the user navigates back).
- Grid view and Table view show consistent data for the same asset (no divergent values).
- GST-inclusive price recalculates immediately when price or GST % changes, matching the reference app's live calculation behavior.
- HSN Code, Purchase price, and Purchase date remain optional/required exactly as in the reference form (Name is the only field marked required with `*`).

---

## 5. Data Model (entities implied by these three modules)

- **Asset**: id, name, barcode, purchase_price, purchase_date, unit, description, brand_id, model, category_id, hsn_code, deposit, gst_percent, discount(type, value), no_inventory_tracking(bool), enable_serial_number(bool), images[], calculation_methods[{method, price, price_with_gst}], package_items[], asset_links[]
- **Stock**: asset_id, branch_id, quantity
- **Branch**: id, name (e.g. "AeonCare Porur")
- **Category**: id, name (e.g. Wheelchairs, Hospital Bed, Respiratory)
- **Brand**: id, name (e.g. AeonCare)
- **Rentout**: id (e.g. R100001), customer_id, asset_id(s), rent_from, rent_to, status (Draft/Upcoming/Delivered/Ongoing/Pending Cancel/Postponed/Completed/Cancelled/Overdue), created_by, assigned_to, branch_id
- **Quotation**: same shape as Rentout, pre-confirmation
- **RevenueRecord**: date, branch_id, amount, related rentout_id
- **Expense**: date, category, user_id, amount

---

## 6. Non-Functional Requirements

- INR currency, DD.MM.YYYY date format, India/Chennai timezone for "today" calculations
- Multi-branch support (Branch is a first-class filter across Dashboard and Assets)
- Multi-user with roles (Created by / Assigned to fields imply role-based assignment)
- Responsive down to tablet width at minimum, given field staff may check the calendar/assets on the move
- Visible keyboard focus states and reduced-motion support in the redesigned UI

---

## 7. Out of Scope for This Version (flagged for next pass)

Rentouts, Quotations, Payments, Inventory (as distinct from Assets), Customers, Notifications, Expenses (data entry, not just the report), and the full Settings tree (User settings, Business, Integrations, Asset settings, Customer settings, Rent settings, Expense settings, General settings, Permissions, Translation) are visible in the sidebar but not yet specced. Recommend Rentouts + Quotations next, since Calendar and Dashboard both depend on their data model.

---

## 8. Open Questions

1. Should the Timeline calendar row-group by Asset (as mocked) or by Branch — useful once multiple branches are active?
2. Is "Enable serial number" meant to track individual physical units (e.g., which specific wheelchair unit is with which customer), and if so, should that surface in the Asset card/table as a sub-list?
3. Confirm whether "No Inventory Tracking" assets (e.g., consumables) should be excluded from the Fleet Health donut on the dashboard.
4. Is multi-branch stock (seen in Create Asset → Stock Configuration) meant to roll up into one Available/Total figure on the Assets list, or should Branch be a required filter before the list is meaningful?
