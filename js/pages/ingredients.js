/* Ingredients and materials: what the owner buys, how it is sold to them,
   and the cost per unit that every product recipe uses. */

let editingMaterialId = null;

// The fields of one ingredient, used on the page and in the quick-add dialog.
function materialFields(m = {}) {
  const name = el("input", { name: "name", maxlength: "50", required: true, placeholder: "e.g. Rice flour", value: m.name || "" });
  const type = el("select", { name: "type" }, ...options(MATERIAL_TYPES, m.type || "Ingredient"));
  const buyQty = el("input", { name: "buyQty", type: "number", min: "0", step: "any", inputmode: "decimal", placeholder: "1", value: m.buyQty ?? "" });
  const unit = el("input", { name: "unit", maxlength: "12", list: "unit-list", placeholder: "kg", value: m.unit || "" });
  const buyPrice = el("input", { name: "buyPrice", type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "0.00", value: m.buyPrice ?? "" });
  const note = el("p", { class: "unit-note", "aria-live": "polite" });
  const update = () => {
    const q = num(buyQty.value);
    const u = unit.value.trim() || "unit";
    note.textContent = q > 0 && buyPrice.value !== ""
      ? `Cost per ${u}: ${peso(pos(buyPrice.value) / q, pos(buyPrice.value) / q < 0.1 ? 4 : 2)}`
      : "Enter the amount and price to see the cost per unit.";
  };
  [buyQty, unit, buyPrice].forEach((i) => i.addEventListener("input", update));
  update();
  const nodes = [
    el("label", { class: "field" }, "Name", name),
    el("label", { class: "field" }, "Type", type),
    el("fieldset", { class: "buy-as" }, el("legend", {}, "How you buy it"),
      el("div", { class: "buy-grid" },
        el("label", { class: "field" }, "Amount", buyQty),
        el("label", { class: "field" }, "Unit", unit),
        el("label", { class: "field" }, "Price (₱)", buyPrice))),
    note,
  ];
  const check = (scope) => {
    const dup = data.materials.some((x) => x.id !== m.id && x.name.toLowerCase() === name.value.trim().toLowerCase());
    return validate(scope, [
      [name, "Enter the name.", !name.value.trim()],
      [name, "This item is already on your list.", dup],
      [buyQty, "Enter an amount greater than 0.", badNumber(buyQty) || num(buyQty.value) <= 0],
      [unit, "Enter a unit, like kg, g, L or pc.", !unit.value.trim()],
      [buyPrice, "Enter ₱0 or more.", badNumber(buyPrice)],
    ]);
  };
  const read = () => ({
    id: m.id || newId("m"), name: name.value.trim(), type: type.value,
    buyQty: num(buyQty.value), unit: unit.value.trim(), buyPrice: round2(pos(buyPrice.value)),
  });
  return { nodes, check, read, focus: () => name.focus() };
}

// Save an added or changed material and say which selling prices moved.
function saveMaterial(m) {
  const users = usersOf(m.id);
  const before = new Map(users.map((p) => [p.id, compute(p).price]));
  const index = data.materials.findIndex((x) => x.id === m.id);
  if (index >= 0) data.materials[index] = m; else data.materials.push(m);
  saveData();
  const moved = users.filter((p) => compute(p).price !== before.get(p.id))
    .map((p) => `${p.name} ${priceText(before.get(p.id))} → ${priceText(compute(p).price)}`);
  if (index < 0) toast(`${m.name} added.`);
  else if (moved.length) toast(`${m.name} updated. New selling price: ${moved.join(", ")}.`, { timeout: 7000 });
  else if (users.length) toast(`${m.name} updated. ${plural(users.length, "product")} recalculated.`);
  else toast(`${m.name} updated.`);
  return m;
}

// Quick add from the product form. Resolves with the new material or null.
function materialDialog() {
  const fields = materialFields();
  return openDialog({
    title: "Add an ingredient or material",
    body: el("div", { class: "stack-form" }, fields.nodes),
    form: { onSubmit: (scope) => (fields.check(scope) ? saveMaterial(fields.read()) : false) },
    actions: [{ label: "Cancel", value: null }, { label: "Add to list", kind: "primary", submit: true }],
  });
}

/* ---------- Page ---------- */
function renderMaterialForm() {
  const editing = data.materials.find((x) => x.id === editingMaterialId) || null;
  if (!editing) editingMaterialId = null;
  $("mat-form-title").textContent = editing ? `Edit ${editing.name}` : "Add an ingredient";
  $("mat-form-card").classList.toggle("is-editing", !!editing);
  const fields = materialFields(editing || { type: "Ingredient" });
  const form = el("form", { class: "stack-form", novalidate: true },
    fields.nodes,
    el("div", { class: "actions" },
      el("button", { type: "submit", class: "btn btn-primary" }, editing ? "Save changes" : "Add to list"),
      editing ? el("button", { type: "button", class: "btn btn-quiet", onclick: () => { editingMaterialId = null; renderMaterialForm(); } }, "Cancel") : null));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!fields.check(form)) return;
    saveMaterial(fields.read());
    editingMaterialId = null;
    render.ingredients();
    renderSidebar();
    if (!editing) $("mat-form-slot").querySelector("input")?.focus();
  });
  $("mat-form-slot").replaceChildren(form);
  return fields;
}

render.ingredients = function () {
  renderMaterialForm();
  renderMaterialTable();
  renderMaterialSpend();
};

function renderMaterialTable() {
  const q = $("mat-search").value.trim().toLowerCase();
  const type = $("mat-type").value;
  const body = $("mat-rows");
  const all = [...data.materials].sort((a, b) => a.name.localeCompare(b.name));
  const shown = all.filter((m) => (!q || m.name.toLowerCase().includes(q))
    && (!type || (type === "unused" ? !usersOf(m.id).length : m.type === type)));
  $("mat-count").textContent = shown.length === all.length ? plural(all.length, "item") : `${count(shown.length)} of ${count(all.length)}`;
  if (!all.length) {
    body.replaceChildren(el("tr", {}, el("td", { colspan: "5", class: "empty" },
      el("p", {}, "No ingredients yet. Add what you buy, or start from the sample."), sampleButton("materials", "Add sample ingredients"))));
    return;
  }
  if (!shown.length) {
    body.replaceChildren(el("tr", {}, el("td", { colspan: "5", class: "empty" }, el("p", {}, "Nothing matches your search."))));
    return;
  }
  body.replaceChildren(...shown.map((m) => {
    const users = usersOf(m.id);
    const uc = unitCost(m);
    return el("tr", { class: m.id === editingMaterialId ? "is-editing" : "" },
      el("td", {}, el("strong", {}, m.name), el("span", { class: "sub" }, m.type)),
      el("td", { "data-label": "Bought as" }, `${qty(m.buyQty)} ${m.unit} for ${peso(m.buyPrice)}`),
      el("td", { class: "num", "data-label": "Cost per unit" }, el("b", {}, peso(uc, uc < 0.1 ? 4 : 2)), el("span", { class: "sub" }, `per ${m.unit}`)),
      el("td", { "data-label": "Used in" }, users.length
        ? el("span", { class: "used-in" }, users.map((p) => p.name).join(", "))
        : el("span", { class: "muted" }, "Not used yet")),
      el("td", { class: "num" }, el("div", { class: "row-actions" },
        el("button", { type: "button", class: "row-btn", "aria-label": `Edit ${m.name}`, onclick: () => {
          editingMaterialId = m.id;
          render.ingredients();
          $("mat-form-card").scrollIntoView({ behavior: "smooth", block: "nearest" });
          $("mat-form-slot").querySelector("input")?.focus({ preventScroll: true });
        } }, "Edit"),
        el("button", { type: "button", class: "row-btn row-btn-danger", "aria-label": `Delete ${m.name}`, onclick: () => deleteMaterial(m) }, "Delete"))));
  }));
}

async function deleteMaterial(m) {
  const users = usersOf(m.id);
  const ok = await confirmDialog({
    title: `Delete ${m.name}?`,
    message: users.length
      ? `It is used in ${users.map((p) => p.name).join(", ")}. Deleting it removes it from ${users.length === 1 ? "that recipe" : "those recipes"}, which lowers their cost per piece and selling price.`
      : "It is not used in any product.",
    confirmLabel: "Delete",
    danger: true,
  });
  if (!ok) return;
  const before = { materials: clone(data.materials), products: clone(data.products) };
  data.materials = data.materials.filter((x) => x.id !== m.id);
  for (const p of data.products) p.items = p.items.filter((it) => it.materialId !== m.id);
  if (editingMaterialId === m.id) editingMaterialId = null;
  saveData();
  refresh();
  toast(`${m.name} deleted${users.length ? ` and removed from ${plural(users.length, "product")}` : ""}.`, {
    type: "info",
    action: { label: "Undo", run: () => {
      data.materials = before.materials;
      data.products = before.products;
      saveData();
      refresh();
      toast(`${m.name} restored.`);
    } },
  });
}

// Monthly spending per item = cost in one batch × batches needed for expected sales.
function renderMaterialSpend() {
  const spend = new Map();
  for (const p of data.products) {
    const batches = pos(p.monthlySales) / Math.max(1, num(p.batchSize));
    for (const it of p.items) spend.set(it.materialId, (spend.get(it.materialId) || 0) + itemCost(it) * batches);
  }
  const rows = [...spend].map(([id, value]) => ({ m: materialById(id), value })).filter((r) => r.m && r.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = rows.reduce((s, r) => s + r.value, 0);
  $("mat-spend-note").textContent = total > 0
    ? `About ${peso(total, 0)} a month on ingredients and materials, based on the pieces you expect to sell.`
    : "Set expected monthly sales on your products to see what you spend.";
  const list = $("mat-spend");
  list.replaceChildren(...rows.slice(0, 6).map((r) => el("li", {},
    el("div", { class: "share-row" }, el("span", {}, r.m.name), el("b", {}, peso(r.value, 0))),
    el("div", { class: "share-bar", "aria-hidden": "true" }, el("span", { style: `width:${(r.value / total) * 100}%;background:var(--mango)` })))));
  if (rows.length > 6) list.append(el("li", { class: "muted small" }, `and ${plural(rows.length - 6, "more item")}, ${peso(rows.slice(6).reduce((s, r) => s + r.value, 0), 0)} in all`));
}

$("mat-search").addEventListener("input", renderMaterialTable);
$("mat-type").addEventListener("change", renderMaterialTable);
