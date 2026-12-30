"use strict";
/* Generator runtime model (labelled estimate, maker figure wins).
   Gasoline burn (gal/h) = idle overhead + 0.13 gal/h per kW of load,
   idle = 0.03 + 0.012 x rated kW. Fitted to published maker runtimes
   (e.g. ~0.30 gal/h for a 3,500W unit at half load; ~0.12 gal/h for a
   2,000W inverter unit at quarter load). Propane: 1 gal gasoline of
   energy ~= 5.8 lb propane, so lb/h = gal/h x 5.8.
   Maker mode: burn = maker tank / maker hours, scaled to the user's
   load by the model burn ratio between the two loads. */
function modelBurnGalPerHour(ratedW, loadW) {
  return 0.03 + 0.012 * (ratedW / 1000) + 0.13 * (loadW / 1000);
}
function generatorRuntime(input) {
  var ratedW = Number(input.ratedW), loadW = Number(input.loadW);
  var fuel = Number(input.fuelAmount), propane = input.fuelType === "propane";
  var days = Number(input.outageDays), hoursPerDay = Number(input.hoursPerDay);
  if (!(ratedW > 0 && loadW > 0 && fuel > 0)) return null;
  if (!(days > 0)) days = 1;
  if (!(hoursPerDay > 0 && hoursPerDay <= 24)) hoursPerDay = 12;
  var unit = propane ? "lb" : "gal";
  var burn, mode, spread;
  var makerHours = Number(input.makerHours), makerTank = Number(input.makerTank);
  var makerLoadW = ratedW * Number(input.makerLoadPercent || 50) / 100;
  if (makerHours > 0 && makerTank > 0) {
    var ratio = modelBurnGalPerHour(ratedW, loadW) / modelBurnGalPerHour(ratedW, makerLoadW);
    burn = (makerTank / makerHours) * ratio;
    mode = "maker";
    spread = Math.abs(ratio - 1) < 0.05 ? 0.10 : 0.15;
  } else {
    burn = modelBurnGalPerHour(ratedW, loadW) * (propane ? 5.8 : 1);
    mode = "model";
    spread = 0.25;
  }
  var hours = fuel / burn;
  var fuelNeeded = burn * days * hoursPerDay;
  var container = propane ? 20 : 5;
  return {
    mode: mode, unit: unit, burnPerHour: burn, hours: hours,
    hoursLow: fuel / (burn * (1 + spread)), hoursHigh: fuel / (burn * (1 - spread)),
    tankfulsPerDay: hoursPerDay / hours,
    fuelNeeded: fuelNeeded, containers: Math.ceil(fuelNeeded / container),
    containerSize: container, days: days, hoursPerDay: hoursPerDay
  };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { generatorRuntime: generatorRuntime, modelBurnGalPerHour: modelBurnGalPerHour };
}
if (typeof document !== "undefined") {
  function $(id) { return document.getElementById(id); }
  function fmt(n, d) { return n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }); }
  function update() {
    var propane = $("fuelType").value === "propane";
    $("fuelAmountLabel").textContent = propane ? "Propane amount (lb)" : "Fuel amount (gallons)";
    $("makerTankLabel").textContent = propane ? "Maker tank size (lb propane)" : "Maker tank size (gallons)";
    var r = generatorRuntime({
      fuelType: $("fuelType").value, fuelAmount: $("fuelAmount").value,
      ratedW: $("ratedW").value, loadW: $("loadW").value,
      makerHours: $("makerHours").value, makerTank: $("makerTank").value,
      makerLoadPercent: $("makerLoad").value,
      outageDays: $("outageDays").value, hoursPerDay: $("hoursPerDay").value
    });
    if (!r) { $("resultHours").textContent = "Enter valid values"; return; }
    $("resultHours").textContent = "≈ " + fmt(r.hours, 1) + " hours";
    $("resultSub").textContent = "estimated range " + fmt(r.hoursLow, 0) + "–" + fmt(r.hoursHigh, 0) +
      " hours · " + (r.mode === "maker" ? "from your maker's published runtime" : "model estimate — enter the maker's runtime above for a tighter figure");
    $("burnRate").textContent = fmt(r.burnPerHour, 2) + " " + r.unit + "/hour";
    $("refuels").textContent = fmt(r.tankfulsPerDay, 1) + " tankfuls per day at " + r.hoursPerDay + " h/day";
    $("fuelNeeded").textContent = fmt(r.fuelNeeded, 1) + " " + r.unit + " for " + r.days + " day(s) × " + r.hoursPerDay + " h";
    $("containers").textContent = r.containers + (propane ? " × 20 lb propane tank(s)" : " × 5-gallon can(s)") + " to have on hand";
    var price = Number($("fuelPrice").value);
    $("fuelCost").textContent = price > 0
      ? "$" + fmt(r.fuelNeeded * price, 2) + " for the outage ($" + fmt(r.burnPerHour * price, 2) + "/hour)"
      : "Enter a fuel price to see cost";
    var rated = Number($("ratedW").value), fuelAmt = Number($("fuelAmount").value);
    [[0.25, "spread25"], [0.5, "spread50"], [1, "spread100"]].forEach(function (pair) {
      var ratio = modelBurnGalPerHour(rated, rated * pair[0]) / modelBurnGalPerHour(rated, Number($("loadW").value));
      $(pair[1]).textContent = "≈ " + fmt(fuelAmt / (r.burnPerHour * ratio), 1) + " hours";
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    try {
      var raw = window.localStorage.getItem("devtech-power-system-v1");
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && saved.loadW > 0) $("loadW").value = saved.loadW;
      }
    } catch (e) { /* keep the page default load */ }
    document.querySelectorAll("[data-load-frac]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("loadW").value = Math.round(Number($("ratedW").value) * Number(btn.getAttribute("data-load-frac")));
        update();
      });
    });
    $("fuelType").addEventListener("change", function () {
      $("fuelAmount").value = $("fuelType").value === "propane" ? 20 : 5;
      update();
    });
    ["fuelAmount", "ratedW", "loadW", "makerHours", "makerTank", "makerLoad", "outageDays", "hoursPerDay", "fuelPrice"]
      .forEach(function (id) { $(id).addEventListener("input", update); $(id).addEventListener("change", update); });
    update();
  });
}
