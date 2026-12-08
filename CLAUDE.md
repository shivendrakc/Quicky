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

More pages (calendar, drill-down, leaderboard, rep dashboards, targets and shifts admin) are planned later. Do not build them yet.

## 5. Log Sale form

One single form with all fields visible on one screen. It is **not** a step-by-step wizard. The same form is used to add a new sale and to edit an existing one (pre-filled).

### Fields, in order

1. **Date and timestamp**: the sale date, plus an automatic entry timestamp (`logged_at`) set when the record is first saved. The user cannot edit `logged_at`.
2. **Wholesale**: yes/no toggle.
3. **Consultant**: the sales consultant who made the sale. Free text with suggestions from names already used.
4. **Order number**
5. **Category**: Casegoods, Dining Table, Sofa. More than one can apply to the same order.
6. **Guardsman** (insurance): a yes/no toggle for Dining Table and a yes/no toggle for Sofa, kept separate so each is tracked on its own.
   - Casegoods never has Guardsman. Show no Guardsman option for it.
   - A Guardsman toggle appears only when its category (Dining Table or Sofa) is selected, and is hidden otherwise.
   - If a category is deselected, its Guardsman value resets to no.
7. **Delivery date** and a **delivery date checked** indicator.
8. **Total value** of the invoice.
9. **Deposit** paid.
10. **Entered by**: who made this entry in the system (name, not a login).
11. **Notes**: free text, optional.

All money values are in AUD, stored as numeric, and shown with two decimals.

Required fields: date, consultant, order number, total value, entered by. Validate on save and show clear inline errors.

## 6. Sales Orders page

A table showing every logged sale with all the details entered, newest first by default.

- **Add** button at the top: opens the Log Sale form (as a panel, drawer, or modal, whichever suits the approved design). On save, the new row appears in the table.
- **Edit** per row: opens the same form pre-filled. Save updates the record in place.
- **Delete** per row: always ask for confirmation first. Deleting is permanent.
- Basic search and filter (by consultant, date range, status) is expected, but keep it simple.
- Each row shows its **audit status** by color (section 7).

## 7. Audit system (the review rule)

Every logged sale must be checked by someone within 2 days. The row color tells everyone what needs attention.

| State | Condition | Row color |
|---|---|---|
| Normal | Audited, or logged less than 24 hours ago | No highlight |
| Yellow | Not audited, 24 hours or more since `logged_at` | Yellow |
| Red | Not audited, 48 hours (2 days) or more since `logged_at` | Red |

- Each unaudited row has an **Audited** button. Clicking it records the audit and returns the row to normal.
- Record `audited_at` (timestamp, nullable) and `audited_by` (name, nullable) when the button is clicked.
- Status is **computed live from timestamps and never stored** as a fixed value.
- Time-based states must update without a page refresh. Re-evaluate periodically (for example once a minute).
- Editing a row does not count as auditing it. Auditing is always a separate, deliberate action.
- Hours are plain wall-clock hours, not business hours.

## 8. Data

All sales are stored in Supabase in an `orders` table (or equivalent, confirm against the real database state first). It needs to hold at minimum:

- id, store reference
- sale date, `logged_at`
- wholesale (boolean), consultant, order number
- casegoods, dining table, sofa (booleans)
- guardsman on dining table (boolean), guardsman on sofa (boolean)
- delivery date, delivery date checked
- total value, deposit
- entered by, notes
- `audited_at`, `audited_by`
- `updated_at`

Propose the exact schema as a migration for approval before applying it.

## 9. Open questions to confirm with the user before building

These were not fully specified. Ask rather than guess.

1. **Wholesale and consultant**: is "Wholesale" a simple yes/no, and is Consultant a separate field? (Assumed yes to both.)
2. **Delivery date checked**: is this a yes/no tick that someone confirmed the delivery date, or something else?
3. **Editing after audit**: if a sale is edited after it has been audited, does it stay audited, or should it go back to needing a check?
4. **Consultant and entered-by lists**: should these be a fixed managed list of staff names, or free text with suggestions?
5. **Delete**: should delete be a hard delete, or a soft delete that keeps the row hidden but recoverable?

## 10. Not in scope right now

- Everything on QuickShip
- Calendar view, drill-down, leaderboard, rep dashboards
- Targets, shifts, weighting, and commission calculation
- Cancellations and reversals
- Per-user accounts
- Multi-store support

Targets and commission rules will be added to this file when we reach them, so do not guess at them from old code or the old spreadsheets.

## 11. Working agreement

- Work in small steps. Finish one page or feature, show it, and wait for approval before starting the next.
- Before starting a task, say in one or two sentences what you are about to do.
- When done, report what changed, which files, and anything that needs the user's decision.
- Keep code simple and typed. No unused dependencies, no dead code, no half-finished features.
- Do not use em dashes in any text written for the user, including UI copy, comments, and commit messages.

## 12. Progress log

Update this section after every change or decision: add a dated line, then refresh "Next step" and "Known issues".

### Log

- 2026-10-01: Redesign phase 1 started (commit `ade980c`).
- 2026-10-18 (uncommitted): App shell in place. Shared login with a 12 hour per-device session (`src/lib/auth.ts`), module switcher at `/modules` (`src/pages/ModuleSwitcher.tsx`), shared sidebar layout driven by `src/components/modules.ts`. Sales Tracker routes `/sales` to `/sales/orders`, which is a placeholder (`src/sales/orders/SalesOrders.tsx`). Build passes.
- 2026-10-18: Progress log restored. Build process and end goal restated for user confirmation.
- 2026-12-09: Forgot password fixed. The live Supabase "Reset Password" email template now sends the code (`{{ .Token }}`) instead of a magic link, matching the code entry flow in `src/pages/Login.tsx`. Dashboard change only, no code change. User confirmed it works.
- 2026-12-09: Started work on the Sales Orders page and Log Sale form (sections 5 to 7).
- 2026-12-09: Live database checked (read-only probe). Migration `20260914210346` is applied: `stores`, `orders`, `monthly_targets`, `shift_weight_settings`, `staff_shifts`, `staff_loading`, `staff_monthly_target_snapshots` exist. Live `orders` uses the old columns (`dining`, `upholstery`, `guardsman_category`, `del_type`, `checked_at`, etc.) and has no `wholesale`, `sofa`, or `audited_at`. Row counts unknown (RLS hides rows from the anon key).

### Next step

1. User confirms the end goal summary and build process.
2. User answers the open questions in section 9.
3. Check the live Supabase state, then draft the `orders` migration for approval.

### Known issues

- Old Sales Tracker code under `src/sales/` (entry, tracker, review, `SalesApp.tsx`, `api.ts`, `types.ts`) is not routed or used. To be reviewed and removed or reused once the new pages exist.
- Migration `20260914210346_rebuild_sales_tracker_schema.sql` is applied to the live database and created tables beyond current scope (targets, shifts, loading, snapshots). Its `orders` table does not match section 8.
- Shell work is uncommitted, and the diff touches QuickShip pages and the shared layout. User to confirm before committing.
- Production bundle is over 500 kB (Vite warning only).
