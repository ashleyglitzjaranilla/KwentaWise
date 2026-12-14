/* Dashboard: where the month is heading, the key figures, one suggested
   change, and the price board of every product. */

const render = {};   // each page adds its render function here

render.dashboard = function () {
  const m = monthSummary();
  const { rows, revenue, productCost, expenses, net, pieces } = m;

  // Hero: one sentence that tells the owner where the month is heading.
  const hero = document.querySelector(".hero");
  hero.classList.toggle("is-loss", net < 0);
  const month = new Date().toLocaleDateString("en-PH", { month: "long", year: "numeric" });
  const business = settings().businessName;
  $("hero-date").textContent = `${business ? business + " · " : ""}${month} estimate`;
  const line = $("hero-line");
  const amount = el("span", { class: "amount" }, peso(Math.abs(net), 0));
  if (!rows.length) line.replaceChildren("Add your first product to see what your business can earn.");
  else if (net >= 0) line.replaceChildren("You're on track to keep ", amount, " this month.");
  else line.replaceChildren("You're short ", amount, " this month. A few price changes can fix that.");
  $("hero-sub").textContent = rows.length
    ? `From ${peso(revenue, 0)} in expected sales of ${count(pieces)} pieces, after ${peso(productCost, 0)} in product costs and ${peso(expenses, 0)} in monthly expenses.`
    : "KwentaWise adds up your costs, suggests a selling price and shows your profit for the month.";

  // Money-flow bar: where every peso of sales goes.
  const flow = $("flow");
  const base = Math.max(revenue, productCost + expenses, 1);
  const seg = (cls, value) => el("span", { class: cls, style: `width:${(Math.max(0, value) / base) * 100}%` });
  const share = (value) => (revenue > 0 ? Math.round((Math.max(0, value) / revenue) * 100) : 0);
  const keyItem = (color, label, value, showShare = true) =>
    el("li", {}, el("i", { style: `background:${color}` }), label, el("b", {}, peso(value, 0)),
      showShare && revenue > 0 ? el("span", { class: "share" }, `${share(value)} centavos of every peso`) : "");
  if (net >= 0) flow.replaceChildren(seg("f-cost", productCost), seg("f-over", expenses), seg("f-keep", net));
  else flow.replaceChildren(seg("f-cost", Math.min(productCost, revenue)), seg("f-over", Math.max(0, revenue - productCost)), seg("f-loss", -net));
  flow.setAttribute("aria-label", `Of ${peso(revenue, 0)} in sales: ${peso(productCost, 0)} product costs, ${peso(expenses, 0)} monthly expenses, ${net >= 0 ? peso(net, 0) + " you keep" : peso(-net, 0) + " short"}.`);
  $("flow-legend").replaceChildren(
    keyItem("var(--cost)", "Product costs", productCost),
    keyItem("var(--overhead)", "Monthly expenses", expenses),
    net >= 0 ? keyItem("var(--keep)", "You keep", net) : keyItem("var(--loss)", "Short by", -net, false),
  );

  renderStats(m);
  renderNudge(rows);
  renderBoard(rows);
};

function renderStats({ rows, revenue, expenses, gross, net, pieces }) {
  const stat = (cls, label, value, sub, href) => el("li", { class: "stat " + cls },
    el("a", { href },
      el("span", { class: "stat-label" }, label),
      el("span", { class: "stat-value" }, value),
      el("span", { class: "stat-sub" }, sub)));
  $("dash-stats").replaceChildren(
    stat("stat-sales", "Expected monthly sales", peso(revenue), `${count(pieces)} pieces at your selling prices`, "#products"),
    stat("stat-gross", "Monthly product profit", peso(gross), "Profit per piece × pieces sold", "#products"),
    stat("stat-exp", "Monthly expenses", peso(expenses), plural(data.expenses.length, "expense"), "#expenses"),
    stat(net >= 0 ? "stat-net" : "stat-net is-loss", "Net monthly profit", peso(net), net >= 0 ? "What you keep after expenses" : "Short after expenses", "#breakeven"),
    stat("stat-count", "Products listed", count(rows.length), plural(data.materials.length, "ingredient or material", "ingredients and materials"), "#ingredients"),
  );
}

// Next step: the single change that adds the most to this month.
function renderNudge(rows) {
  const nudge = $("nudge");
  if (!rows.length) {
    nudge.replaceChildren(el("h2", {}, "Start with one product"),
      el("p", {}, "Pick something you already sell. Enter what one batch costs and how many pieces it makes."),
      el("a", { class: "btn btn-mango", href: "#products" }, "Add a product"));
    return;
  }
  const losing = rows.find((r) => r.c.profit <= 0);
  if (losing) {
    nudge.replaceChildren(el("h2", {}, "A product is losing money"),
      el("p", {}, el("strong", {}, losing.p.name), ` sells at ${peso(losing.c.price)} but costs ${peso(losing.c.costPerPiece)} to make.`),
      el("a", { class: "btn btn-mango", href: "#products", onclick: () => { productState.selectedId = losing.p.id; } }, `Fix ${losing.p.name}`));
    return;
  }
  const ideas = rows.filter((r) => r.c.monthlySales > 0).map((r) => {
    const newMarkup = pos(r.p.markup) + 10;
    const next = compute({ ...r.p, markup: newMarkup });
    return { ...r, newMarkup, newPrice: next.price, extra: next.monthlyProfit - r.c.monthlyProfit };
  }).sort((x, y) => x.c.margin - y.c.margin);
  const pick = ideas[0];
  if (pick && pick.extra > 0) {
    nudge.replaceChildren(
      el("h2", {}, "One change worth trying"),
      el("p", {}, el("strong", {}, pick.p.name), ` keeps the smallest share of its price: ${peso(pick.c.profit)} out of ${peso(pick.c.price, settings().roundUp ? 0 : 2)}.`),
      el("p", {}, `Raising its markup from ${pos(pick.p.markup)}% to ${pick.newMarkup}% sets the price at ${peso(pick.newPrice, settings().roundUp ? 0 : 2)} and adds about `,
        el("strong", {}, peso(pick.extra, 0)), " a month."),
      el("a", { class: "btn btn-mango", href: "#products", onclick: () => { productState.selectedId = pick.p.id; } }, `Adjust ${pick.p.name}`));
  } else {
    nudge.replaceChildren(el("h2", {}, "Set your monthly sales"),
      el("p", {}, "Enter how many pieces you expect to sell each month so KwentaWise can estimate your profit."),
      el("a", { class: "btn btn-mango", href: "#products" }, "Open products"));
  }
}

const priceText = (price) => peso(price, settings().roundUp ? 0 : 2);

function renderBoard(rows) {
  const body = $("dash-board");
  if (!rows.length) {
    body.replaceChildren(el("tr", {}, el("td", { colspan: "6", class: "empty" },
      el("p", {}, "No products yet. Add one on the Products page, or start from the sample."), sampleButton("products", "Add sample products"))));
    return;
  }
  const q = $("board-search").value.trim().toLowerCase();
  const sort = $("board-sort").value;
  const sorters = {
    profit: (a, b) => b.c.monthlyProfit - a.c.monthlyProfit,
    margin: (a, b) => a.c.margin - b.c.margin,
    price: (a, b) => b.c.price - a.c.price,
    name: (a, b) => a.p.name.localeCompare(b.p.name),
  };
  const shown = rows
    .filter((r) => !q || r.p.name.toLowerCase().includes(q) || (r.p.category || "").toLowerCase().includes(q))
    .sort(sorters[sort] || sorters.profit);
  if (!shown.length) {
    body.replaceChildren(el("tr", {}, el("td", { colspan: "6", class: "empty" }, el("p", {}, `No product matches “${q}”.`))));
    return;
  }
  body.replaceChildren(...shown.map(({ p, c }) =>
    el("tr", {},
      el("td", {}, el("strong", {}, p.name), el("span", { class: "sub" }, p.category || "No category")),
      el("td", { class: "num", "data-label": "Cost" }, peso(c.costPerPiece)),
      el("td", { class: "num price" }, priceText(c.price)),
      el("td", { class: "num", "data-label": "Profit each" }, peso(c.profit), el("span", { class: "sub" }, `${c.margin.toFixed(0)}% of price`)),
      el("td", { class: "num col-sold" }, count(c.monthlySales)),
      el("td", { class: "num col-month " + (c.monthlyProfit < 0 ? "loss" : "keep"), "data-label": `${count(c.monthlySales)} a month` }, peso(c.monthlyProfit, 0)),
    )));
}

$("board-search").addEventListener("input", () => renderBoard(monthSummary().rows));
$("board-sort").addEventListener("change", () => renderBoard(monthSummary().rows));
