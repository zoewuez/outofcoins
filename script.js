// ============================================================
// EDIT: business phone number (digits only, with country code 1)
// Every call/text button on the page uses this number.
// ============================================================
const BUSINESS_PHONE = "16466629501";
// EDIT: business name used at the top of each text message
const BUSINESS_NAME = "[Business Name]";

// ---------- Phone links ----------
const prettyPhone = (d) => {
  const n = d.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return n.length === 10 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : d;
};

document.querySelectorAll("[data-phone-link]").forEach((a) => {
  a.href = `${a.dataset.phoneLink}:+${BUSINESS_PHONE}`;
});
document.querySelectorAll("[data-phone-text]").forEach((el) => {
  el.textContent = prettyPhone(BUSINESS_PHONE);
});

// iPhones use "&body=", most other phones use "?body="
const isApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && "ontouchend" in document;
const smsLink = (body) =>
  `sms:+${BUSINESS_PHONE}${isApple ? "&" : "?"}body=${encodeURIComponent(body)}`;

// ---------- Form ----------
const form = document.getElementById("pickup-form");
const confirmation = document.getElementById("confirmation");
const summary = document.getElementById("summary");
const smsAgain = document.getElementById("sms-again");
const copyBtn = document.getElementById("copy-btn");
const editBtn = document.getElementById("edit-btn");

// Earliest pickup day = today (local time)
const dayInput = document.getElementById("day");
const today = new Date();
const localISO = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
dayInput.min = localISO;

const checks = {
  name: (v) => (v.trim() ? "" : "Please enter your name."),
  phone: (v) => {
    const digits = v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    return digits.length === 10 ? "" : "Please enter a 10-digit phone number.";
  },
  address: (v) => (v.trim() ? "" : "Please enter the pickup address."),
  day: (v) => {
    if (!v) return "Please choose a pickup day.";
    if (v < localISO) return "Please choose today or a later day.";
    return "";
  },
  time: (v) => (v ? "" : "Please choose a preferred time."),
  service: (v) => (v ? "" : "Please choose a service."),
};

function validate() {
  let firstBad = null;
  for (const [id, check] of Object.entries(checks)) {
    const input = document.getElementById(id);
    const msg = check(input.value);
    document.getElementById(`${id}-error`).textContent = msg;
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (msg && !firstBad) firstBad = input;
  }
  return firstBad;
}

// Clear an error as soon as the field is fixed
Object.keys(checks).forEach((id) => {
  const input = document.getElementById(id);
  const evt = input.tagName === "SELECT" || input.type === "date" ? "change" : "input";
  input.addEventListener(evt, () => {
    if (input.getAttribute("aria-invalid") === "true" && !checks[id](input.value)) {
      input.setAttribute("aria-invalid", "false");
      document.getElementById(`${id}-error`).textContent = "";
    }
  });
});

function formatDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "long", month: "short", day: "numeric",
  });
}

function buildMessage() {
  const v = (id) => document.getElementById(id).value.trim();
  const lines = [
    `PICKUP REQUEST – ${BUSINESS_NAME}`,
    `Name: ${v("name")}`,
    `Phone: ${prettyPhone(v("phone"))}`,
    `Address: ${v("address")}${v("apt") ? ", Apt " + v("apt") : ""}`,
    `Day: ${formatDay(v("day"))}`,
    `Time: ${v("time")}`,
    `Service: ${v("service")}`,
  ];
  if (v("notes")) lines.push(`Notes: ${v("notes")}`);
  return lines.join("\n");
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const bad = validate();
  if (bad) {
    bad.focus();
    return;
  }

  const message = buildMessage();
  summary.textContent = message;
  smsAgain.href = smsLink(message);

  form.hidden = true;
  confirmation.hidden = false;
  confirmation.scrollIntoView({ behavior: "smooth", block: "start" });
  confirmation.focus({ preventScroll: true });

  // Open the texting app with the request pre-filled (phones only)
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || isApple) {
    window.location.href = smsLink(message);
  }
});

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(summary.textContent);
    copyBtn.textContent = "Copied ✓";
  } catch {
    // Fallback: select the text so the user can copy it manually
    const range = document.createRange();
    range.selectNodeContents(summary);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    copyBtn.textContent = "Text selected. Press Copy";
  }
  setTimeout(() => (copyBtn.textContent = "Copy request text"), 2500);
});

editBtn.addEventListener("click", () => {
  confirmation.hidden = true;
  form.hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
});
