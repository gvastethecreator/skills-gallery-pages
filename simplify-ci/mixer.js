"use strict";

// The model counts invocations. A matching command cannot substitute for a check name.
function evaluate(jobs) {
  const lint = Number(jobs.verify) + Number(jobs.lint);
  const tests = Number(jobs.verify) + Number(jobs.test);
  const pack = Number(jobs.package);
  const breaks = [];
  if (!jobs.verify) breaks.push("The required Verify result is missing, even if the individual commands still run.");
  if (!pack) breaks.push("The release has no tarball. Restore Pack to supply it.");
  const repeats = [lint > 1 && "Lint", tests > 1 && "Test"].filter(Boolean);
  let signal = "One run each";
  let reason = "Verify owns lint and tests. Pack supplies the tarball. Both requirements are intact.";
  if (breaks.length) {
    signal = breaks.length === 2 ? "Both gates broken" : jobs.verify ? "Release blocked" : "Merge blocked";
    reason = breaks.join(" ");
  } else if (repeats.length) {
    signal = "Duplicate runs";
    reason = "Verify already runs lint and tests. Switch off " + repeats.join(" and ") + " to keep one run of each.";
  }
  return { lint, tests, pack, signal, reason, broken: breaks.length > 0 };
}

const channels = [...document.querySelectorAll("[data-job]")];
const enabled = button => button.getAttribute("aria-pressed") === "true";
const byId = id => document.getElementById(id);
function sync() {
  const state = Object.fromEntries(channels.map(button => [button.dataset.job, enabled(button)]));
  const report = evaluate(state);
  for (const button of channels) button.querySelector(".lamp").textContent = enabled(button) ? "On" : "Off";
  for (const key of ["lint", "tests", "pack"]) {
    byId(key).textContent = "×" + report[key];
    byId(key).classList.toggle("off", !report[key]);
  }
  byId("result").classList.toggle("fault", report.broken);
  byId("signal").textContent = report.signal;
  byId("why").textContent = report.reason;
  byId("merge").textContent = state.verify ? "Present" : "Missing";
  byId("release").textContent = state.package ? "Present" : "Missing";
  const minimal = !report.broken && !state.lint && !state.test;
  byId("trim").textContent = report.broken ? "Keep essentials" : minimal ? "Repeats cut" : "Cut repeats";
  byId("trim").setAttribute("aria-disabled", String(minimal));
}
for (const button of channels) {
  const rail = button.querySelector(".slot");
  let origin, dragged = false;
  button.addEventListener("pointerdown", event => {
    dragged = false;
    if (event.isPrimary && event.button === 0 && rail.contains(event.target)) {
      origin = event.clientY;
      rail.setPointerCapture(event.pointerId);
    }
  });
  rail.addEventListener("pointerup", event => {
    if (!rail.hasPointerCapture(event.pointerId) || origin === undefined) return;
    const distance = event.clientY - origin;
    origin = undefined;
    if (Math.abs(distance) < 10) return;
    dragged = true;
    button.setAttribute("aria-pressed", String(distance < 0));
    sync();
  });
  rail.addEventListener("pointercancel", () => { origin = undefined; });
  button.addEventListener("click", event => {
    if (dragged && event.detail) return;
    button.setAttribute("aria-pressed", String(!enabled(button)));
    sync();
  });
}
byId("trim").addEventListener("click", () => {
  if (byId("trim").getAttribute("aria-disabled") === "true") return;
  for (const button of channels) button.setAttribute("aria-pressed", String(["verify", "package"].includes(button.dataset.job)));
  sync();
});
byId("reset").addEventListener("click", () => {
  for (const button of channels) button.setAttribute("aria-pressed", "true");
  sync();
});
sync();

for (const button of document.querySelectorAll("[data-copy]")) button.addEventListener("click", async () => {
  const text = button.previousElementSibling;
  try {
    await navigator.clipboard.writeText(text.textContent);
    byId("copy-status").textContent = text.tagName === "CODE" ? "Command copied." : "Prompt copied.";
  } catch {
    getSelection().selectAllChildren(text);
    byId("copy-status").textContent = "Text selected. Use Copy on your device.";
  }
});
