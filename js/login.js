/* KwentaWise log in and registration.
   There is no server yet: accounts are kept in this browser (see core.js),
   with only a salted hash of each password. */

// Already logged in: go straight to the app.
if (getSession()) location.replace("app.html");

const form = document.getElementById("login-form");
const error = document.getElementById("form-error");
const info = document.getElementById("form-info");
const isNew = new URLSearchParams(location.search).has("new");
const f = form.elements;

/* ---------- Registration mode ---------- */
if (isNew) {
  document.title = "Create an account · KwentaWise";
  document.getElementById("form-title").textContent = "Create your account";
  document.getElementById("form-lede").textContent = "Free to use. Your products and expenses are saved on this device.";
  document.getElementById("brand-line").textContent = "Know your cost per piece, a fair price and your monthly profit.";
  document.getElementById("submit-btn").textContent = "Create account";
  document.getElementById("forgot").hidden = true;
  document.querySelectorAll(".register-only").forEach((n) => { n.hidden = false; });
  document.querySelectorAll(".login-only").forEach((n) => { n.hidden = true; });
  f.password.autocomplete = "new-password";
  // Sign-up asks for a username; the same username is used to log in.
  f.email.placeholder = "Choose a username";
  document.getElementById("switch-text").textContent = "Already have an account?";
  const link = document.getElementById("switch-link");
  link.textContent = "Log in";
  link.href = "login.html";
}

// Fill in the username after "Create account" sends someone who already has one here.
const presetEmail = new URLSearchParams(location.search).get("email");
if (presetEmail) f.email.value = presetEmail;

/* ---------- Messages ---------- */
function showError(message, input) {
  info.hidden = true;
  error.textContent = message;
  error.hidden = false;
  if (input) { input.setAttribute("aria-invalid", "true"); input.focus(); }
}
function clearMarks() {
  error.hidden = true;
  form.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
}

/* ---------- Password helpers ---------- */
document.getElementById("toggle-pw").addEventListener("click", (e) => {
  const show = f.password.type === "password";
  f.password.type = show ? "text" : "password";
  if (isNew) f.confirm.type = f.password.type;
  e.currentTarget.textContent = show ? "Hide" : "Show";
  e.currentTarget.setAttribute("aria-pressed", String(show));
});

// Simple strength guide shown while creating an account.
const meter = document.getElementById("pw-meter");
function strength(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return pw.length < 8 ? 0 : Math.min(3, Math.ceil(score / 1.6));
}
f.password.addEventListener("input", () => {
  if (!isNew) return;
  const s = strength(f.password.value);
  meter.dataset.level = String(s);
  meter.querySelector("small").textContent = f.password.value
    ? ["Too short: use 8 or more characters", "Okay", "Good", "Strong"][s]
    : "";
});

document.getElementById("forgot").addEventListener("click", () => {
  error.hidden = true;
  info.textContent = "Accounts are saved in this browser only, so there is no way to reset your password. Create a new account, or try KwentaWise with sample data.";
  info.hidden = false;
});

/* ---------- Submit ---------- */
// A username is at least 3 characters with no spaces. An email address also works.
const usernameOk = (v) => v.length >= 3 && !/\s/.test(v);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMarks();
  const email = f.email.value.trim().toLowerCase();
  const password = f.password.value;
  const submit = document.getElementById("submit-btn");

  if (isNew) {
    const owner = f.ownerName.value.trim();
    const business = f.businessName.value.trim();
    if (!owner) return showError("Enter your name.", f.ownerName);
    if (!business) return showError("Enter your business name. You can change it later in Settings.", f.businessName);
    if (!usernameOk(email)) return showError("Choose a username with at least 3 characters and no spaces.", f.email);
    if (email === DEMO_LOGIN.email) return showError("That username is the demo account. Choose another, or log in with it instead.", f.email);
    if (findAccount(email)) return showError("That username is already taken on this device. Choose another, or log in instead.", f.email);
    if (password.length < 8) return showError("Your password needs at least 8 characters.", f.password);
    if (f.confirm.value !== password) return showError("The two passwords do not match.", f.confirm);
    submit.disabled = true;
    try {
      const account = await createAccount({ email, password, ownerName: owner, businessName: business });
      const start = f.withSample.checked
        ? sampleData({ businessName: business, ownerName: owner })
        : emptyData({ businessName: business, ownerName: owner });
      writeJSON(KEYS.data(account.id), start);
      startSession({ accountId: account.id, email: account.email, since: new Date().toISOString() }, true);
      location.href = "app.html" + (f.withSample.checked ? "" : "#products");
    } catch (err) {
      submit.disabled = false;
      showError(err.message === "exists"
        ? "That username is already taken on this device. Choose another, or log in instead."
        : "This browser would not save your account. Check that it allows site storage, then try again.");
    }
    return;
  }

  const isDemo = email === DEMO_LOGIN.email;
  if (!email) return showError("Enter your username.", f.email);
  if (!password) return showError("Enter your password.", f.password);
  submit.disabled = true;
  if (isDemo) {
    try { await ensureDemoAccount(); } catch (err) { /* storage blocked: the login below reports it */ }
  }
  const account = await checkLogin(email, password);
  submit.disabled = false;
  if (!account) {
    if (!findAccount(email)) {
      showError("There is no account with this username on this device.", f.email);
      info.innerHTML = "";
      info.append("New here? ", Object.assign(document.createElement("a"), { href: "login.html?new=1", textContent: "Create an account" }), " or try it with sample data.");
      info.hidden = false;
    } else {
      showError("That password is not right. Check it and try again.", f.password);
    }
    return;
  }
  startSession({ accountId: account.id, email: account.email, since: new Date().toISOString() }, f.remember.checked);
  location.href = "app.html";
});

document.getElementById("sample-btn").addEventListener("click", () => {
  startSession({ sample: true, since: new Date().toISOString() }, isNew ? true : f.remember.checked);
  location.href = "app.html";
});
