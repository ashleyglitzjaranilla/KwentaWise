/* Settings: business details, pricing rules, sample data and the account. */

const settingsForm = $("settings-form");

render.settings = function () {
  const s = settings();
  const f = settingsForm.elements;
  f.businessName.value = s.businessName || "";
  f.ownerName.value = s.ownerName || "";
  f.defaultMarkup.value = s.defaultMarkup;
  f.sellingDays.value = s.sellingDays;
  f.roundUp.checked = !!s.roundUp;
  clearErrors(settingsForm);
  $("settings-note").textContent = "";

  const session = getSession();
  const account = session && !session.sample ? accounts().find((a) => a.id === session.accountId) : null;
  const fact = (term, value) => el("div", {}, el("dt", {}, term), el("dd", {}, value));
  $("account-facts").replaceChildren(...(account
    ? [fact("Username", account.email), fact("Created", new Date(account.created).toLocaleDateString("en-PH", { dateStyle: "long" })), fact("Saved on", "This browser only")]
    : [fact("Mode", "Sample data, no account"), fact("Saved on", "This browser only")]));
  $("delete-account").hidden = !account;
};

settingsForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = settingsForm.elements;
  if (!validate(settingsForm, [
    [f.defaultMarkup, "Enter a markup from 0% to 500%.", badNumber(f.defaultMarkup, { max: 500 })],
    [f.sellingDays, "Enter a whole number from 1 to 31.", badNumber(f.sellingDays, { min: 1, max: 31, integer: true })],
  ])) return;
  const roundChanged = data.settings.roundUp !== f.roundUp.checked;
  data.settings = {
    ...data.settings,
    businessName: f.businessName.value.trim(),
    ownerName: f.ownerName.value.trim(),
    defaultMarkup: num(f.defaultMarkup.value),
    sellingDays: num(f.sellingDays.value),
    roundUp: f.roundUp.checked,
  };
  saveData();
  refresh();
  $("settings-note").textContent = "Saved.";
  toast(roundChanged ? "Settings saved. Selling prices recalculated." : "Settings saved.");
});

$("reset-sample").addEventListener("click", async () => {
  const ok = await confirmDialog({
    title: "Reset to the sample data?",
    message: "Your products, ingredients and expenses on this device will be replaced by the sample merienda stall. Your business name stays.",
    confirmLabel: "Reset to sample",
    danger: true,
  });
  if (!ok) return;
  const before = clone(data);
  data = sampleData({ businessName: data.settings.businessName || SAMPLE.settings.businessName, ownerName: data.settings.ownerName });
  productState.selectedId = null; productState.draft = null; productState.dirty = false;
  saveData();
  refresh();
  toast("Sample data restored.", { action: { label: "Undo", run: () => { data = before; saveData(); refresh(); toast("Your previous data is back."); } } });
});

$("clear-data").addEventListener("click", async () => {
  const ok = await confirmDialog({
    title: "Start with empty records?",
    message: "All products, ingredients and expenses on this device will be removed so you can enter your own. Settings stay.",
    confirmLabel: "Remove all records",
    danger: true,
  });
  if (!ok) return;
  const before = clone(data);
  data = emptyData(data.settings);
  productState.selectedId = null; productState.draft = null; productState.dirty = false;
  saveData();
  refresh();
  toast("All records removed.", { type: "info", action: { label: "Undo", run: () => { data = before; saveData(); refresh(); toast("Your records are back."); } } });
});

$("delete-account").addEventListener("click", async () => {
  const session = getSession();
  if (!session || session.sample) return;
  const ok = await confirmDialog({
    title: "Delete your account?",
    message: "Your account and all its products, ingredients and expenses will be removed from this browser. This cannot be undone.",
    confirmLabel: "Delete account",
    danger: true,
  });
  if (!ok) return;
  deleteAccount(session.accountId);
  endSession();
  location.href = "index.html";
});
