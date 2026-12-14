/* KwentaWise app shell: loads the account's data, switches pages and keeps
   the sidebar summary current. Loaded last, after core.js, ui.js and the pages. */

const PAGES = ["dashboard", "products", "ingredients", "expenses", "breakeven", "settings"];
let currentPage = null;

/* ---------- Start: whose data to open ---------- */
function boot() {
  const session = getSession();
  if (!session) { location.replace("login.html"); return false; }
  if (session.sample) {
    loadData("sample", sampleData());
    return true;
  }
  const account = accounts().find((a) => a.id === session.accountId);
  if (!account) { endSession(); location.replace("login.html"); return false; }
  loadData(account.id, emptyData({ businessName: account.businessName, ownerName: account.ownerName }));
  return true;
}

/* ---------- Sample data for an empty list ---------- */
function restoreSample(kind) {
  const sample = clone(SAMPLE);
  // Sample products need the sample ingredients they are made from.
  if (kind === "products" || kind === "materials") {
    for (const m of sample.materials) if (!data.materials.some((x) => x.id === m.id)) data.materials.push(m);
  }
  if (kind === "products") {
    data.products = sample.products;
    productState.draft = null; productState.dirty = false; productState.selectedId = data.products[0].id;
  }
  if (kind === "expenses") data.expenses = sample.expenses;
  saveData();
  refresh();
  toast({ products: "Sample products added.", materials: "Sample ingredients added.", expenses: "Sample expenses added." }[kind]);
}
const sampleButton = (kind, label) => el("button", { type: "button", class: "btn btn-quiet btn-sm", onclick: () => restoreSample(kind) }, label);

/* ---------- Sidebar: this month ---------- */
function renderSidebar() {
  const m = monthSummary();
  const box = $("side-month");
  box.classList.toggle("is-loss", m.net < 0);
  const base = Math.max(m.revenue, m.productCost + m.expenses, 1);
  const bar = (color, value) => el("span", { style: `width:${(Math.max(0, value) / base) * 100}%;background:${color}` });
  const month = new Date().toLocaleDateString("en-PH", { month: "long", year: "numeric" });
  const n = m.rows.length;
  const note = !n ? "Add a product to see your month."
    : m.covering === n ? `${n === 1 ? "Your product sells" : `All ${n} products sell`} enough to cover your monthly expenses.`
    : `${m.covering} of ${n} products sell enough on their own to cover your monthly expenses.`;
  box.replaceChildren(
    el("p", { class: "label" }, m.net >= 0 ? `${month}, you keep` : `${month}, you're short`),
    el("p", { class: "amount" }, peso(Math.abs(m.net), 0)),
    el("div", { class: "minibar", role: "img", "aria-label": `Of each peso of sales: product costs, expenses, and ${m.net >= 0 ? "what you keep" : "the shortfall"}` },
      bar("#b8c0d0", Math.min(m.productCost, m.revenue)), bar("#6c7aa0", m.net >= 0 ? m.expenses : Math.max(0, m.revenue - m.productCost)),
      m.net >= 0 ? bar("#0e9f6e", m.net) : bar("#c8372d", -m.net)),
    el("ul", { class: "keys", "aria-hidden": "true" },
      el("li", {}, el("i", { style: "background:#b8c0d0" }), "Costs"),
      el("li", {}, el("i", { style: "background:#6c7aa0" }), "Expenses"),
      el("li", {}, el("i", { style: `background:${m.net >= 0 ? "#0e9f6e" : "#c8372d"}` }), m.net >= 0 ? "You keep" : "Short")),
    el("p", { class: "note" }, note),
  );
  const s = getSession() || {};
  const name = settings().businessName || settings().ownerName || "";
  $("who-label").textContent = s.sample ? "Using sample data" : name || "Logged in";
  $("who-line").textContent = s.sample ? name || "On this device" : s.email || "";
  $("who-avatar").textContent = ((s.sample ? name : name || s.email) || "K")[0].toUpperCase();
}

/* ---------- Navigation ---------- */
const pageFromHash = () => (PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : "dashboard");

function show() {
  const page = pageFromHash();
  for (const id of PAGES) $(id).hidden = id !== page;
  document.querySelectorAll(".menu a").forEach((a) => {
    if (a.dataset.page === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const changed = page !== currentPage;
  currentPage = page;
  render[page]();
  renderSidebar();
  if (changed) {
    $("app").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
// Re-draw the page in view after data changes.
function refresh() { show(); }

window.addEventListener("hashchange", async () => {
  const target = pageFromHash();
  if (currentPage === "products" && target !== "products" && productState.dirty) {
    history.replaceState(null, "", "#products");
    if (!(await confirmDiscardProduct())) return;
    history.replaceState(null, "", "#" + target);
  }
  if (target !== "products") productState.draft = null;
  show();
});
window.addEventListener("beforeunload", (e) => { if (productState.dirty) { e.preventDefault(); e.returnValue = ""; } });

// Another tab changed the data: load it so this tab does not overwrite it.
window.addEventListener("storage", (e) => {
  if (e.key !== dataKey || !e.newValue) return;
  const fresh = normalize(readJSON(dataKey));
  if (!fresh) return;
  data = fresh;
  if (!productState.dirty) refresh();
  toast("Updated with changes made in another tab.", { type: "info" });
});

async function logOut() {
  if (!(await confirmDiscardProduct())) return;
  endSession();
  location.href = "login.html";
}
$("logout").addEventListener("click", logOut);
$("logout-2").addEventListener("click", logOut);

if (boot()) show();
