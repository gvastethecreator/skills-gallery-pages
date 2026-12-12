"use strict";

// Each run starts with the same note. The dispatcher deliberately does nothing else.
function attempt(title, interrupted, removed) {
  const old = "Old town";
  if (removed !== "validation" && !title.trim()) return { saved: old, outcome: "Rejected" };
  function saveNote(next) {
    const partial = next.slice(0, 3);
    const saved = interrupted ? (removed === "atomic" ? partial : old) : next;
    return { saved, outcome: saved || "Blank saved" };
  }
  function dispatchSave(next) { return saveNote(next); }
  return removed === "relay" ? saveNote(title) : dispatchSave(title);
}

function simulate(removed) {
  return {
    normal: attempt("New town", false, removed),
    invalid: attempt("", false, removed),
    interrupted: attempt("New town", true, removed)
  };
}

const findings = {
  original: ["Original behavior", "Each choice removes one layer from the original. Select it again to put it back."],
  validation: ["Blank title saved", "The editor lost its only input check. A blank title can now replace a valid note."],
  relay: ["Same results, one less stop", "The dispatcher only forwards a title. The editor can call the store directly in all three cases."],
  atomic: ["Partial title after power loss", "A direct write overwrites the old title before the new one is complete. The interrupted save leaves only “New”."]
};
const controls = [...document.querySelectorAll("[data-layer]")];
const element = id => document.getElementById(id);
const original = simulate("original");
function show(removed) {
  const results = simulate(removed);
  const intact = Object.keys(results).every(key =>
    results[key].saved === original[key].saved && results[key].outcome === original[key].outcome);
  const selection = controls.find(button => button.dataset.layer === removed);
  const label = selection ? selection.querySelector(".letter").textContent : "";
  element("drawing").dataset.removed = removed;
  element("drawing").setAttribute("aria-label", selection
    ? "A two-story note editor without " + selection.children[1].textContent.toLowerCase()
    : "Three-story note editor with title validation, a dispatcher and an atomic write");
  element("floors").textContent = label ? "Layer " + label + " removed" : "All layers present";
  for (const button of controls) {
    const active = button === selection;
    button.setAttribute("aria-pressed", String(active));
    button.querySelector(".action").textContent = active ? "Restore +" : "Remove −";
  }
  element("verdict").textContent = findings[removed][0];
  element("explain").textContent = findings[removed][1];
  element("result").classList.toggle("broken", !intact);
  element("selection").textContent = label ? "Without " + label : "Current";
  for (const [key, result] of Object.entries(results)) {
    const cell = element(key);
    cell.textContent = result.outcome;
    cell.classList.toggle("changed", result.outcome !== original[key].outcome);
  }
}
for (const button of controls) {
  const layer = button.dataset.layer;
  button.addEventListener("click", () => {
    show(button.getAttribute("aria-pressed") === "true" ? "original" : layer);
  });
  element(layer).addEventListener("click", () => button.click());
}
show("original");

element("copy").addEventListener("click", async () => {
  const text = element("copy").previousElementSibling;
  try {
    await navigator.clipboard.writeText(text.textContent);
    element("copied").textContent = "Install command copied.";
  } catch {
    getSelection().selectAllChildren(text);
    element("copied").textContent = "Text selected. Use Copy on your device.";
  }
});
