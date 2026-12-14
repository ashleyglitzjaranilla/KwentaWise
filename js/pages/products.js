/* Products: the batch cost form, ingredient rows and the live price result. */

const productState = {
  selectedId: null,
  draft: null,     // a new product that has not been saved yet
  dirty: false,    // the form has changes that are not saved
};

const productForm = $("product-form");
const itemRows = $("item-rows");

/* ---------- Leaving with unsaved changes ---------- */
async function confirmDiscardProduct() {
  if (!productState.dirty) return true;
  const ok = await confirmDialog({
    title: "Leave without saving?",
    message: "You have changes to this product that are not saved yet. They will be lost.",
    confirmLabel: "Leave without saving",
    cancelLabel: "Keep editing",
    danger: true,
  });
  if (ok) { productState.dirty = false; productState.draft = null; }
  return ok;
}

/* ---------- List ---------- */
render.products = function () {
  const st = productState;
  const all = st.draft ? [...data.products, st.draft] : data.products;
  if (!all.some((p) => p.id === st.selectedId)) st.selectedId = data.products[0]?.id ?? null;

  // Category filter and the suggestions for the category field.
  const cats = [...new Set(data.products.map((p) => p.category).filter(Boolean))].sort();
  const catSelect = $("product-category");
  const keep = catSelect.value;
  catSelect.replaceChildren(el("option", { value: "" }, "All categories"), ...options(cats, keep));
  if (!cats.includes(keep)) catSelect.value = "";
  $("category-list").replaceChildren(...cats.map((c) => el("option", { value: c })));

  renderProductList();
  fillForm(all.find((p) => p.id === st.selectedId));
};

function renderProductList() {
  const st = productState;
  const all = st.draft ? [...data.products, st.draft] : data.products;
  const q = $("product-search").value.trim().toLowerCase();
  const cat = $("product-category").value;
  const list = $("product-list");
  if (!all.length) {
    list.replaceChildren(el("li", { class: "empty-li" }, el("p", { class: "muted" }, "No products yet. Add one, or start from the sample."), sampleButton("products", "Add sample products")));
    return;
  }
  const shown = all.filter((p) => p === st.draft
    || ((!q || p.name.toLowerCase().includes(q)) && (!cat || p.category === cat)));
  if (!shown.length) {
    list.replaceChildren(el("li", { class: "empty-li" }, el("p", { class: "muted" }, "No product matches your search.")));
    return;
  }
  list.replaceChildren(...shown.map((p) => {
    const c = compute(p);
    return el("li", {}, el("button", {
      type: "button",
      "aria-current": String(p.id === st.selectedId),
      onclick: async () => {
        if (p.id === st.selectedId || !(await confirmDiscardProduct())) return;
        if (st.draft && p.id !== st.draft.id) st.draft = null;
        st.selectedId = p.id;
        render.products();
      },
    },
      el("span", { class: "name" }, p.name || "New product (not saved)", el("small", {}, p.category || "No category")),
      el("span", { class: "price" + (c.profit <= 0 ? " is-loss" : "") }, priceText(c.price))));
  }));
}
$("product-search").addEventListener("input", renderProductList);
$("product-category").addEventListener("change", renderProductList);

/* ---------- Ingredient rows ---------- */
function materialOptions(selected) {
  const groups = MATERIAL_TYPES.map((type) => {
    const list = data.materials.filter((m) => m.type === type).sort((a, b) => a.name.localeCompare(b.name));
    return list.length ? el("optgroup", { label: type + "s" },
      ...list.map((m) => el("option", { value: m.id, selected: m.id === selected }, `${m.name} (${peso(unitCost(m))} per ${m.unit})`))) : null;
  });
  return [
    el("option", { value: "", selected: !selected }, "Choose an ingredient…"),
    ...groups,
    el("option", { value: "__new" }, "+ Add a new ingredient or material…"),
  ];
}

function itemRow(item = { materialId: "", qty: "" }) {
  const select = el("select", { "aria-label": "Ingredient or material" }, ...materialOptions(item.materialId));
  const amount = el("input", { "aria-label": "Amount used", type: "number", min: "0", step: "any", inputmode: "decimal", placeholder: "0", value: item.qty === "" ? "" : String(item.qty) });
  const unit = el("span", { class: "unit" });
  const cost = el("span", { class: "item-cost" });
  const row = el("div", { class: "item-row" },
    el("div", { class: "field item-pick" }, select),
    el("div", { class: "field item-amount" }, el("div", { class: "with-unit" }, amount, unit)),
    cost,
    el("button", { type: "button", class: "icon-btn", "aria-label": "Remove ingredient", onclick: () => { row.remove(); markDirty(); preview(); } }, "×"));
  row.update = () => {
    const m = materialById(select.value);
    unit.textContent = m ? m.unit : "";
    cost.textContent = m && amount.value !== "" ? peso(itemCost({ materialId: m.id, qty: amount.value })) : "—";
  };
  select.addEventListener("change", async () => {
    if (select.value === "__new") {
      select.value = item.materialId || "";
      const m = await materialDialog();
      if (!m) return;
      refreshItemSelects();
      select.value = m.id;
      if (amount.value === "") amount.value = "1";
      amount.focus();
      amount.select();
    }
    item.materialId = select.value;
    row.update();
    markDirty();
    preview();
  });
  row.update();
  return row;
}
// Rebuild every row's list after a material is added, keeping each choice.
function refreshItemSelects() {
  for (const row of itemRows.children) {
    const select = row.querySelector("select");
    const value = select.value;
    select.replaceChildren(...materialOptions(value));
    select.value = value;
  }
}

/* ---------- Form ---------- */
const PRODUCT_FIELDS = ["name", "category", "batchSize", "packaging", "labor", "markup", "monthlySales"];

function fillForm(p) {
  productForm.hidden = !p;
  if (!p) { renderPlacard(null); return; }
  const isDraft = productState.draft && p.id === productState.draft.id;
  $("editor-title").textContent = isDraft ? "New product" : `Edit ${p.name}`;
  for (const key of PRODUCT_FIELDS) productForm.elements[key].value = p[key] ?? "";
  itemRows.replaceChildren(...(p.items.length ? p.items : [{ materialId: "", qty: "" }]).map((it) => itemRow({ ...it })));
  clearErrors(productForm);
  $("form-error").hidden = true;
  $("saved-note").textContent = "";
  $("delete-product").textContent = isDraft ? "Discard" : "Delete";
  productState.dirty = Boolean(isDraft);
  preview();
}

function readForm() {
  const f = productForm.elements;
  return {
    id: productState.selectedId,
    name: f.name.value.trim(),
    category: f.category.value.trim(),
    batchSize: Math.round(pos(f.batchSize.value)),
    packaging: pos(f.packaging.value),
    labor: pos(f.labor.value),
    markup: pos(f.markup.value),
    monthlySales: Math.round(pos(f.monthlySales.value)),
    items: [...itemRows.children]
      .map((r) => ({ materialId: r.querySelector("select").value, qty: pos(r.querySelector("input").value) }))
      .filter((it) => it.materialId && it.materialId !== "__new"),
  };
}

const preview = () => renderPlacard(readForm());
function markDirty() { productState.dirty = true; $("saved-note").textContent = "Not saved yet"; }

function renderPlacard(p) {
  const dl = $("breakdown");
  if (!p) {
    $("placard-name").textContent = "—";
    $("placard-price").textContent = "₱0";
    $("placard-month").replaceChildren();
    dl.replaceChildren();
    return;
  }
  const c = compute(p);
  $("items-total").textContent = peso(c.ingredients);
  for (const row of itemRows.children) row.update?.();
  $("placard-name").textContent = p.name || "New product";
  const pm = $("placard-month");
  pm.classList.toggle("is-loss", c.monthlyProfit < 0);
  pm.replaceChildren("Profit per month", el("b", {}, peso(c.monthlyProfit, 0)));
  $("placard-price").textContent = priceText(c.price);
  const row = (term, value, cls = "") => el("div", { class: cls }, el("dt", {}, term), el("dd", {}, value));
  dl.replaceChildren(
    row("Ingredients and materials", peso(c.ingredients)),
    row("Labor", peso(c.labor)),
    row(`Packaging (${peso(c.packagingPerPiece)} × ${count(c.pieces)})`, peso(c.packaging)),
    row("Total batch cost", peso(c.batchCost), "total"),
    row(`Cost per piece (÷ ${plural(c.pieces, "piece")})`, peso(c.costPerPiece), "total"),
    row(`Markup ${qty(c.markupPct)}%${settings().roundUp ? ", rounded up" : ""}`, "+" + peso(c.markupAmount)),
    row("Selling price", priceText(c.price), "total"),
    row("Profit per piece", peso(c.profit), c.profit > 0 ? "gain" : "loss"),
    row(`Profit per month (${count(c.monthlySales)} sold)`, peso(c.monthlyProfit, 0), c.monthlyProfit >= 0 ? "gain" : "loss"),
  );
}

productForm.addEventListener("input", (e) => {
  if (e.target.closest(".item-row")) e.target.closest(".item-row").update();
  markDirty();
  preview();
});

$("add-item").addEventListener("click", () => {
  const row = itemRow();
  itemRows.append(row);
  row.querySelector("select").focus();
});

productForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = productForm.elements;
  const p = readForm();
  const st = productState;
  const duplicate = data.products.some((x) => x.id !== p.id && x.name.toLowerCase() === p.name.toLowerCase());

  // Each ingredient row: a chosen item needs an amount, an amount needs an item.
  const rowChecks = [...itemRows.children].flatMap((r) => {
    const select = r.querySelector("select");
    const input = r.querySelector("input");
    const chosen = select.value && select.value !== "__new";
    return [
      [select, "Choose an ingredient.", !chosen && input.value.trim() !== ""],
      [input, "Enter the amount used.", chosen && (badNumber(input) || num(input.value) <= 0)],
    ];
  });
  const ok = validate(productForm, [
    [f.name, "Enter the product name.", !p.name],
    [f.name, "You already have a product with this name.", duplicate],
    [f.batchSize, "Enter a whole number of 1 or more.", badNumber(f.batchSize, { min: 1, integer: true })],
    [f.packaging, "Enter ₱0 or more.", badNumber(f.packaging, { required: false })],
    ...rowChecks,
    [f.labor, "Enter ₱0 or more.", badNumber(f.labor, { required: false })],
    [f.markup, "Enter a markup from 0% to 500%.", badNumber(f.markup, { max: 500 })],
    [f.monthlySales, "Enter a whole number of pieces, 0 or more.", badNumber(f.monthlySales, { integer: true, required: false })],
  ]);
  const error = $("form-error");
  if (ok && !p.items.length) {
    error.textContent = "Add at least one ingredient or material with the amount used.";
    error.hidden = false;
    itemRows.querySelector("select")?.focus();
    return;
  }
  if (!ok) {
    error.textContent = "Check the highlighted fields.";
    error.hidden = false;
    return;
  }
  error.hidden = true;
  const isNew = st.draft && p.id === st.draft.id;
  if (isNew) { data.products.push(p); st.draft = null; }
  else data.products = data.products.map((x) => (x.id === p.id ? p : x));
  st.dirty = false;
  const saved = saveData();
  render.products();
  renderSidebar();
  $("saved-note").textContent = saved ? "Saved." : "Not saved";
  if (saved) toast(`${p.name} ${isNew ? "added" : "saved"}. Selling price ${priceText(compute(p).price)}.`);
  else toast("This browser did not save your changes. They will be lost when the page closes.", { type: "error" });
});

$("add-product").addEventListener("click", async () => {
  const st = productState;
  if (st.draft) { st.selectedId = st.draft.id; render.products(); productForm.elements.name.focus(); return; }
  if (!(await confirmDiscardProduct())) return;
  st.draft = {
    id: newId("p"), name: "", category: "", batchSize: 10, packaging: 0, labor: 0,
    markup: settings().defaultMarkup, monthlySales: 0, items: [],
  };
  st.selectedId = st.draft.id;
  $("product-search").value = "";
  render.products();
  productForm.elements.name.focus();
});

$("delete-product").addEventListener("click", async () => {
  const st = productState;
  if (st.draft && st.draft.id === st.selectedId) {
    st.draft = null; st.dirty = false;
    st.selectedId = data.products[0]?.id ?? null;
    render.products();
    return;
  }
  const index = data.products.findIndex((x) => x.id === st.selectedId);
  const p = data.products[index];
  if (!p) return;
  const ok = await confirmDialog({
    title: `Delete ${p.name}?`,
    message: "Its costs, price and monthly sales will be removed from the dashboard and break-even.",
    confirmLabel: "Delete product",
    danger: true,
  });
  if (!ok) return;
  st.dirty = false;
  data.products.splice(index, 1);
  st.selectedId = data.products[0]?.id ?? null;
  saveData();
  render.products();
  renderSidebar();
  toast(`${p.name} deleted.`, {
    type: "info",
    action: { label: "Undo", run: () => {
      data.products.splice(Math.min(index, data.products.length), 0, p);
      st.selectedId = p.id;
      saveData();
      refresh();
      toast(`${p.name} restored.`);
    } },
  });
});

$("cancel-edit").addEventListener("click", () => {
  const st = productState;
  if (st.draft && st.draft.id === st.selectedId) { fillForm(st.draft); return; }
  st.dirty = false;
  fillForm(data.products.find((x) => x.id === st.selectedId));
  $("saved-note").textContent = "Changes undone.";
});
