/* Monthly expenses: add, edit in place, delete, search and filter. */

let editingExpenseId = null;
const expenseForm = $("expense-form");
expenseForm.elements.category.replaceChildren(...options(EXPENSE_CATEGORIES, "Other"));

render.expenses = function () {
  const filter = $("exp-filter");
  const keep = filter.value;
  const used = EXPENSE_CATEGORIES.filter((c) => data.expenses.some((e) => e.category === c));
  filter.replaceChildren(el("option", { value: "" }, "All categories"), ...options(used, keep));
  if (!used.includes(keep)) filter.value = "";
  renderExpenseTable();
  renderExpenseShare();
  renderCoverNote();
};

function renderExpenseTable() {
  const q = $("exp-search").value.trim().toLowerCase();
  const cat = $("exp-filter").value;
  const body = $("expense-rows");
  const shown = data.expenses.filter((e) => (!q || e.name.toLowerCase().includes(q)) && (!cat || e.category === cat));
  const filtered = shown.length !== data.expenses.length;
  const all = totalExpenses();
  const sub = shown.reduce((s, e) => s + pos(e.amount), 0);
  $("exp-count").textContent = filtered ? `${count(shown.length)} of ${count(data.expenses.length)}` : plural(data.expenses.length, "expense");
  $("expense-total-label").textContent = filtered ? "Shown" : "Total";
  $("expense-total").replaceChildren(peso(sub), filtered ? el("span", { class: "sub" }, `of ${peso(all)} in all`) : "");

  if (!data.expenses.length) {
    body.replaceChildren(el("tr", {}, el("td", { colspan: "3", class: "empty" }, el("p", {}, "No monthly expenses yet. Add one, or start from the sample."), sampleButton("expenses", "Add sample expenses"))));
    return;
  }
  if (!shown.length) {
    body.replaceChildren(el("tr", {}, el("td", { colspan: "3", class: "empty" }, el("p", {}, "No expense matches your search."))));
    return;
  }
  body.replaceChildren(...shown.map((e) => (e.id === editingExpenseId ? editRow(e) : viewRow(e))));
}

function viewRow(e) {
  return el("tr", {},
    el("td", {}, el("strong", {}, e.name), el("span", { class: "sub" }, e.category)),
    el("td", { class: "num" }, peso(e.amount)),
    el("td", { class: "num" }, el("div", { class: "row-actions" },
      el("button", { type: "button", class: "row-btn", "aria-label": `Edit ${e.name}`, onclick: () => { editingExpenseId = e.id; renderExpenseTable(); } }, "Edit"),
      el("button", { type: "button", class: "row-btn row-btn-danger", "aria-label": `Delete ${e.name}`, onclick: () => deleteExpense(e) }, "Delete"))));
}

function editRow(e) {
  const nameIn = el("input", { value: e.name, maxlength: "40", "aria-label": "Expense name" });
  const catIn = el("select", { "aria-label": "Category" }, ...options(EXPENSE_CATEGORIES, e.category));
  const amountIn = el("input", { value: String(e.amount), type: "number", min: "0", step: "0.01", inputmode: "decimal", "aria-label": "Amount per month" });
  const row = el("tr", { class: "is-editing" });
  const commit = () => {
    const dup = data.expenses.some((x) => x.id !== e.id && x.name.toLowerCase() === nameIn.value.trim().toLowerCase());
    if (!validate(row, [
      [nameIn, "Enter the expense name.", !nameIn.value.trim()],
      [nameIn, "This expense is already listed.", dup],
      [amountIn, "Enter an amount greater than ₱0.", badNumber(amountIn) || num(amountIn.value) <= 0],
    ])) return;
    e.name = nameIn.value.trim();
    e.category = catIn.value;
    e.amount = round2(pos(amountIn.value));
    editingExpenseId = null;
    saveData();
    refresh();
    toast(`${e.name} updated to ${peso(e.amount)} a month.`);
  };
  const cancel = () => { editingExpenseId = null; renderExpenseTable(); };
  const keys = (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); commit(); }
    if (ev.key === "Escape") cancel();
  };
  [nameIn, catIn, amountIn].forEach((i) => i.addEventListener("keydown", keys));
  queueMicrotask(() => nameIn.focus());
  row.append(
    el("td", {}, el("div", { class: "field" }, nameIn), el("div", { class: "field" }, catIn)),
    el("td", { class: "num" }, el("div", { class: "field" }, amountIn)),
    el("td", { class: "num" }, el("div", { class: "row-actions" },
      el("button", { type: "button", class: "btn btn-primary btn-sm", onclick: commit }, "Save"),
      el("button", { type: "button", class: "btn btn-quiet btn-sm", onclick: cancel }, "Cancel"))));
  return row;
}

async function deleteExpense(e) {
  const ok = await confirmDialog({
    title: `Delete ${e.name}?`,
    message: `${peso(e.amount)} a month will be taken off your monthly expenses and break-even targets.`,
    confirmLabel: "Delete expense",
    danger: true,
  });
  if (!ok) return;
  const index = data.expenses.findIndex((x) => x.id === e.id);
  data.expenses.splice(index, 1);
  saveData();
  refresh();
  toast(`${e.name} deleted.`, {
    type: "info",
    action: { label: "Undo", run: () => {
      data.expenses.splice(Math.min(index, data.expenses.length), 0, e);
      saveData();
      refresh();
      toast(`${e.name} restored.`);
    } },
  });
}

function renderExpenseShare() {
  const sum = totalExpenses();
  const share = $("expense-share");
  share.replaceChildren(...[...data.expenses].sort((x, y) => pos(y.amount) - pos(x.amount)).map((e) => {
    const pct = sum > 0 ? (pos(e.amount) / sum) * 100 : 0;
    return el("li", {},
      el("div", { class: "share-row" }, el("span", {}, e.name), el("b", {}, `${Math.round(pct)}%`)),
      el("div", { class: "share-bar", "aria-hidden": "true" }, el("span", { style: `width:${pct}%` })));
  }));
  if (!data.expenses.length) share.replaceChildren(el("li", { class: "muted" }, "Add an expense to see its share."));
}

function renderCoverNote() {
  const m = monthSummary();
  const cover = $("expense-cover");
  cover.hidden = !(m.rows.length && m.expenses > 0);
  cover.classList.toggle("is-short", m.gross < m.expenses);
  if (m.gross >= m.expenses) {
    const times = m.gross / m.expenses;
    cover.textContent = `Your products earn ${peso(m.gross, 0)} a month before expenses, so these are covered ${times >= 2 ? `about ${Math.floor(times)} times over` : "with " + peso(m.gross - m.expenses, 0) + " to spare"}.`;
  } else {
    cover.textContent = `Your products earn ${peso(m.gross, 0)} a month before expenses, which is ${peso(m.expenses - m.gross, 0)} short of covering these. Try raising a markup on the Products page.`;
  }
}

expenseForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const f = expenseForm.elements;
  const name = f.name.value.trim();
  const dup = data.expenses.some((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!validate(expenseForm, [
    [f.name, "Enter the expense name.", !name],
    [f.name, "This expense is already listed. Edit it in the table instead.", dup],
    [f.amount, "Enter an amount greater than ₱0.", badNumber(f.amount) || num(f.amount.value) <= 0],
  ])) return;
  const e = { id: newId("e"), name, category: f.category.value, amount: round2(pos(f.amount.value)) };
  data.expenses.push(e);
  saveData();
  expenseForm.reset();
  f.category.value = "Other";
  $("exp-search").value = "";
  $("exp-filter").value = "";
  refresh();
  f.name.focus();
  toast(`${e.name} added: ${peso(e.amount)} a month.`);
});
// Suggest a category from the name, until the owner picks one.
let categoryTouched = false;
expenseForm.elements.category.addEventListener("change", () => { categoryTouched = true; });
expenseForm.elements.name.addEventListener("input", (e) => {
  if (!categoryTouched) expenseForm.elements.category.value = guessCategory(e.target.value);
});
expenseForm.addEventListener("reset", () => { categoryTouched = false; });

$("exp-search").addEventListener("input", renderExpenseTable);
$("exp-filter").addEventListener("change", renderExpenseTable);
