/* KwentaWise UI helpers: building elements, notifications, confirmation
   dialogs and form validation messages. */

// el("p", { class: "note" }, "Text", childNode) builds a DOM element.
// Attributes set to false, null or undefined are left out; true sets an empty attribute.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "value") node.value = v;
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const $ = (id) => document.getElementById(id);
const options = (values, selected, labels = {}) =>
  values.map((v) => el("option", { value: v, selected: v === selected }, labels[v] ?? v));

/* ---------- Notifications ----------
   toast("Saved.") or toast("Deleted Ice.", { type: "info", action: { label: "Undo", run } }) */
function toast(message, { type = "success", action = null, timeout = 4500 } = {}) {
  let box = $("toasts");
  if (!box) {
    box = el("div", { id: "toasts", class: "toasts", role: "status", "aria-live": "polite" });
    document.body.append(box);
  }
  const icon = { success: "✓", error: "!", info: "i" }[type] || "i";
  const item = el("div", { class: `toast toast-${type}` },
    el("span", { class: "toast-ic", "aria-hidden": "true" }, icon),
    el("p", {}, message));
  let timer = null;
  const close = () => {
    clearTimeout(timer);
    item.classList.add("is-leaving");
    setTimeout(() => item.remove(), 200);
  };
  if (action) {
    item.append(el("button", { type: "button", class: "toast-action", onclick: () => { action.run(); close(); } }, action.label));
  }
  item.append(el("button", { type: "button", class: "toast-close", "aria-label": "Dismiss notification", onclick: close }, "×"));
  box.append(item);
  // Keep the stack short: the oldest notification goes first.
  while (box.children.length > 3) box.firstElementChild.remove();
  timer = setTimeout(close, action ? timeout + 2500 : timeout);
  item.addEventListener("mouseenter", () => clearTimeout(timer));
  item.addEventListener("mouseleave", () => { timer = setTimeout(close, 2000); });
  return close;
}

/* ---------- Dialogs ----------
   openDialog({ title, body, actions }) shows a modal <dialog>. Each action is
   { label, kind, value }; the promise resolves with the value of the button
   used, or null when the dialog is closed with Esc. */
function openDialog({ title, body = [], actions = [], form = null, wide = false }) {
  return new Promise((resolve) => {
    const titleId = newId("dlg");
    const dialog = el("dialog", { class: "dialog" + (wide ? " dialog-wide" : ""), "aria-labelledby": titleId });
    let result = null;
    const buttons = actions.map((a) =>
      el("button", {
        type: a.submit ? "submit" : "button",
        class: `btn ${a.kind === "danger" ? "btn-solid-danger" : a.kind === "primary" ? "btn-primary" : "btn-quiet"}`,
        onclick: a.submit ? null : () => { result = a.value; dialog.close(); },
      }, a.label));
    const content = el(form ? "form" : "div", { class: "dialog-body", novalidate: !!form },
      el("h2", { id: titleId }, title), body, el("div", { class: "dialog-actions" }, buttons));
    if (form) {
      content.addEventListener("submit", (e) => {
        e.preventDefault();
        const value = form.onSubmit(content);
        if (value !== undefined && value !== false) { result = value; dialog.close(); }
      });
    }
    dialog.append(content);
    dialog.addEventListener("close", () => { dialog.remove(); resolve(result); });
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // click on backdrop
    document.body.append(dialog);
    dialog.showModal();
    const first = form ? content.querySelector("input, select") : buttons.find((b, i) => actions[i].kind !== "danger") || buttons[0];
    first?.focus();
  });
}

// await confirmDialog({ title, message, confirmLabel, danger: true }) → true or false
async function confirmDialog({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false }) {
  const value = await openDialog({
    title,
    body: [].concat(message).map((m) => (typeof m === "string" ? el("p", { class: "dialog-text" }, m) : m)),
    actions: [
      { label: cancelLabel, value: false },
      { label: confirmLabel, value: true, kind: danger ? "danger" : "primary" },
    ],
  });
  return value === true;
}

/* ---------- Form validation messages ---------- */
function setError(input, message) {
  input.setAttribute("aria-invalid", "true");
  const field = input.closest(".field") || input.parentElement;
  let msg = field.querySelector(":scope > .field-msg");
  if (!msg) {
    msg = el("small", { class: "field-msg", id: newId("err") });
    field.append(msg);
  }
  msg.textContent = message;
  input.setAttribute("aria-describedby", msg.id);
}
function clearErrors(scope) {
  scope.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
  scope.querySelectorAll(".field-msg").forEach((m) => m.remove());
  scope.querySelectorAll("[aria-describedby]").forEach((i) => i.removeAttribute("aria-describedby"));
}
// Run checks in order: [[input, "message when wrong", isWrong], ...]. Marks every
// failed field, focuses the first one and returns true when all passed.
function validate(scope, checks) {
  clearErrors(scope);
  const failed = checks.filter(([, , wrong]) => wrong);
  const seen = new Set();
  for (const [input, message] of failed) {
    if (seen.has(input)) continue;
    seen.add(input);
    setError(input, message);
  }
  if (failed.length) failed[0][0].focus();
  return failed.length === 0;
}
// A number field: blank, not a number, or out of range.
const badNumber = (input, { min = 0, max = Infinity, integer = false, required = true } = {}) => {
  const raw = input.value.trim();
  if (raw === "") return required;
  const n = Number(raw);
  return !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n));
};
