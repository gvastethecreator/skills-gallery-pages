"use strict";

const checks = [
  { id: "valid", name: "Valid pass", time: "17:59", used: false, expected: true, ink: "#54238c", petals: 13 },
  { id: "door", name: "Door opens", time: "17:59", used: false, expected: true, ink: "#bd282b", petals: 13 },
  { id: "close", name: "Closing time", time: "18:00", used: false, expected: false, ink: "#58256f", petals: 18 },
  { id: "twice", name: "Second visit", time: "17:59", used: true, expected: false, ink: "#aa2638", petals: 9 }
];
const faults = {
  reject: "a valid ticket is rejected",
  late: "entry is allowed at closing",
  reuse: "a ticket works twice"
};

function admit(time, used, fault) {
  if (fault === "reject") return false;
  const inTime = fault === "late" ? time <= "18:00" : time < "18:00";
  return inTime && (fault === "reuse" || !used);
}
function results(enabled, bug) {
  const exposes = (check, fault) => admit(check.time, check.used, fault) !== check.expected;
  const active = checks.filter(check => enabled.includes(check.id));
  return {
    example: checks.find(check => exposes(check, bug)),
    caught: active.filter(check => exposes(check, bug)),
    missed: Object.keys(faults).filter(fault => !active.some(check => exposes(check, fault)))
  };
}

const $ = selector => document.querySelector(selector);
// Each ink plate is a family of closed curves. The duplicate is slightly out of register.
function engraving(test) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const turns = test.petals;
  let d = "";
  for (let layer = 0; layer < 24; layer++) {
    const a = layer * Math.PI / 12;
    for (let point = 0; point < 540; point++) {
      const theta = point * Math.PI / 270;
      const radius = 86 + 25 * Math.sin(turns * theta + a * .76) + 12 * Math.cos(2 * a + 3 * theta);
      const x = radius * Math.cos(theta), y = radius * Math.sin(theta);
      d += (point ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    d += "Z";
  }
  path.setAttribute("d", d);
  path.setAttribute("stroke", test.ink);
  path.setAttribute("stroke-width", ".83");
  if (test.id === "door") path.setAttribute("transform", "rotate(5) translate(1 0)");
  return path;
}
const plates = new Map(checks.map(test => [test.id, engraving(test)]));
const inputs = [...document.querySelectorAll("[name=check]")];
function printTicket() {
  const bug = $("[name=bug]:checked").value;
  const enabled = inputs.filter(input => input.checked).map(input => input.value);
  const { example, caught, missed } = results(enabled, bug);
  const names = caught.map(test => test.name).join(" and ");
  $("#inks").replaceChildren(...caught.map(test => plates.get(test.id)));
  $("#arrival").textContent = example.time + (example.used ? " · USED" : " · UNUSED");
  $("#count").textContent = caught.length;
  $("#unit").textContent = caught.length === 1 ? "TEST" : "TESTS";
  $("#verdict").textContent = caught.length ? "Caught by " + names + "." : "Slips through. No active test catches this bug.";
  $("#verdict").classList.toggle("miss", !caught.length);
  const overlap = enabled.includes("valid") && enabled.includes("door");
  $("#finding").textContent = missed.length
    ? "Undetected — " + missed.map(key => faults[key]).join(" / ") + "."
    : overlap ? "All three bugs are caught. Valid pass and Door opens make the same assertion."
      : "All three bugs are still caught. Removing any remaining test would leave one undetected.";
  $("#finding").classList.toggle("miss", Boolean(missed.length));
}
$("#experiment").addEventListener("change", printTicket);
$("#restore").addEventListener("click", () => {
  inputs.forEach(input => { input.checked = true; });
  printTicket();
});
$("#copy").addEventListener("click", async () => {
  const command = $(".install code");
  try {
    await navigator.clipboard.writeText(command.textContent);
    $("#message").textContent = "Command copied.";
  } catch {
    getSelection().selectAllChildren(command);
    $("#message").textContent = "Text selected. Use your device’s Copy command.";
  }
});
printTicket();
