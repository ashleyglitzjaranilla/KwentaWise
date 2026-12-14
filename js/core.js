/* KwentaWise core: formatting, formulas, sample data, accounts and storage.
   Plain JavaScript loaded as a classic script, so it also works when the
   pages are opened straight from disk (file://). Everything is saved in this
   browser with localStorage; nothing is sent to a server. */

/* ---------- Storage keys ---------- */
const KEYS = {
  accounts: "kwentawise-accounts",
  session: "kwentawise-session",
  data: (accountId) => "kwentawise-data:" + accountId,
  legacyData: "bizstarter-data-v1",          // data saved by the first prototype
  legacyImported: "kwentawise-legacy-imported",
};
const DATA_VERSION = 2;

/* ---------- Numbers and money ---------- */
const num = (v) => (v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : 0);
const pos = (v) => Math.max(0, num(v));
// Round away floating-point noise (0.4 * 100 = 40.00000000000001) before rounding up.
const clean = (v) => Math.round(v * 1e6) / 1e6;
const round2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

// Philippine peso, e.g. ₱1,234.50. Negative amounts use a true minus sign.
function peso(v, digits = 2) {
  const n = num(v);
  const text = "₱" + Math.abs(n).toLocaleString("en-PH", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return n < 0 && Math.abs(n) >= 0.5 * 10 ** -digits ? "−" + text : text;
}
const count = (v) => Math.round(num(v)).toLocaleString("en-PH");
// Quantities such as 0.5 kg or 150 g: up to 3 decimals, no trailing zeros.
const qty = (v) => num(v).toLocaleString("en-PH", { maximumFractionDigits: 3 });
const plural = (n, one, many = one + "s") => `${count(n)} ${Math.round(n) === 1 ? one : many}`;
const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = (v) => JSON.parse(JSON.stringify(v));

/* ---------- Lists used by the forms ---------- */
const MATERIAL_TYPES = ["Ingredient", "Material"];
const UNITS = ["kg", "g", "L", "mL", "pc", "pack", "can", "bottle", "bag", "sack", "tray", "dozen"];
const EXPENSE_CATEGORIES = ["Rent", "Utilities", "Communication", "Permits and fees", "Salaries", "Transport", "Supplies", "Other"];
const DEFAULT_SETTINGS = { businessName: "", ownerName: "", defaultMarkup: 30, roundUp: true, sellingDays: 26 };

/* ---------- Sample business ----------
   Three products from a merienda stall. The figures match the project
   proposal: ₱36,750 expected sales, ₱2,850 monthly expenses, ₱9,480 profit,
   and banana cue at ₱12.00 cost, ₱18 price, break-even 475 pieces. */
const SAMPLE = {
  version: DATA_VERSION,
  settings: { ...DEFAULT_SETTINGS, businessName: "Sample merienda stall" },
  materials: [
    { id: "m1", name: "Saba banana", type: "Ingredient", buyQty: 20, unit: "pc", buyPrice: 80 },
    { id: "m2", name: "Brown sugar", type: "Ingredient", buyQty: 1, unit: "kg", buyPrice: 90 },
    { id: "m3", name: "Cooking oil", type: "Ingredient", buyQty: 1, unit: "L", buyPrice: 100 },
    { id: "m4", name: "Barbecue sticks", type: "Material", buyQty: 100, unit: "pc", buyPrice: 50 },
    { id: "m5", name: "LPG (11 kg tank)", type: "Material", buyQty: 11, unit: "kg", buyPrice: 1100 },
    { id: "m6", name: "Rice flour", type: "Ingredient", buyQty: 1, unit: "kg", buyPrice: 70 },
    { id: "m7", name: "White sugar", type: "Ingredient", buyQty: 1, unit: "kg", buyPrice: 90 },
    { id: "m8", name: "Evaporated milk (370 mL)", type: "Ingredient", buyQty: 1, unit: "can", buyPrice: 40 },
    { id: "m9", name: "Cheese", type: "Ingredient", buyQty: 200, unit: "g", buyPrice: 80 },
    { id: "m10", name: "Baking powder", type: "Ingredient", buyQty: 100, unit: "g", buyPrice: 30 },
    { id: "m11", name: "Ground coffee", type: "Ingredient", buyQty: 500, unit: "g", buyPrice: 400 },
    { id: "m12", name: "Fresh milk", type: "Ingredient", buyQty: 1, unit: "L", buyPrice: 75 },
    { id: "m13", name: "Sugar syrup", type: "Ingredient", buyQty: 1000, unit: "mL", buyPrice: 100 },
    { id: "m14", name: "Ice", type: "Ingredient", buyQty: 1, unit: "bag", buyPrice: 30 },
  ],
  products: [
    {
      id: "p1", name: "Banana cue", category: "Snacks", batchSize: 20, packaging: 0,
      labor: 50, markup: 50, monthlySales: 600,
      items: [
        { materialId: "m1", qty: 20 }, { materialId: "m2", qty: 0.5 }, { materialId: "m3", qty: 0.4 },
        { materialId: "m4", qty: 20 }, { materialId: "m5", qty: 0.15 },
      ],
    },
    {
      id: "p2", name: "Puto with cheese", category: "Kakanin", batchSize: 50, packaging: 0.5,
      labor: 80, markup: 40, monthlySales: 1200,
      items: [
        { materialId: "m6", qty: 1 }, { materialId: "m7", qty: 0.5 }, { materialId: "m8", qty: 1 },
        { materialId: "m9", qty: 150 }, { materialId: "m10", qty: 50 }, { materialId: "m5", qty: 0.2 },
      ],
    },
    {
      id: "p3", name: "Iced coffee (16 oz)", category: "Drinks", batchSize: 30, packaging: 5,
      labor: 60, markup: 60, monthlySales: 450,
      items: [
        { materialId: "m11", qty: 150 }, { materialId: "m12", qty: 2 },
        { materialId: "m13", qty: 400 }, { materialId: "m14", qty: 2 },
      ],
    },
  ],
  expenses: [
    { id: "e1", name: "Stall rent", category: "Rent", amount: 1500 },
    { id: "e2", name: "Electricity", category: "Utilities", amount: 800 },
    { id: "e3", name: "Mobile data", category: "Communication", amount: 300 },
    { id: "e4", name: "Business permit (monthly share)", category: "Permits and fees", amount: 250 },
  ],
};

/* ---------- The data of the account in use ---------- */
let data = null;      // { version, settings, materials, products, expenses }
let dataKey = null;   // localStorage key it is saved under

function readJSON(key, store = localStorage) {
  try { return JSON.parse(store.getItem(key) || "null"); } catch (e) { return null; }
}
function writeJSON(key, value, store = localStorage) {
  try { store.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}

function emptyData(settings = {}) {
  return { version: DATA_VERSION, settings: { ...DEFAULT_SETTINGS, ...settings }, materials: [], products: [], expenses: [] };
}
function sampleData(keepSettings) {
  const d = clone(SAMPLE);
  if (keepSettings) d.settings = { ...d.settings, ...keepSettings };
  return d;
}

// Guess a category for expenses saved before categories existed.
function guessCategory(name) {
  const n = String(name || "").toLowerCase();
  if (/rent|stall|space/.test(n)) return "Rent";
  if (/electric|water|gas|power/.test(n)) return "Utilities";
  if (/data|internet|load|wifi|phone/.test(n)) return "Communication";
  if (/permit|tax|fee|license|barangay/.test(n)) return "Permits and fees";
  if (/salary|wage|helper|staff/.test(n)) return "Salaries";
  if (/fare|transport|delivery|gasoline|fuel/.test(n)) return "Transport";
  return "Other";
}

// Bring any saved data up to the current shape. Version 1 stored each
// ingredient as { name, cost } inside the product; version 2 keeps a shared
// list of ingredients and materials that products refer to.
function normalize(raw) {
  if (!raw || !Array.isArray(raw.products) || !Array.isArray(raw.expenses)) return null;
  const d = emptyData(raw.settings || {});
  d.materials = Array.isArray(raw.materials) ? raw.materials.filter((m) => m && m.id).map((m) => ({
    id: m.id, name: String(m.name || "Unnamed"), type: MATERIAL_TYPES.includes(m.type) ? m.type : "Ingredient",
    buyQty: num(m.buyQty) > 0 ? num(m.buyQty) : 1, unit: String(m.unit || "pc"), buyPrice: pos(m.buyPrice),
  })) : [];
  const legacy = new Map(); // "name|cost" -> material id
  d.products = raw.products.filter((p) => p && p.id).map((p) => {
    const items = (Array.isArray(p.items) ? p.items : []).map((it) => {
      if (it && it.materialId) return { materialId: it.materialId, qty: pos(it.qty) };
      // Version 1 row: turn it into a material bought "per batch".
      const name = String(it?.name || "Ingredient").trim() || "Ingredient";
      const cost = pos(it?.cost);
      const key = name.toLowerCase() + "|" + cost;
      if (!legacy.has(key)) {
        const id = newId("m");
        legacy.set(key, id);
        d.materials.push({ id, name, type: "Ingredient", buyQty: 1, unit: "batch", buyPrice: cost });
      }
      return { materialId: legacy.get(key), qty: 1 };
    });
    return {
      id: p.id, name: String(p.name || ""), category: String(p.category || ""),
      batchSize: Math.max(1, Math.round(num(p.batchSize)) || 1), packaging: pos(p.packaging), labor: pos(p.labor),
      markup: pos(p.markup), monthlySales: Math.round(pos(p.monthlySales)), items,
    };
  });
  d.expenses = raw.expenses.filter((e) => e && e.id).map((e) => ({
    id: e.id, name: String(e.name || "Expense"),
    category: EXPENSE_CATEGORIES.includes(e.category) ? e.category : guessCategory(e.name),
    amount: pos(e.amount),
  }));
  return d;
}

// Load the records of one account (or "sample" for the sample session).
function loadData(accountId, fallback) {
  dataKey = KEYS.data(accountId);
  let d = normalize(readJSON(dataKey));
  if (!d && !localStorage.getItem(KEYS.legacyImported)) {
    // First run after the update: keep what was saved by the first prototype.
    d = normalize(readJSON(KEYS.legacyData));
    if (d) {
      d.settings = { ...d.settings, ...(fallback?.settings || {}) };
      try { localStorage.setItem(KEYS.legacyImported, "1"); } catch (e) { /* ignore */ }
    }
  }
  data = d || (fallback ? clone(fallback) : emptyData());
  saveData();
  return data;
}
function saveData() {
  if (!dataKey) return false;
  return writeJSON(dataKey, data);
}

/* ---------- Formulas ---------- */
const settings = () => data.settings;
const materialById = (id) => data.materials.find((m) => m.id === id) || null;

// Cost of one unit of a material, e.g. ₱70 for 1 kg of rice flour = ₱70 per kg.
const unitCost = (m) => (m && num(m.buyQty) > 0 ? pos(m.buyPrice) / num(m.buyQty) : 0);
// Cost of one ingredient row in a batch: quantity used × cost per unit.
const itemCost = (it) => clean(unitCost(materialById(it.materialId)) * pos(it.qty));

/*  Total batch cost  = ingredients + labor + packaging
    Cost per piece    = total batch cost ÷ pieces per batch
    Selling price     = cost per piece + markup (rounded up to the next peso when set)
    Profit per piece  = selling price − cost per piece
    Monthly profit    = profit per piece × expected monthly sales */
function compute(p) {
  const pieces = Math.max(1, Math.round(num(p.batchSize)) || 1);
  const ingredients = clean(p.items.reduce((sum, it) => sum + itemCost(it), 0));
  const labor = pos(p.labor);
  const packagingPerPiece = pos(p.packaging);
  const packaging = clean(packagingPerPiece * pieces);
  const batchCost = clean(ingredients + labor + packaging);
  const costPerPiece = batchCost / pieces;
  const markupPct = pos(p.markup);
  const target = clean(costPerPiece * (1 + markupPct / 100));
  const price = settings().roundUp ? Math.ceil(target) : round2(target);
  const markupAmount = price - costPerPiece;
  const profit = price - costPerPiece;
  const monthlySales = Math.round(pos(p.monthlySales));
  return {
    pieces, ingredients, labor, packaging, packagingPerPiece, batchCost, costPerPiece,
    markupPct, markupAmount, price, profit,
    margin: price > 0 ? (profit / price) * 100 : 0,
    monthlySales,
    monthlyRevenue: price * monthlySales,
    monthlyCost: costPerPiece * monthlySales,
    monthlyProfit: profit * monthlySales,
  };
}

const totalExpenses = () => data.expenses.reduce((sum, e) => sum + pos(e.amount), 0);

// Break-even quantity = monthly expenses ÷ profit per piece, rounded up.
function breakEven(profit, expenses = totalExpenses()) {
  if (profit <= 0) return null;
  if (expenses <= 0) return 0;
  return Math.ceil(clean(expenses / profit));
}

// The month as a whole, used by the dashboard, sidebar and other pages.
function monthSummary() {
  const rows = data.products.map((p) => ({ p, c: compute(p) }));
  const revenue = rows.reduce((s, r) => s + r.c.monthlyRevenue, 0);
  const productCost = rows.reduce((s, r) => s + r.c.monthlyCost, 0);
  const gross = rows.reduce((s, r) => s + r.c.monthlyProfit, 0);   // total monthly product profit
  const expenses = totalExpenses();
  const net = gross - expenses;                                     // net monthly profit
  const pieces = rows.reduce((s, r) => s + r.c.monthlySales, 0);
  const covering = rows.filter((r) => {
    const need = breakEven(r.c.profit, expenses);
    return need !== null && r.c.monthlySales >= need;
  }).length;
  return { rows, revenue, productCost, gross, expenses, net, pieces, covering };
}

// Products that use a material, with how much each uses.
const usersOf = (materialId) => data.products.filter((p) => p.items.some((it) => it.materialId === materialId));

/* ---------- Accounts and session ----------
   A prototype without a server: accounts live in this browser only. Passwords
   are never stored; only a salted SHA-256 hash is kept. */
const accounts = () => readJSON(KEYS.accounts) || [];
const saveAccounts = (list) => writeJSON(KEYS.accounts, list);
const findAccount = (email) => accounts().find((a) => a.email === String(email).trim().toLowerCase()) || null;

async function hashPassword(password, salt) {
  const text = salt + ":" + password;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return "sha256:" + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Older browsers or pages served without HTTPS: a simple non-secure hash.
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return "fnv:" + (h >>> 0).toString(16);
}
function makeSalt() {
  const bytes = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function createAccount({ email, password, ownerName, businessName }) {
  const list = accounts();
  const address = String(email).trim().toLowerCase();
  if (list.some((a) => a.email === address)) throw new Error("exists");
  const salt = makeSalt();
  const account = {
    id: newId("u"), email: address, ownerName: ownerName.trim(), businessName: businessName.trim(),
    salt, hash: await hashPassword(password, salt), created: new Date().toISOString(),
  };
  list.push(account);
  if (!saveAccounts(list)) throw new Error("storage");
  return account;
}
async function checkLogin(email, password) {
  const account = findAccount(email);
  if (!account) return null;
  return (await hashPassword(password, account.salt)) === account.hash ? account : null;
}
function deleteAccount(id) {
  saveAccounts(accounts().filter((a) => a.id !== id));
  try { localStorage.removeItem(KEYS.data(id)); } catch (e) { /* ignore */ }
}

/* ---------- Demo account ----------
   A ready-made account for demonstrations, filled with the sample business.
   It is created in this browser the first time someone logs in with it. */
const DEMO_LOGIN = { email: "kwentawise", password: "kwentawise@2026" };

async function ensureDemoAccount() {
  if (findAccount(DEMO_LOGIN.email)) return;
  const account = await createAccount({
    email: DEMO_LOGIN.email, password: DEMO_LOGIN.password,
    ownerName: "KwentaWise demo", businessName: SAMPLE.settings.businessName,
  });
  writeJSON(KEYS.data(account.id), sampleData());
}

function getSession() {
  try { return JSON.parse(localStorage.getItem(KEYS.session) || sessionStorage.getItem(KEYS.session) || "null"); }
  catch (e) { return null; }
}
function startSession(session, remember) {
  endSession();
  writeJSON(KEYS.session, session, remember ? localStorage : sessionStorage);
}
function endSession() {
  try { localStorage.removeItem(KEYS.session); sessionStorage.removeItem(KEYS.session); } catch (e) { /* ignore */ }
}
