"use strict";
/* 12V wire size + DC voltage drop.
   Voltage drop: VD = 2 x L x I x R, L = one-way length, R = resistance per unit
   length. Copper resistance below is the standard ~20 C table (ohms per 1,000 ft),
   the same basis as the ABYC / Blue Sea Systems DC wire-selection charts
   (their circular-mil constant K = 10.75 gives near-identical results).
   Aluminium resistance = copper x 1.64 (resistivity ratio).
   Planning ampacity caps are deliberately conservative: NEC Table 310.16 75 C
   column, with the small-conductor overcurrent caps for 14-10 AWG applied, and
   16 AWG capped at 15 A here. A gauge is only recommended if BOTH the voltage
   drop is within budget AND the suggested fuse (125% of load, rounded up to a
   standard size) does not exceed the cap -- the fuse must protect the wire. */
var WIRE_GAUGES = [
  { awg: "16",  mm2: 1.31,  ohmPer1000ft: 4.016,  capCu: 15,  capAl: null },
  { awg: "14",  mm2: 2.08,  ohmPer1000ft: 2.525,  capCu: 15,  capAl: null },
  { awg: "12",  mm2: 3.31,  ohmPer1000ft: 1.588,  capCu: 20,  capAl: 15 },
  { awg: "10",  mm2: 5.26,  ohmPer1000ft: 0.9988, capCu: 30,  capAl: 25 },
  { awg: "8",   mm2: 8.37,  ohmPer1000ft: 0.6282, capCu: 50,  capAl: 40 },
  { awg: "6",   mm2: 13.3,  ohmPer1000ft: 0.3951, capCu: 65,  capAl: 50 },
  { awg: "4",   mm2: 21.2,  ohmPer1000ft: 0.2485, capCu: 85,  capAl: 65 },
  { awg: "2",   mm2: 33.6,  ohmPer1000ft: 0.1563, capCu: 115, capAl: 90 },
  { awg: "1",   mm2: 42.4,  ohmPer1000ft: 0.1239, capCu: 130, capAl: 100 },
  { awg: "1/0", mm2: 53.5,  ohmPer1000ft: 0.0983, capCu: 150, capAl: 120 },
  { awg: "2/0", mm2: 67.4,  ohmPer1000ft: 0.0779, capCu: 175, capAl: 135 },
  { awg: "3/0", mm2: 85.0,  ohmPer1000ft: 0.0618, capCu: 200, capAl: 155 },
  { awg: "4/0", mm2: 107,   ohmPer1000ft: 0.0490, capCu: 230, capAl: 180 }
];
var FUSE_SIZES = [1, 2, 3, 4, 5, 7.5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100, 125, 150, 175, 200, 225, 250, 300];
var AL_RESISTANCE_FACTOR = 1.64;
var FT_PER_M = 3.28084;

function wireCap(gauge, material) { return material === "aluminium" ? gauge.capAl : gauge.capCu; }
function wireResistance(gauge, material) {
  return gauge.ohmPer1000ft * (material === "aluminium" ? AL_RESISTANCE_FACTOR : 1);
}
function suggestedFuse(amps) {
  var target = amps * 1.25;
  for (var i = 0; i < FUSE_SIZES.length; i++) if (FUSE_SIZES[i] >= target) return FUSE_SIZES[i];
  return null;
}
function voltageDrop(gauge, material, amps, oneWayFt) {
  return 2 * oneWayFt * amps * wireResistance(gauge, material) / 1000;
}
function maxOneWayFt(gauge, material, amps, allowedVolts) {
  return allowedVolts * 1000 / (2 * amps * wireResistance(gauge, material));
}

/* input: {volts, amps, oneWayFt, dropPercent, material, gaugeAwg (optional: check mode)} */
function wireSize(input) {
  var volts = Number(input.volts), amps = Number(input.amps);
  var oneWayFt = Number(input.oneWayFt), dropPercent = Number(input.dropPercent);
  var material = input.material === "aluminium" ? "aluminium" : "copper";
  if (!(volts > 0 && amps > 0 && oneWayFt > 0 && dropPercent > 0 && dropPercent < 100)) return null;
  var allowedVolts = volts * dropPercent / 100;
  var fuse = suggestedFuse(amps);
  var chosen = null, withinBudget = false;
  if (input.gaugeAwg) {
    for (var j = 0; j < WIRE_GAUGES.length; j++) {
      if (WIRE_GAUGES[j].awg === String(input.gaugeAwg)) chosen = WIRE_GAUGES[j];
    }
    if (!chosen || wireCap(chosen, material) === null) return null;
    withinBudget = voltageDrop(chosen, material, amps, oneWayFt) <= allowedVolts;
  } else {
    for (var i = 0; i < WIRE_GAUGES.length; i++) {
      var g = WIRE_GAUGES[i], cap = wireCap(g, material);
      if (cap === null) continue;
      if (voltageDrop(g, material, amps, oneWayFt) <= allowedVolts && fuse !== null && fuse <= cap) {
        chosen = g; withinBudget = true; break;
      }
    }
    if (!chosen) { /* nothing in the table satisfies both: report the largest, flagged */
      chosen = WIRE_GAUGES[WIRE_GAUGES.length - 1];
      withinBudget = false;
    }
  }
  var vd = voltageDrop(chosen, material, amps, oneWayFt);
  var capChosen = wireCap(chosen, material);
  return {
    gauge: chosen, material: material, amps: amps, volts: volts,
    watts: volts * amps, oneWayFt: oneWayFt, dropPercent: dropPercent,
    allowedVolts: allowedVolts, voltageDropV: vd,
    voltageDropPercent: vd / volts * 100,
    voltageAtLoad: volts - vd,
    fuse: fuse, cap: capChosen,
    fuseExceedsCap: fuse === null || fuse > capChosen,
    withinBudget: withinBudget,
    maxOneWayFt: maxOneWayFt(chosen, material, amps, allowedVolts)
  };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { wireSize: wireSize, WIRE_GAUGES: WIRE_GAUGES, suggestedFuse: suggestedFuse, maxOneWayFt: maxOneWayFt, voltageDrop: voltageDrop };
}

if (typeof document !== "undefined") {
  function $(id) { return document.getElementById(id); }
  var mode = "size"; /* "size" = recommend a gauge, "check" = voltage drop of a chosen gauge */
  function num(n, digits) {
    return Number(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  function readInputs() {
    var volts = Number($("volts").value);
    var loadValue = Number($("loadValue").value);
    var amps = $("loadUnit").value === "amps" ? loadValue : loadValue / volts;
    var length = Number($("length").value);
    var oneWayFt = $("lengthUnit").value === "m" ? length * FT_PER_M : length;
    return { volts: volts, amps: amps, oneWayFt: oneWayFt, dropPercent: Number($("drop").value),
             material: $("material").value,
             gaugeAwg: mode === "check" ? $("gauge").value : null };
  }
  function renderMaxTable(r) {
    var body = $("maxTableBody");
    body.innerHTML = "";
    [5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200].forEach(function (a) {
      if (a > r.cap) return;
      var ft = maxOneWayFt(r.gauge, r.material, a, r.allowedVolts);
      var tr = document.createElement("tr");
      [a + " A", num(ft, 1) + " ft", num(ft / FT_PER_M, 1) + " m"].forEach(function (text) {
        var td = document.createElement("td"); td.textContent = text; tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    $("maxTableCaption").textContent = "Maximum one-way length for " + r.gauge.awg + " AWG " +
      r.material + " at " + num(r.dropPercent, r.dropPercent % 1 ? 1 : 0) + "% drop on " + r.volts +
      "V (currents up to this page's " + r.cap + " A planning cap)";
  }
  function update() {
    var input = readInputs();
    var r = wireSize(input);
    if (!r) {
      $("resultGauge").textContent = "Enter valid values";
      $("resultSub").textContent = input.material === "aluminium"
        ? "Aluminium sizes here start at 12 AWG — pick 12 AWG or thicker to check, or switch back to copper."
        : "Load, length and drop budget must all be above zero.";
      return;
    }
    $("resultLabel").textContent = mode === "check" ? "Voltage drop on this wire" : "Recommended wire size";
    $("resultGauge").textContent = mode === "check"
      ? num(r.voltageDropV, 2) + " V drop (" + num(r.voltageDropPercent, 1) + "%)"
      : r.gauge.awg + " AWG · " + num(r.gauge.mm2, r.gauge.mm2 < 10 ? 2 : 1) + " mm²";
    $("resultSub").textContent = mode === "check"
      ? r.gauge.awg + " AWG " + r.material + " · budget " + num(r.allowedVolts, 2) + " V (" +
        num(r.dropPercent, r.dropPercent % 1 ? 1 : 0) + "% of " + r.volts + "V) — " +
        (r.withinBudget ? "within budget" : "over budget, use thicker wire")
      : r.material + " · " + num(r.amps, 1) + " A over " + num(r.oneWayFt, 1) + " ft one-way (" +
        num(r.oneWayFt * 2, 1) + " ft round trip)";
    $("dropV").textContent = num(r.voltageDropV, 2) + " V (" + num(r.voltageDropPercent, 1) + "%)";
    $("voltageAtLoad").textContent = num(r.voltageAtLoad, 2) + " V";
    $("current").textContent = num(r.amps, 1) + " A (" + Math.round(r.watts).toLocaleString("en-US") + " W at " + r.volts + "V)";
    $("fuse").textContent = r.fuse === null ? "Over 300 A — specialist design" : r.fuse + " A";
    $("maxLength").textContent = num(r.maxOneWayFt, 1) + " ft (" + num(r.maxOneWayFt / FT_PER_M, 1) + " m) one-way";
    var warn = $("resultWarn");
    if (!r.withinBudget && mode === "size") {
      warn.textContent = "Even 4/0 AWG does not meet this drop budget and fuse cap together. Shorten the run, raise the system voltage, split the load, or get a specialist design — do not just fit a bigger fuse.";
      warn.style.display = "";
    } else if (r.fuseExceedsCap) {
      warn.textContent = "Warning: the suggested fuse exceeds this wire's " + r.cap + " A planning cap on this page. The fuse must protect the wire — use thicker wire or a smaller fuse that still suits the load and manufacturer instructions.";
      warn.style.display = "";
    } else {
      warn.style.display = "none";
    }
    renderMaxTable(r);
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      s.voltage = r.volts;
      s.loadW = Math.round(r.watts);
      window.DevTechPower.save(s);
    }
  }
  function setMode(next) {
    mode = next;
    document.querySelectorAll("[data-wire-mode]").forEach(function (btn) {
      var active = btn.getAttribute("data-wire-mode") === mode;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.style.background = active ? "#fff3da" : "";
      btn.style.borderColor = active ? "#f5a623" : "";
    });
    $("gaugeField").style.display = mode === "check" ? "" : "none";
    update();
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      if ([12, 24, 48].indexOf(Number(s.voltage)) !== -1) $("volts").value = String(s.voltage);
      if (Number(s.loadW) > 0) { $("loadValue").value = s.loadW; $("loadUnit").value = "watts"; }
    }
    ["volts", "loadValue", "loadUnit", "length", "drop", "material", "gauge"].forEach(function (id) {
      $(id).addEventListener("input", update);
      $(id).addEventListener("change", update);
    });
    $("lengthUnit").addEventListener("change", function () {
      var v = Number($("length").value);
      if (v > 0) $("length").value = Math.round(($("lengthUnit").value === "m" ? v / FT_PER_M : v * FT_PER_M) * 10) / 10;
      update();
    });
    document.querySelectorAll("[data-wire-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () { setMode(btn.getAttribute("data-wire-mode")); });
    });
    document.querySelectorAll("[data-drop-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () { $("drop").value = btn.getAttribute("data-drop-preset"); update(); });
    });
    document.querySelectorAll("[data-preset-amps]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("loadUnit").value = "amps";
        $("loadValue").value = btn.getAttribute("data-preset-amps");
        if (btn.getAttribute("data-preset-ft")) {
          $("lengthUnit").value = "ft";
          $("length").value = btn.getAttribute("data-preset-ft");
        }
        update();
      });
    });
    setMode("size");
  });
}
