# CLAUDE.md

Read this fully before making any change. It describes what we are building, how we are building it, and what is decided so far. More pages and sections will be added over time, so only build what is described here.

## 1. Project go
al

Quicky is a comprehensive web application with two modules behind one shared login and a module switcher:

1. **QuickShip**: already complete and live. Do not change it, do not touch its navigation, screens, or data. Ignore it for all work in this file.
2. **Sales Tracker**: the focus of all current work.

The company currently runs its sales tracking in Excel workbooks. The workbooks are rebuilt by hand each period and involve a lot of repeated calculation and manual re-entry. The goal of Sales Tracker is to replace that with a simple, clean app that:

- captures each sale once, through a form
- stores it in Supabase
- turns that data into clear visuals so salespeople can see how they are doing without touching a spreadsheet
- over time, automates the target and commission calculations that are done by hand today

Simplicity and clarity matter more than feature count. If a screen looks busy or confusing, simplify it.

## 2. History and how to treat existing code

Sales Tracker was built once before, and it did not turn out the way we intended. This time we build **page by page and feature by feature**, and each page is designed and approved before it is built.

- There is existing Sales Tracker code in the repo (under `src/sales/`) and a Supabase migration for a previous schema. Treat all of it as **reference material, not as a trusted base**. Reuse pieces only when they match this document.
- Before changing anything, audit what exists and report what you found. Do not delete or rewrite large areas without showing a summary first.
- Do not assume the previous migration has been applied to the live Supabase project. Check the real database state first.
- Do not build anything that is not described in this file. If something is unclear, ask.

## 3. Stack and environment

- Frontend: React + TypeScript, Vite
- Backend: Supabase (Postgres, Row Level Security, Storage)
- Hosting: Vercel, same repo as QuickShip
- Repo: `github.com/shivendrakc/Quicky.git`
- Supabase project ref: `oidixplcgdwipnuwybpq`
- Auth: one shared login for the whole app. There are no per-user accounts, so "who did this" is always a typed or selected name, not a login identity.
- Scope for now: a single store (Fyshwick). Key data to a `store` entity so multi-store is not a rewrite later, but build no multi-store UI.
- Financial year runs 1 July to 30 June.

### Safety rules for the live database

- The Supabase project is live. Write every schema change as a migration file under `supabase/migrations/` and **show it to the user before it is applied**.
- Never run destructive SQL (drop table, delete rows, truncate) without explicit confirmation in chat.
- Keep RLS enabled on every table, following the same pattern as QuickShip (authenticated users only).
- Never commit secrets. The `.env` file holds `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only. Do not use or expose a service role key in frontend code.
- If a TypeScript or build error appears, run the build (`npm run build`) and fix it before reporting a task as done.

## 4. App layout

Sales Tracker is a **dashboard-style app**:

- A persistent **sidebar on the left** with the navigation items. Clicking an item switches the main content area.
- This sidebar belongs to Sales Tracker only. QuickShip keeps its own navigation.
- A way to go back to the module switcher (QuickShip or Sales Tracker) must always be available.
- The visual design is not final. The user will supply dashboard inspiration images, and each page is designed against its own reference before it is built. Until a design is approved, build structure and behavior only and keep styling plain and consistent. Do not invent a heavy visual style.

### Pages defined so far

1. **Sales Orders**: the table of all logged sales (see section 6).
2. **Log Sale form**: the entry form (see section 5). It opens from the **Add** button on the Sales Orders page, so it is part of the Sales Orders flow and not a separate page of its own.
3. **Consultants**: the list of staff names (see section 6a).
4. **Consultant profile** (phase 2, section 10): opens from a name on the Consultants page.
5. **Store Achievement** (phase 2, section 10a): sidebar item after Consultants.
6. **Targets & Commission** (phase 2, section 10b): sidebar item after Store Achievement.
7. **Team overview** (phase 2, section 10): a new sidebar item, still planned.

More pages (calendar, drill-down, shifts admin) are planned later. Do not build them yet.

## 5. Log Sale form

One single form with all fields visible on one screen. It is **not** a step-by-step wizard. The same form is used to add a new sale and to edit an existing one (pre-filled).

### Fields, in order

1. **Date and timestamp**: the sale date, plus an automatic entry timestamp (`logged_at`) set when the record is first saved. The user cannot edit `logged_at`.
2. **Consultant**: the sales consultant who made the sale. Picked from the Consultants list (section 6a).
3. **Order number**
4. **Category**: Casegoods, Dining Table, Sofa. More than one can apply to the same order. Shown in the table joined with " + " (for example "Dining Table + Sofa").
5. **Guardsman** (insurance): a yes/no toggle for Dining Table and a yes/no toggle for Sofa, kept separate so each is tracked on its own.
   - Casegoods never has Guardsman. Show no Guardsman option for it.
   - A Guardsman toggle appears only when its category (Dining Table or Sofa) is selected, and is hidden otherwise.
   - If a category is deselected, its Guardsman value resets to no.
   - Shown in its own table column as green badges ("Guardsman Dining", "Guardsman Sofa").
6. **Sofa MTO** (made to order): a yes/no toggle shown only when Sofa is selected (resets to no if Sofa is deselected).
   - MTO sales cannot be changed and are non-refundable. When MTO is yes, the person must tick a confirmation that they told the customer this, or the sale cannot be saved.
   - MTO needs a deposit, but the sale can still be saved without one (the customer is often sent a payment link valid for 24 hours). An MTO sale with a $0 deposit is flagged "MTO deposit missing" in the table until a deposit is recorded.
7. **Delivery type** (required): Metro, Service area, Out of metro, or Pick up (rare).
   - Out of metro: the person must tick that the customer has been advised delivery takes about 3 weeks after the dispatch date, or the sale cannot be saved. The date field becomes the **dispatch date**.
   - Pick up: the date field becomes the pick up date.
   - Metro and Service area need nothing extra.
8. **Delivery date** (dispatch date for Out of metro, pick up date for Pick up) and a **date checked** indicator.
9. **Total value** of the invoice.
10. **Deposit** paid.
11. **Entered by**: who made this entry in the system. Picked from the Consultants list (not a login).
12. **Notes**: free text, optional.

The confirmation ticks are form gates and are not stored: a saved MTO or Out of metro sale could only have been saved with its tick.

All money values are in AUD, stored as numeric, and shown with two decimals.

Required fields: date, consultant, order number, delivery type, total value, entered by. Validate on save and show clear inline errors.

## 6. Sales Orders page

A table showing every logged sale with all the details entered, newest first by default.

- **Add** button at the top: opens the Log Sale form (as a panel, drawer, or modal, whichever suits the approved design). On save, the new row appears in the table.
- **Edit** per row: opens the same form pre-filled. Save updates the record in place.
- **Delete** per row: always ask for confirmation first. Deleting is permanent.
- Basic search and filter (by consultant, date range, status) is expected, but keep it simple.
- Each row shows its **audit status** by color (section 7).

## 6a. Consultants page

A sidebar item **Consultants** under Sales Tracker. Personal profiles for each consultant are planned later; do not build them yet.

- Shows the list of consultants, sorted by name.
- **Add**: type a name and add it. Names are unique (ignoring case).
- **View** per row: opens the consultant's profile (section 10). Clicking the name does the same.
- **Rename** per row. Because sales link to consultants by id, a rename shows on every past sale.
- **Delete** per row, with confirmation. Blocked if the consultant is linked to any sale (as consultant, entered by, or audited by); rename instead.
- Consultant, Entered by, and Audited by all pick from this one list.

## 7. Audit system (the review rule)

Every logged sale must be checked by someone within 2 days. The row color tells everyone what needs attention.

| State | Condition | Row color |
|---|---|---|
| Normal | Audited, or logged less than 24 hours ago | No highlight |
| Yellow | Not audited, 24 hours or more since `logged_at` | Yellow |
| Red | Not audited, 48 hours (2 days) or more since `logged_at` | Red |

- Each unaudited row has an **Audited** button. Clicking it records the audit and returns the row to normal.
- Record `audited_at` (timestamp, nullable) and `audited_by_id` (a consultant from the list, nullable) when the button is clicked.
- Status is **computed live from timestamps and never stored** as a fixed value.
- Time-based states must update without a page refresh. Re-evaluate periodically (for example once a minute).
- Editing a row does not count as auditing it. Auditing is always a separate, deliberate action.
- Hours are plain wall-clock hours, not business hours.

## 8. Data

All sales are stored in Supabase in an `orders` table (or equivalent, confirm against the real database state first). It needs to hold at minimum:

- id, store reference
- sale date, `logged_at`
- consultant (link to `consultants`), order number
- casegoods, dining table, sofa (booleans), sofa MTO (boolean)
- guardsman on dining table (boolean), guardsman on sofa (boolean)
- delivery type (metro, service area, out of metro, pick up), delivery date, delivery date checked
- total value, deposit
- entered by (link to `consultants`), notes
- `audited_at`, `audited_by_id` (link to `consultants`)
- `updated_at`

A `consultants` table holds the staff list: id, store reference, name (unique per store, ignoring case), created at.

Propose the exact schema as a migration for approval before applying it.

## 9. Decisions (confirmed 2026-12-09)

1. **Wholesale**: removed (2026-12-09). Not needed. Consultant is its own field.
2. **Delivery date checked**: a yes/no tick meaning the user has confirmed the delivery date. It is important, so make it clearly visible on the form and in the table.
3. **Editing after audit**: the sale stays audited. Editing never changes audit status.
4. **Consultant and entered by**: these are often different people (a sale can be in one person's name and processed by someone else), so both are logged separately. Since 2026-12-09 both, and Audited by, are picked from the managed Consultants list (section 6a) instead of free text.
5. **Delete**: hard delete, for wrong or bad entries. Always confirm first.

## 10. Phase 2: consultant performance and targets

Status: **approved 2026-12-09.** No design references; build with plain styling, user will request changes. Phase 1 (sections 5 to 9) is complete and committed (`a1dbc9e`).

Goal: use the logged sales to show each consultant how they are doing, and let a monthly dollar target be set for each person.

### How numbers are counted (confirmed 2026-12-09)

- **Period**: calendar month, by **sale date** (not `logged_at`). A month picker defaults to the current month.
- **Sales value**: the sum of Total value of the consultant's sales in the period. This is "how much money they made". Commission is still out of scope.
- **Units**: an order that includes a category counts as 1 for that category. There are no quantities, so 1 order with a sofa = 1 sofa sale.
  - Sofa orders, Dining Table orders, Casegoods orders.
  - Order count.
- **Guardsman**, tracked separately:
  - Guardsman Dining: count, and attach rate = Guardsman Dining / Dining Table orders.
  - Guardsman Sofa: count, and attach rate = Guardsman Sofa / Sofa orders.
- **Target**: one dollar sales-value target per consultant per month, calculated from shifts (section 10b). Progress = sales value / target.
- Credit always goes to the **Consultant** on the sale, never to Entered by.

### Pages (build in this order, each approved before the next)

1. **Consultant profile** (`/sales/consultants/:id`, opened by clicking a name on the Consultants page)
   - Month picker.
   - Sales value against target with a progress bar. The target is the calculated one from section 10b and is not edited here (manual targets were removed on 2026-12-09).
   - Tiles: orders, sofa orders, dining table orders, casegoods orders, Guardsman Dining (count and attach rate), Guardsman Sofa (count and attach rate).
   - A chart of the last 12 months: sales value per month against that month's target.
2. **Team overview** (new sidebar item)
   - Month picker.
   - Every consultant side by side: sales value, target, % of target, orders, sofa, dining table, casegoods, Guardsman Dining, Guardsman Sofa, plus a store total row.
   - A chart comparing sales value against target per consultant.

### Data

- Table `consultant_targets` (manual monthly targets) was created but is no longer used since targets became calculated (section 10b).
- Stats are computed from `orders`; nothing is stored. Each page loads only the date range it needs (a month, or 12 months), which also keeps requests under the 1000-row cap.
- The old store-level `monthly_targets` table (from migration `20260914210346`) is not used.

### Open points

- Design references for both pages (section 4). Until then, plain styling and simple charts without a new charting library.
- Anyone logged in can set targets (shared login, section 3).

## 10a. Store Achievement page

Confirmed with the user 2026-12-09. Sidebar item **Store Achievement**, after Consultants. Team overview (section 10, page 2) is still planned as a separate page.

- **Period**: financial year (1 July to 30 June), with a year switcher. All consultants' sales added up, by sale date.
- **Target**: sales value only. One yearly store target, held as 12 monthly targets.
  - Set it by typing a yearly amount and splitting it evenly across months (to the cent), then adjust any month. The year is always the sum of the months.
  - Weekly targets are derived, not stored: weeks run Monday to Sunday and are cut at month edges ("part week"), and a week's target is the month's target times its days over the month's days. So a month's weeks add up to the month.
- **Year panel**: sales value against the yearly target with a progress meter. For the current year, also "target to date" (full months so far plus the current month's share by day) and whether the store is ahead or behind.
- **Analytics without targets** (Guardsman and items): the six count tiles for the year (orders, sofa, dining table, casegoods, Guardsman Dining and Sofa with attach rates), and the same counts per week.
- **Chart**: sales value per month (July to June) with target ticks. Clicking a month selects it.
- **Selected month by week**: a table of each week's target, sales value, % of target, and counts, with a month total row.
- **Data**: table `store_targets` (store, year, month, target value), one row per store and month. The old `monthly_targets` table is not used. Store orders for the year are fetched in pages of 1000.

## 10b. Targets & Commission (backbone, placeholder formula)

Confirmed with the user 2026-12-09. **The user will supply the exact target formula and commission base later.** Until then the rules below are placeholders, and all of them live in `src/sales/targets/calc.ts` so they can be replaced in one place.

- Sidebar item **Targets & Commission**, after Store Achievement. Month switcher; the page also shows the financial quarter.
- **Shifts**: for each consultant and month, record the number of weekday shifts and weekend shifts. One section (card) per consultant.
- **Shift weights**: a weekday shift and a weekend shift each count for an editable weight (store-wide, all months). Weighted shifts = weekday shifts x weekday weight + weekend shifts x weekend weight. Defaults are 1 and 1 until the user sets them.
- **Monthly target (placeholder)**: the store's monthly target (section 10a) shared between consultants in proportion to weighted shifts. No target when the store target or the consultant's shifts are missing. This calculated target replaces manual targets everywhere, including the profile page.
- **Quarterly target**: the sum of the three monthly targets in the financial quarter (Q1 Jul-Sep, Q2 Oct-Dec, Q3 Jan-Mar, Q4 Apr-Jun). Months without a target are flagged.
- **Quarterly commission tiers** (confirmed): 125% of the quarterly target earns 0.5%, 150% earns 1%, 175% earns 1.5%. Only the highest tier reached applies.
- **Commission base (placeholder)**: the tier's rate times the consultant's whole quarterly sales value.
- Each card shows: shifts (editable), weighted shifts, monthly target and sales, quarterly target and sales, a progress meter, the tier reached with commission amount, and how much more is needed for the next tier.
- **Data**: `consultant_shifts` (store, consultant, year, month, weekday shifts, weekend shifts), `target_settings` (one row per store: weekday weight, weekend weight). Targets and commission are computed, not stored.

## 11. Not in scope right now

- Everything on QuickShip
- Calendar view, drill-down, leaderboard (consultant profiles and team overview are in scope, section 10)
- Loading, hurdles, and any commission or target rule not described in section 10b (the 10b formula itself is a placeholder until the user supplies it)
- Cancellations and reversals
- Per-user accounts
- Multi-store support

Commission rules and any target formula beyond a typed monthly dollar target will be added to this file when we reach them, so do not guess at them from old code or the old spreadsheets.

## 12. Working agreement

- Work in small steps. Finish one page or feature, show it, and wait for approval before starting the next.
- Before starting a task, say in one or two sentences what you are about to do.
- When done, report what changed, which files, and anything that needs the user's decision.
- Keep code simple and typed. No unused dependencies, no dead code, no half-finished features.
- Do not use em dashes in any text written for the user, including UI copy, comments, and commit messages.

## 13. Progress log

Update this section after every change or decision: add a dated line, then refresh "Next step" and "Known issues".

### Log

- 2026-10-01: Redesign phase 1 started (commit `ade980c`).
- 2026-10-18 (uncommitted): App shell in place. Shared login with a 12 hour per-device session (`src/lib/auth.ts`), module switcher at `/modules` (`src/pages/ModuleSwitcher.tsx`), shared sidebar layout driven by `src/components/modules.ts`. Sales Tracker routes `/sales` to `/sales/orders`, which is a placeholder (`src/sales/orders/SalesOrders.tsx`). Build passes.
- 2026-10-18: Progress log restored. Build process and end goal restated for user confirmation.
- 2026-12-09: Forgot password fixed. The live Supabase "Reset Password" email template now sends the code (`{{ .Token }}`) instead of a magic link, matching the code entry flow in `src/pages/Login.tsx`. Dashboard change only, no code change. User confirmed it works.
- 2026-12-09: Started work on the Sales Orders page and Log Sale form (sections 5 to 7).
- 2026-12-09: Section 9 open questions answered and recorded as decisions.
- 2026-12-09: Live database checked (read-only probe). Migration `20260914210346` is applied: `stores`, `orders`, `monthly_targets`, `shift_weight_settings`, `staff_shifts`, `staff_loading`, `staff_monthly_target_snapshots` exist. Live `orders` uses the old columns (`dining`, `upholstery`, `guardsman_category`, `del_type`, `checked_at`, etc.) and has no `wholesale`, `sofa`, or `audited_at`. Row counts unknown (RLS hides rows from the anon key).
- 2026-12-09: Drafted `supabase/migrations/20261209000000_orders_sales_logger.sql` to reshape `orders` for sections 5 to 8. Not applied, awaiting approval.
- 2026-12-09: User approved the migration, including dropping the 6 old columns. It cannot be applied from this machine (no Supabase CLI or DB access), so the user runs it in the Supabase SQL editor.
- 2026-12-09 (uncommitted): Sales Orders page built with plain styling under `src/sales/orders/`: table with search and filters (consultant, sale date range, audit status), Add and Edit via the Log Sale form in a modal (`OrderForm.tsx`), Audited and Delete dialogs (`OrderDialogs.tsx`), live audit colors re-evaluated every minute (`auditStatus.ts`). Build and lint pass. Not yet tested against the live database.
- 2026-12-09: First run of the migration failed (`orders_audit_pair` violated: existing rows have `checked_at` but no name) and rolled back with nothing applied. Fixed by backfilling `audited_by = 'Unknown'` before the constraint is added. This also shows the live `orders` table has existing rows.
- 2026-12-09: Migration `20261209000000` applied by the user (confirmed by probe).
- 2026-12-09 (uncommitted): Form and table revised from user feedback. Wholesale removed. Category shown joined with " + ". New Guardsman column with green badges. Sofa MTO toggle with a required non-changeable / non-refundable confirmation, and an "MTO deposit missing" flag (badge, count, filter) when the deposit is $0. Required delivery type (Metro, Service area, Out of metro, Pick up) with its own column; Out of metro needs a required 3-week timeframe acknowledgement and its date becomes the dispatch date. Section 5 and 8 updated. Drafted `20261209010000_orders_mto_delivery_type.sql` (drops `wholesale`, adds `delivery_type` and `sofa_mto`). Build and lint pass.

- 2026-12-09: Migration `20261209010000` applied by the user (confirmed by probe).
- 2026-12-09 (uncommitted): Consultants page added (sidebar item, `src/sales/consultants/`): list, add, rename, delete (blocked when linked to sales). Consultant, Entered by, and Audited by now pick from this list (`ConsultantSelect.tsx`). Shared UI moved to `src/sales/ui.tsx` and the store lookup to `src/sales/store.ts`. Drafted `20261209020000_consultants.sql`: creates `consultants` (RLS on), fills it from names already on sales (skipping the 'Unknown' placeholder), links `orders` by `consultant_id`, `entered_by_id`, `audited_by_id`, then drops the old name columns. Build and lint pass.

- 2026-12-09: Migration `20261209020000` applied (confirmed by probe). Phase 1 committed by the user (`a1dbc9e`).
- 2026-12-09: Phase 2 started. Counting rules, money, target type, and page layout confirmed with the user and written up in section 10. Drafted `20261209030000_consultant_targets.sql` (not applied).

- 2026-12-09: User approved the phase 2 spec and said to proceed with my own design (they will ask for changes later). Migration `20261209030000` applied (confirmed by probe). Section 10 status: approved.
- 2026-12-09 (uncommitted): Consultant profile page built (`src/sales/consultants/ConsultantProfile.tsx`, route `/sales/consultants/:id`, opened from a name on the Consultants page). Month picker (previous / next / this month), sales value against target with a progress meter and in-place target editing (`targetsApi.ts`, upsert per consultant and month), six tiles (orders, sofa, dining table, casegoods, Guardsman Dining and Sofa with attach rate), and a 12-month column chart with target ticks, hover readout, and a table view (`MonthlyChart.tsx`, bar color `#c97a40` validated for the dark surface). Shared helpers: `src/sales/months.ts`, `src/sales/stats.ts`; `parseMoney` moved to `orders/format.ts`. Page title in `DashboardLayout.tsx` now also matches sub-pages. Build and lint pass. Not yet viewed in a browser (needs the shared login).

- 2026-12-09 (uncommitted): Added a View button on each row of the Consultants page that opens the profile (the name link still works too). Section 6a updated.

- 2026-12-09 (uncommitted): Fixed the chart readout line overlapping the top axis label. Cause: the global `p { margin: 0 }` in `src/index.css` overrides Tailwind margin classes on `<p>`, so margin-bearing `<p>` tags in Sales Tracker are now `<div>`s (also restores spacing on error messages and delete dialogs). Chart month labels thin to every other month on small screens and columns can shrink, so the chart fits phone widths. Checked with headless Chrome screenshots at 1150px and 500px.

- 2026-12-09 (uncommitted): Store Achievement page built (section 10a): `src/sales/achievement/` (`StoreAchievement.tsx`, `StoreTargetsDialog.tsx`, `storeTargetsApi.ts`), route `/sales/store`, sidebar item. Shared pieces moved up to `src/sales/`: `MonthlyChart.tsx` (now with clickable months), `StatTiles.tsx`, `TargetMeter.tsx`; the profile page uses them. Added financial year and week helpers to `months.ts` and a paged `listOrdersBetween` in `orders/api.ts`. Drafted `20261209040000_store_targets.sql` (not applied). Build and lint pass; week splitting and the targets dialog checked with headless Chrome. The full page is not yet viewed against live data.

- 2026-12-09: Migration `20261209040000` applied and Store Achievement approved by the user. User committed up to that point; the remaining changes from today will go in one big commit.
- 2026-12-09 (uncommitted): Targets & Commission backbone built (section 10b): `src/sales/targets/` (`TargetsCommission.tsx`, `api.ts`, `calc.ts`), route `/sales/targets`, sidebar item. Profile page now shows the calculated target (read-only) and the manual target editor and `consultants/targetsApi.ts` were removed. Added financial quarter helpers to `months.ts`. Drafted `20261209050000_shifts_and_target_settings.sql` (not applied). Build and lint pass; calculation and commission tiers checked with a headless test case.

### Next step

1. User runs `20261209050000_shifts_and_target_settings.sql` in the Supabase SQL editor.
2. User sets shift weights and records shifts, reviews the page, and later supplies the exact target formula and commission base.
3. One big commit of today's changes when the user says so.
4. Team overview page (section 10, page 2) is still planned.
3. User supplies a design reference for Sales Orders, then restyle against it.

### Known issues

- Old Sales Tracker code under `src/sales/` (entry, tracker, review, `SalesApp.tsx`, `api.ts`, `types.ts`) is not routed or used. To be reviewed and removed or reused once the new pages exist.
- Migration `20260914210346_rebuild_sales_tracker_schema.sql` created tables that are unused (`monthly_targets`, `shift_weight_settings`, `staff_shifts`, `staff_loading`, `staff_monthly_target_snapshots`). They can be dropped once the user confirms.
- Shell work is uncommitted, and the diff touches QuickShip pages and the shared layout. User to confirm before committing.
- Production bundle is over 500 kB (Vite warning only).
- `src/index.css` has unlayered element rules (`p { margin: 0 }`, `h1`, `h2`) that beat Tailwind utilities. In Sales Tracker, avoid putting margin classes on `<p>` and avoid `h1`/`h2`; use `<div>`.
- Table `consultant_targets` is unused since targets became calculated (section 10b). It can be dropped once the user confirms.
- Placeholder target formula: if only some consultants have shifts recorded for a month, those consultants share the whole store target. Record everyone's shifts before reading targets.
- Sales Orders loads every order in one request. Supabase caps a request at 1000 rows by default, so paging or a date-limited query is needed before the table passes 1000 sales.
