"use strict";
/* Inverter sizing:
   running total = sum(watts x qty)
   peak surge = running total + largest single (surge - running) extra,
   assuming one motor starts at a time (the usual planning assumption).
   recommended continuous = running total x (1 + safety margin),
   rounded UP to a standard inverter size. Battery current = watts / (V x efficiency). */
var STANDARD_SIZES = [300, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 12000];
function inverterSize(appliances, marginPercent, efficiencyPercent) {
  var running = 0, largestExtra = 0;
  (appliances || []).forEach(function (a) {
    var w = Math.max(0, Number(a.watts) || 0), q = Math.max(0, Number(a.qty) || 0);
    var surge = Math.max(w, Number(a.surgeWatts) || w);
    running += w * q;
    largestExtra = Math.max(largestExtra, surge - w);
  });
  if (!(running > 0)) return null;
  var margin = Math.max(0, Number(marginPercent) || 0) / 100;
  var eff = (Number(efficiencyPercent) || 90) / 100;
  if (!(eff > 0 && eff <= 1)) eff = 0.9;
  var target = running * (1 + margin);
  var recommended = STANDARD_SIZES.filter(function (s) { return s >= target; })[0] || null;
  var peakSurge = running + largestExtra;
  function amps(watts, volts) { return watts / (volts * eff); }
  return {
    runningW: running, peakSurgeW: peakSurge, targetW: target,
    recommendedW: recommended,
    amps12: amps(running, 12), amps24: amps(running, 24), amps48: amps(running, 48),
    amps12Full: recommended ? amps(recommended, 12) : null,
    amps24Full: recommended ? amps(recommended, 24) : null,
    amps48Full: recommended ? amps(recommended, 48) : null
  };
}
if (typeof module !== "undefined" && module.exports) module.exports = { inverterSize: inverterSize, STANDARD_SIZES: STANDARD_SIZES };

if (typeof document !== "undefined") {
  function $(id) { return document.getElementById(id); }
  var PRESETS = [
    { name: "LED lights (x4)", watts: 40, qty: 1, surge: 40 },
    { name: "12V fridge (AC mode)", watts: 90, qty: 1, surge: 450 },
    { name: "Laptop + phone charging", watts: 90, qty: 1, surge: 90 },
    { name: "TV 43 inch", watts: 110, qty: 1, surge: 110 },
    { name: "Fan", watts: 60, qty: 1, surge: 150 },
    { name: "Microwave 1000W", watts: 1500, qty: 1, surge: 1500 },
    { name: "Coffee maker", watts: 1200, qty: 1, surge: 1200 },
    { name: "Power tool / drill", watts: 800, qty: 1, surge: 1600 }
  ];
  function rowHTML(a) {
    return '<div class="appliance-row">' +
      '<div class="field name-cell"><label>Appliance<input type="text" class="a-name" value="' + a.name + '"></label></div>' +
      '<div class="field"><label>Watts<input type="number" class="a-watts" min="0" step="any" value="' + a.watts + '"></label></div>' +
      '<div class="field"><label>Qty<input type="number" class="a-qty" min="0" step="1" value="' + a.qty + '"></label></div>' +
      '<div class="field"><label>Surge watts<input type="number" class="a-surge" min="0" step="any" value="' + a.surge + '"></label></div>' +
      '<button type="button" class="remove-btn" aria-label="Remove appliance">Remove</button></div>';
  }
  function collect() {
    var list = [];
    document.querySelectorAll(".appliance-row").forEach(function (row) {
      list.push({
        name: row.querySelector(".a-name").value,
        watts: row.querySelector(".a-watts").value,
        qty: row.querySelector(".a-qty").value,
        surgeWatts: row.querySelector(".a-surge").value
      });
    });
    return list;
  }
  function fmtA(a) { return a === null ? "—" : (Math.round(a * 10) / 10).toLocaleString("en-US") + " A"; }
  function update() {
    $("marginOut").textContent = $("margin").value + "%";
    var r = inverterSize(collect(), $("margin").value, $("efficiency").value);
    if (!r) { $("resultSize").textContent = "Add an appliance"; return; }
    $("resultSize").textContent = r.recommendedW ? r.recommendedW.toLocaleString("en-US") + " W inverter" : "Over 12,000 W";
    $("resultSub").textContent = r.recommendedW
      ? "continuous rating, with surge rating of at least " + Math.round(r.peakSurgeW).toLocaleString("en-US") + " W"
      : "split loads or use a larger system — get professional advice";
    $("runningW").textContent = Math.round(r.runningW).toLocaleString("en-US") + " W";
    $("peakSurgeW").textContent = Math.round(r.peakSurgeW).toLocaleString("en-US") + " W";
    $("targetW").textContent = Math.round(r.targetW).toLocaleString("en-US") + " W";
    $("amps12").textContent = fmtA(r.amps12) + " / " + fmtA(r.amps12Full);
    $("amps24").textContent = fmtA(r.amps24) + " / " + fmtA(r.amps24Full);
    $("amps48").textContent = fmtA(r.amps48) + " / " + fmtA(r.amps48Full);
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      s.loadW = Math.round(r.runningW);
      window.DevTechPower.save(s);
    }
  }
  function bindRow(row) {
    row.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", update); });
    row.querySelector(".remove-btn").addEventListener("click", function () { row.remove(); update(); });
  }
  function addRow(a) {
    var wrap = document.createElement("div");
    wrap.innerHTML = rowHTML(a);
    var row = wrap.firstChild;
    $("applianceList").appendChild(row);
    bindRow(row);
  }
  document.addEventListener("DOMContentLoaded", function () {
    [PRESETS[1], PRESETS[0], PRESETS[3], PRESETS[2]].forEach(addRow);
    var presetBox = $("presets");
    PRESETS.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = "+ " + p.name;
      b.addEventListener("click", function () { addRow(p); update(); });
      presetBox.appendChild(b);
    });
    $("addRow").addEventListener("click", function () {
      addRow({ name: "New appliance", watts: 100, qty: 1, surge: 100 }); update();
    });
    ["margin", "efficiency"].forEach(function (id) {
      $(id).addEventListener("input", update); $(id).addEventListener("change", update);
    });
    update();
  });
}
