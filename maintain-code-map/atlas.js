"use strict";

const $ = selector => document.querySelector(selector);
const svgNS = "http://www.w3.org/2000/svg";
const places = {
  "edge-gateway": ["Edge gateway", 96, 280],
  "checkout-api": ["Checkout API", 330, 280],
  catalog: ["Catalog", 606, 70],
  pricing: ["Pricing", 606, 210],
  orders: ["Orders", 606, 350],
  payments: ["Payments", 606, 490],
  postgres: ["Postgres", 884, 210],
  stripe: ["Stripe", 884, 490]
};
const nameOf = id => places[id][0];
const target = $("#target");
const small = matchMedia("(max-width: 680px)");
const viewButtons = document.querySelectorAll("[data-view]");
let selected = "postgres";
let view = "impact";

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function svg(tag, properties) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(properties)) node.setAttribute(key, value);
  return node;
}

// Screen positions and track bends use the same projection. Transpose on small screens.
const pins = {};
for (const [id, [name, x, y]] of Object.entries(places)) {
  target.add(new Option(name, id));
  const button = element("button", "", "station");
  button.type = "button";
  button.style.setProperty("--x", x / 10 + "%");
  button.style.setProperty("--y", y / 5.6 + "%");
  const icon = svg("svg", { viewBox: "0 0 80 80", "aria-hidden": "true" });
  icon.append(svg("use", { href: "#" + id }));
  button.append(icon, element("span", name));
  button.addEventListener("click", () => select(id));
  $("#nodes").append(button);
  pins[id] = button;
}

function makeTrack(edge) {
  const [, x, y] = places[edge.from];
  const [, end, row] = places[edge.to];
  const sign = Math.sign(row - y);
  const branch = edge.from === "checkout-api";
  const bend = branch ? (Math.abs(row - y) > 100 ? 425 : 473) : 745;
  const exit = y + (branch ? sign * (bend === 425 ? 20 : 8) : 0);
  const entry = row - (branch ? 0 : sign * 17);
  const path = sign
    ? "M" + x + " " + exit + "H" + (bend - 18) + "q18 0 18 " + sign * 18 +
      "V" + (entry - sign * 18) + "q0 " + sign * 18 + " 18 " + sign * 18 + "H" + end
    : "M" + x + " " + y + "H" + end;
  const g = svg("g", { class: "track" });
  g.append(svg("path", { d: path, "vector-effect": "non-scaling-stroke" }));
  const tip = end - (sign ? 78 : 95);
  g.append(svg("path", { d: "M" + tip + " " + entry + "l-10 -5v10z", class: "arrow" }));
  $("#routes").append(g);
  return g;
}
const tracks = edges.map(makeTrack);
function orient() {
  $("#tracks").setAttribute("viewBox", small.matches ? "0 0 560 1000" : "0 0 1000 560");
  $("#routes").setAttribute("transform", small.matches ? "matrix(0 1 1 0 0 0)" : "translate(0 0)");
}
small.addEventListener("change", orient);
orient();

// Walk incoming edges, recording the shortest distance to the selected module.
function callersOf(id) {
  const hops = new Map([[id, 0]]);
  for (const [to, depth] of hops) {
    for (const edge of edges) {
      if (edge.to === to && !hops.has(edge.from)) hops.set(edge.from, depth + 1);
    }
  }
  return hops;
}

function drawMap(hops, uses) {
  const dependents = view !== "uses";
  $("#legend").textContent = dependents ? "Caller path" : "Uses directly";
  const lit = id => dependents ? hops.has(id) : uses.some(edge => edge.to === id);
  for (const [id, button] of Object.entries(pins)) {
    const active = selected === id;
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("on", lit(id) && !active);
    const role = dependents ? (hops.get(id) === 1 ? "direct caller" : "indirect caller") : "dependency";
    button.setAttribute("aria-label", nameOf(id) + (!active && lit(id) ? ", " + role : ""));
  }
  edges.forEach((edge, index) => {
    const highlight = dependents ? hops.has(edge.to) : edge.from === selected;
    tracks[index].classList.toggle("on", highlight);
  });
}

function linkTo(id, origin) {
  const button = element("button", nameOf(id));
  button.type = "button";
  button.addEventListener("click", () => {
    select(id);
    // Replacing the source rows removes the activated button. Keep keyboard focus nearby.
    $(origin).focus({ preventScroll: true });
  });
  return button;
}

function reportRows(title, pairs) {
  if (!pairs.length) return;
  const report = $("#report");
  report.append(element("h3", title + " / " + pairs.length, "mini"));
  for (const [id, relation] of pairs) {
    const button = linkTo(id, "#focus");
    button.append(element("span", relation), element("i", "↗"));
    button.lastChild.setAttribute("aria-hidden", "true");
    report.append(button);
  }
}

function showReport(hops, uses) {
  const report = $("#report");
  report.replaceChildren();
  if (view === "impact") {
    reportRows("Direct callers", edges.filter(edge => edge.to === selected).map(edge => [edge.from, edge.type]));
    reportRows("Indirect callers", [...hops].filter(([, depth]) => depth > 1).map(([id, depth]) => [id, depth + " hops"]));
    if (hops.size === 1) report.append(element("p", "No callers in this sample. Check outside entry points before assuming an edit is isolated."));
  } else if (view === "uses") {
    reportRows("Direct dependencies", uses.map(edge => [edge.to, edge.type]));
    if (!uses.length) report.append(element("p", nameOf(selected) + " is an endpoint here. The sample records no outgoing links."));
  } else {
    const affected = [...hops].flatMap(([id, depth]) => modules[id].tests.map(test => ({ id, depth, test })));
    if (!affected.length) report.append(element("p", "The sample lists no tests for this module or its callers."));
    for (const { id, depth, test } of affected) {
      const item = element("div", "", "test");
      const reason = depth ? (depth === 1 ? "Direct caller" : "Indirect caller") : "Selected module";
      item.append(element("h3", reason + " / " + nameOf(id), "mini"), element("code", test));
      report.append(item);
    }
    report.append(element("p", "These test files are linked to the modules shown. No tests run in this demo."));
  }
}

function evidenceFor(id) {
  const list = $("#connections");
  list.replaceChildren();
  for (const edge of edges.filter(item => item.to === id || item.from === id)) {
    const row = element("li");
    const location = element("code", edge.path);
    location.append(element("span", edge.symbol));
    for (const part of [edge.from, edge.type, edge.to]) {
      if (part === edge.type) row.append(element("span", part, "relation"));
      else if (part === id) row.append(element("strong", nameOf(part)));
      else row.append(linkTo(part, "#trail"));
    }
    row.append(location);
    list.append(row);
  }
}

function select(id) {
  selected = id;
  target.value = id;
  const node = modules[id];
  const name = nameOf(id);
  const hops = callersOf(id);
  const uses = edges.filter(edge => edge.from === id);
  $("#question").textContent = { impact: "What depends on", uses: "What does", tests: "Tests to check for" }[view];
  $("#ending").textContent = { impact: "?", uses: " use?", tests: "" }[view];
  $("#name").textContent = $("#focus").textContent = $("#subject").textContent = name;
  $("#kind").textContent = "Selected / " + node.type;
  $("#location").replaceChildren(node.path, element("span", node.symbol));
  drawMap(hops, uses);
  showReport(hops, uses);
  evidenceFor(id);
  const count = hops.size - 1;
  $("#announcement").textContent = name + " selected. " + count + (count === 1 ? " caller" : " callers") +
    " including indirect callers. Showing " + view + ".";
}

$("#focus").tabIndex = $("#trail").tabIndex = -1;
target.addEventListener("change", () => select(target.value));
for (const button of viewButtons) button.addEventListener("click", () => {
  view = button.dataset.view;
  viewButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  select(selected);
});
select(selected);

$("#copy").addEventListener("click", async () => {
  const command = $("#command");
  try {
    await navigator.clipboard.writeText(command.textContent);
    $("#status").textContent = "Command copied.";
  } catch {
    window.getSelection().selectAllChildren(command);
    $("#status").textContent = "Command selected. Use your device’s Copy command.";
  }
});
