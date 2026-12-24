// ============================================================
// EDIT: business phone number (digits only, with country code 1)
// Every call/text button on the page uses this number.
// ============================================================
const BUSINESS_PHONE = "16466629501";
// EDIT: business name used in each request email
const BUSINESS_NAME = "OutOfCoins";
// EDIT: where pickup requests are emailed (sent via formsubmit.co)
const BUSINESS_EMAIL = "contact@outofcoins.com";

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

// ---------- Form ----------
const form = document.getElementById("pickup-form");
const confirmation = document.getElementById("confirmation");
const summary = document.getElementById("summary");
const submitBtn = document.getElementById("submit-btn");
const sendError = document.getElementById("send-error");
const editBtn = document.getElementById("edit-btn");

// Pickup day must be tomorrow or the day after (local time)
const dayInput = document.getElementById("day");
const isoFromOffset = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const minISO = isoFromOffset(1);
const maxISO = isoFromOffset(2);
dayInput.min = minISO;
dayInput.max = maxISO;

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
    if (v < minISO || v > maxISO) return "Please choose tomorrow or the day after.";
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

// "Tomorrow" / "Day after tomorrow" quick buttons fill in the date
const chips = document.querySelectorAll("#quick-days .chip");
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

const mailLink = (body) =>
  `mailto:${BUSINESS_EMAIL}?subject=${encodeURIComponent("Pickup request")}&body=${encodeURIComponent(body)}`;

// The email service can take up to a minute or more, so keep the customer informed.
const sendingNote = document.getElementById("sending-note");
let slowTimers = [];
function setSending(on) {
  submitBtn.disabled = on;
  submitBtn.querySelector(".btn-label").textContent = on ? "Sending…" : "Send pickup request";
  slowTimers.forEach(clearTimeout);
  slowTimers = [];
  sendingNote.hidden = true;
  if (on) {
    slowTimers.push(setTimeout(() => {
      sendingNote.textContent = "Still sending… this can take up to a minute. Please keep this page open.";
      sendingNote.hidden = false;
    }, 4000));
    slowTimers.push(setTimeout(() => {
      sendingNote.textContent = "Almost there… thanks for your patience. Please don't close this page.";
    }, 40000));
  }
}

function showSendError(message) {
  sendError.innerHTML =
    "<strong>Sorry, your request didn't go through.</strong> " +
    "Please try again, or " +
    `<a href="${mailLink(message)}">email it to us</a> or ` +
    `<a href="tel:+${BUSINESS_PHONE}">call ${prettyPhone(BUSINESS_PHONE)}</a>.`;
  sendError.hidden = false;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  sendError.hidden = true;
  const bad = validate();
  if (bad) {
    bad.focus();
    return;
  }

  const message = buildMessage();
  const v = valueOf;
  setSending(true);
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${BUSINESS_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: `New pickup request – ${v("name")}`,
        _template: "table",
        _captcha: "false",
        Name: v("name"),
        Phone: prettyPhone(v("phone")),
        Address: v("address") + (v("apt") ? ", Apt " + v("apt") : ""),
        "Pickup day": formatDay(v("day")),
        "Pickup time": v("time"),
        Service: v("service"),
        Details: v("notes") || "(none)",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) !== "true") throw new Error(data.message || res.status);
  } catch (err) {
    console.error("Send failed:", err);
    setSending(false);
    showSendError(message);
    return;
  }
  setSending(false);

  summary.textContent = message;
  form.hidden = true;
  confirmation.hidden = false;
  confirmation.scrollIntoView({ behavior: "smooth", block: "start" });
  confirmation.focus({ preventScroll: true });
});

editBtn.addEventListener("click", () => {
  confirmation.hidden = true;
  form.reset();
  syncChips();
  form.hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
});
