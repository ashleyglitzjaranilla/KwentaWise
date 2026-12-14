/* Break-even: pieces each product must sell in a month to cover the
   monthly expenses on its own.
   Break-even quantity = monthly expenses ÷ profit per piece, rounded up. */

render.breakeven = function () {
  const select = $("be-product");
  const keep = select.value || productState.selectedId;
  select.replaceChildren(...data.products.map((p) => el("option", { value: p.id }, p.name)));
  if (data.products.some((p) => p.id === keep)) select.value = keep;
  const p = data.products.find((x) => x.id === select.value);
  const out = $("be-result");
  const expenses = totalExpenses();
  const days = Math.max(1, Math.round(num(settings().sellingDays)) || 26);

  $("be-all-note").textContent = `Pieces each product must sell on its own to cover ${peso(expenses, 0)} of monthly expenses.`;
  $("be-all").replaceChildren(...data.products.map((x) => {
    const cx = compute(x);
    const need = breakEven(cx.profit, expenses);
    const ok = need !== null && cx.monthlySales >= need;
    const pct = need ? Math.min(100, (cx.monthlySales / need) * 100) : need === 0 ? 100 : 0;
    return el("li", {}, el("button", {
      type: "button", class: "be-item" + (p && x.id === p.id ? " is-on" : ""), "aria-pressed": String(!!p && x.id === p.id),
      onclick: () => { select.value = x.id; render.breakeven(); },
    },
      el("span", { class: "be-item-top" }, el("b", {}, x.name), el("span", { class: ok ? "ok" : "short" }, need === null ? "No profit" : ok ? "Covered" : "Short")),
      el("span", { class: "be-item-sub" }, need === null ? "Raise the markup first" : `Needs ${count(need)}, plans ${count(cx.monthlySales)}`),
      el("span", { class: "share-bar" + (ok ? "" : " short"), "aria-hidden": "true" }, el("span", { style: `width:${pct}%` }))));
  }));
  if (!data.products.length) $("be-all").replaceChildren(el("li", { class: "muted" }, "No products yet."));

  if (!p) {
    out.replaceChildren(el("p", { class: "muted" }, "Add a product first."), el("a", { class: "btn btn-quiet btn-small", href: "#products" }, "Go to Products"));
    return;
  }
  const c = compute(p);
  const units = breakEven(c.profit, expenses);
  if (units === null) {
    out.replaceChildren(el("p", { class: "form-error" },
      `${p.name} earns nothing per piece at ${priceText(c.price)}. Raise the markup on the Products page.`),
      el("a", { class: "btn btn-quiet btn-small", href: "#products", onclick: () => { productState.selectedId = p.id; } }, `Edit ${p.name}`));
    return;
  }
  const perDay = Math.ceil(units / days);
  const pct = units > 0 ? Math.min(100, (c.monthlySales / units) * 100) : 100;
  const enough = c.monthlySales >= units;
  const missing = units - c.monthlySales;
  out.replaceChildren(
    el("div", {},
      el("p", { class: "muted" }, `Pieces of ${p.name} to sell each month`),
      el("p", { class: "be-big" }, count(units)),
      el("p", { class: "muted" }, `About ${count(perDay)} a day over ${days} selling days`)),
    el("div", {},
      el("p", { class: "be-status" }, enough
        ? `You expect to sell ${count(c.monthlySales)}, which covers your expenses with ${plural(c.monthlySales - units, "piece")} to spare.`
        : `You expect to sell ${count(c.monthlySales)}. Sell ${count(missing)} more, about ${count(Math.ceil(missing / days))} extra a day, to cover your expenses.`),
      el("div", { class: "meter" + (enough ? "" : " short"), role: "img", "aria-label": `${Math.round(pct)}% of break-even` },
        el("span", { style: `width:${pct}%` }))),
    el("ol", { class: "steps" },
      el("li", {}, `Monthly expenses: ${peso(expenses)}`),
      el("li", {}, `Profit per piece: ${priceText(c.price)} selling price − ${peso(c.costPerPiece)} cost = ${peso(c.profit)}`),
      el("li", {}, `${peso(expenses)} ÷ ${peso(c.profit)} = ${count(units)} pieces (rounded up)`),
      el("li", {}, `Profit after break-even: ${plural(Math.max(0, c.monthlySales - units), "piece")} × ${peso(c.profit)} = ${peso(Math.max(0, c.monthlySales - units) * c.profit, 0)}`)),
  );
};

$("be-product").addEventListener("change", render.breakeven);
