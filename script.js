// ============================================================
// EDIT: business phone number (digits only, with country code 1)
// Every call/text button on the page uses this number.
// ============================================================
const BUSINESS_PHONE = "16466629501";
// EDIT: business name used at the top of each text message
const BUSINESS_NAME = "OutOfCoins";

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

// Radio groups (time, service) are read by name; text fields by id
const valueOf = (id) => {
  const radio = form.querySelector(`input[name="${id}"]:checked`);
  if (radio) return radio.value;
  const el = document.getElementById(id);
  return el && "value" in el ? el.value.trim() : "";
};

const checks = {
  name: (v) => (v ? "" : "Please enter your name."),
  phone: (v) => {
    const digits = v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    return digits.length === 10 ? "" : "Please enter a 10-digit phone number.";
  },
  address: (v) => (v ? "" : "Please enter the pickup address."),
  day: (v) => {
    if (!v) return "Please choose a pickup day.";
    if (v < localISO) return "Please choose today or a later day.";
    return "";
  },
  time: (v) => (v ? "" : "Please choose a preferred time."),
  service: (v) => (v ? "" : "Please choose a service."),
};

function setError(id, msg) {
  document.getElementById(`${id}-error`).textContent = msg;
  document.getElementById(id).setAttribute("aria-invalid", msg ? "true" : "false");
}

function validate() {
  let firstBad = null;
  for (const [id, check] of Object.entries(checks)) {
    const msg = check(valueOf(id));
    setError(id, msg);
    if (msg && !firstBad) {
      const el = document.getElementById(id);
      firstBad = el.matches("input") ? el : el.querySelector("input");
    }
  }
  return firstBad;
}

// Clear an error as soon as the field is fixed
form.addEventListener("input", (e) => recheck(e.target));
form.addEventListener("change", (e) => recheck(e.target));
function recheck(target) {
  const id = target.type === "radio" ? target.name : target.id;
  if (!checks[id]) return;
  if (document.getElementById(id).getAttribute("aria-invalid") === "true" && !checks[id](valueOf(id))) {
    setError(id, "");
  }
}

// "Today" / "Tomorrow" quick buttons fill in the date
const chips = document.querySelectorAll("#quick-days .chip");
const isoFromOffset = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const syncChips = () =>
  chips.forEach((c) => c.classList.toggle("is-on", dayInput.value === isoFromOffset(+c.dataset.offset)));
chips.forEach((c) =>
  c.addEventListener("click", () => {
    dayInput.value = isoFromOffset(+c.dataset.offset);
    syncChips();
    recheck(dayInput);
  })
);
dayInput.addEventListener("change", syncChips);

function formatDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "long", month: "short", day: "numeric",
  });
}

function buildMessage() {
  const v = valueOf;
  const lines = [
    `PICKUP REQUEST – ${BUSINESS_NAME}`,
    `Name: ${v("name")}`,
    `Phone: ${prettyPhone(v("phone"))}`,
    `Address: ${v("address")}${v("apt") ? ", Apt " + v("apt") : ""}`,
    `Day: ${formatDay(v("day"))}`,
    `Time: ${v("time")}`,
    `Service: ${v("service")}`,
  ];
  if (v("notes")) lines.push(`Details: ${v("notes")}`);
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
