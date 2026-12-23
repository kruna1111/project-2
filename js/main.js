// CloudNest: small scripts for the menu, nest, tabs, delivery line and form.
document.documentElement.classList.add("js");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Version in the footer (set in js/version.js)
$$("[data-version]").forEach(el => { el.textContent = "Version " + (window.SITE_VERSION || "unknown"); });

// Phone menu
const menu = $(".menu"), nav = $(".nav");
menu.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "Close" : "Menu";
});

// Home page: pick a layer of the nest
const note = $(".nest-note");
$$(".nest [data-note]").forEach((b, _, all) => b.addEventListener("click", () => {
  all.forEach(x => x.setAttribute("aria-pressed", x === b));
  $("strong", note).textContent = b.dataset.name;
  $("span", note).textContent = b.dataset.note;
}));

// Home page: service tabs (click, or use the arrow keys)
const tabs = $$("[role=tab]");
function pickTab(t, focus) {
  tabs.forEach(x => {
    const on = x === t;
    x.setAttribute("aria-selected", on);
    x.tabIndex = on ? 0 : -1;
    document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
  });
  if (focus) t.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => pickTab(t));
  t.addEventListener("keydown", e => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); pickTab(tabs[(i + step + tabs.length) % tabs.length], true); }
  });
});

// Home page: walk a change through the delivery line
const line = $(".line");
if (line) {
  const steps = $$("li", line), status = $(".line-status"), btn = $("#run-line");
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const mark = n => steps.forEach((s, i) => { s.classList.toggle("done", i < n); s.classList.toggle("now", i === n); });
  let stage = "start";
  btn.addEventListener("click", async () => {
    if (stage === "approve") {
      btn.disabled = true;
      mark(4); status.textContent = "Approved. New copies start first, then the old ones stop.";
      await wait(1500);
      mark(5); status.textContent = "The change is live, and visitors saw no downtime.";
      stage = "start"; btn.textContent = "Send another change"; btn.disabled = false;
      return;
    }
    btn.disabled = true;
    const says = ["A developer pushes a change to Git.", "The code is tested and packed into an image.", "The image is running on the test server."];
    for (let i = 0; i < 3; i++) { mark(i); status.textContent = says[i]; await wait(1200); }
    mark(3); status.textContent = "Waiting for a person. Nothing reaches your customers until you approve it.";
    stage = "approve"; btn.textContent = "Approve the release"; btn.disabled = false;
  });
}

// Contact page: check the form, then show a message
const form = $("#contact-form");
if (form) {
  const rules = {
    name: v => v ? "" : "Enter your name.",
    email: v => /^\S+@\S+\.\S+$/.test(v) ? "" : "Enter an email address, like asha@example.com.",
    message: v => v.length >= 10 ? "" : "Tell us a little more, at least 10 characters."
  };
  const check = k => {
    const f = form.elements[k], msg = rules[k](f.value.trim());
    f.setAttribute("aria-invalid", !!msg);
    document.getElementById(k + "-error").textContent = msg;
    return !msg;
  };
  Object.keys(rules).forEach(k => form.elements[k].addEventListener("input", () => {
    if (form.elements[k].getAttribute("aria-invalid") === "true") check(k);
  }));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const bad = Object.keys(rules).filter(k => !check(k));
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    form.hidden = true;
    const sent = $(".sent"); sent.hidden = false; sent.focus();
  });
}
