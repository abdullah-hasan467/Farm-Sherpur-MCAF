# Finance synchronisation — what changed and how it works

## The one rule
**Money that leaves the farm is recorded once, in Daily Money Usage.** Everything else follows from it.

| You do this | The system does this automatically |
|---|---|
| Add a Daily Money Usage row (no bill selected) | A matching **Expense** appears (`EXD-<TX id>`), with category, expense type (Operating / Capital), supplier/payee and animal tag. Totals, dashboard, category chart and supplier totals update. |
| Add a Daily row and pick **Pays Bill** | The bill's *Total Paid / Due / Payment Status* update, the supplier balance and Payables update. It is **not** a new expense (the bill already is). |
| Add a Purchase or Expense (bill) | It is a bill: Due until paid. *Paid at Entry* = paid now (counts as money used on the bill's date and shows in Daily Money Usage as "Bill payment (at entry)"). |
| Category **Livestock Purchase** + animal tag (e.g. G-004) | The amount shows as that animal's **Purchase Cost (Daily Money Usage)** and in Financial Reports → Animal Cost. |
| Add a Farm Investment | Linked to the Farm Member whose *Investor Name* matches; the member's **Total Investment** and **Share %** are recalculated. |
| Edit / delete a Daily row | The Expense it created follows (it is derived, so it cannot drift). |

Derived rows are read-only where they appear (Expenses ← Daily, Daily ← bill paid at entry); the edit button opens the source record.

## Totals (no double counting)
- Total Expenses = Expenses (manual bills + rows from Daily) + Purchases.
- Capital spending = Livestock Purchase + Equipment (included in Total Expenses; Net Profit definition unchanged, "Operating Profit" added next to it).
- Money Used (cash out) = Daily Money Usage only (including bills paid at entry). Cash position = Investment + Milk revenue + Sales received − Money Used.
- Payables = unpaid part of bills. Receivables = unpaid part of sales.

## Mistakes corrected
1. Daily Money Usage was added to Expenses *and* to cash separately — entering the same payment in Expenses too would double count. Now one source, linked.
2. Category *Buy Goat* was not in the Expense Category list → now **Livestock Purchase** (list updated; old spellings still recognised).
3. Three Daily rows had no category and had a person's name in the Payment Method field → completed (category Other; "Paid by Hossain/Hasan" moved to Notes; method Other).
4. Supplier balances ignored Daily payees and partial payments → fixed (Paid/Due from real payments).
5. Supplier dropdown list contained investment types → cleaned; Supplier / Customer / Investor dropdowns now also offer the names from the Suppliers, Sales and Farm Members tables.
6. Dashboard "Spending by Category" and Notification Center counted/priced bills incorrectly → fixed.
7. Member Total Investment / Share % were typed by hand → calculated from Farm Investment (Investor Name added to members).
8. Monthly report "Animals Added" read the old Animal Register → now reads all animals.
9. Daily Money Usage: date, category and amount are now required, amount must be > 0, a bill cannot be overpaid.

## Files changed
`shared/modules.js`, `shared/bn.js`, `src/calc.jsx`, `src/Crud.jsx`, `src/Pages.jsx`, `src/ctx.jsx`, `src/remote.jsx`, `src/io.jsx`, `src/styles.css` (3 lines), `data/farm-data.json`, `README.md`. Everything else is unchanged.

## First start after copying
Run `npm run dev`. If a box says the project file differs from the data in this browser, choose **OK = load the project file** (this loads the corrected data).
