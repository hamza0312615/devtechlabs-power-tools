"use strict";
/* Solar charge controller sizing.
   MPPT output current (A) = array watts / nominal battery volts.
   Design current = nominal x (1 + margin). Recommended = next standard size.
   Cold string Voc = series x panel Voc x (1 + coeff/100 x (Tmin - 25)),
   coeff is negative (e.g. -0.30 %/C), so cold raises Voc.
   Array Isc = parallel strings x panel Isc. PWM size = Isc x (1 + margin).
   Charge rate C = recommended amps / battery Ah. */
var STANDARD_AMPS = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100, 120, 150, 200, 250];
var STANDARD_PV_VOLTS = [75, 100, 150, 200, 250];
function nextStandard(value, ladder) {
  for (var i = 0; i < ladder.length; i++) if (ladder[i] >= value) return ladder[i];
  return null;
}
function chargeController(input) {
  var arrayW = Number(input.arrayWatts), battV = Number(input.batteryVolts);
  var margin = Number(input.marginPercent) / 100;
  var voc = Number(input.panelVoc), series = Number(input.series);
  var isc = Number(input.panelIsc), parallel = Number(input.parallel);
  var coeff = Number(input.coeffPercent), tmin = Number(input.minTempC);
  var battAh = Number(input.batteryAh);
  if (!(arrayW > 0 && battV > 0 && margin >= 0 && margin <= 1)) return null;
  if (!(voc > 0 && series >= 1 && Math.floor(series) === series)) return null;
  if (!(isc > 0 && parallel >= 1 && Math.floor(parallel) === parallel)) return null;
  if (!(coeff <= 0 && coeff >= -1 && tmin >= -60 && tmin <= 40)) return null;
  var nominalA = arrayW / battV;
  var designA = nominalA * (1 + margin);
  var recommendedA = nextStandard(designA, STANDARD_AMPS);
  var stringVoc = series * voc;
  var coldVoc = stringVoc * (1 + (coeff / 100) * (tmin - 25));
  var pvVolts = nextStandard(coldVoc + 0.001, STANDARD_PV_VOLTS);
  var arrayIsc = parallel * isc;
  var pwmDesignA = arrayIsc * (1 + margin);
  return {
    nominalA: nominalA, designA: designA, recommendedA: recommendedA,
    stringVoc: stringVoc, coldVoc: coldVoc, pvVolts: pvVolts,
    arrayIsc: arrayIsc, pwmDesignA: pwmDesignA,
    pwmRecommendedA: nextStandard(pwmDesignA, STANDARD_AMPS),
    chargeRateC: (recommendedA && battAh > 0) ? recommendedA / battAh : null,
    nominalRateC: battAh > 0 ? nominalA / battAh : null
  };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { chargeController: chargeController, nextStandard: nextStandard };
}
if (typeof document !== "undefined") {
  function $(id) { return document.getElementById(id); }
  function num(n, dec) {
    var f = Math.pow(10, dec || 0);
    return (Math.round(n * f) / f).toLocaleString("en-US");
  }
  function update() {
    var r = chargeController({
      arrayWatts: $("arrayWatts").value, batteryVolts: $("batteryVolts").value,
      marginPercent: $("margin").value, panelVoc: $("panelVoc").value,
      series: $("series").value, panelIsc: $("panelIsc").value,
      parallel: $("parallel").value, coeffPercent: $("coeff").value,
      minTempC: $("minTemp").value, batteryAh: $("batteryAh").value
    });
    var warn = $("controllerWarning");
    if (!r) {
      $("resultAmps").textContent = "Enter valid values";
      $("resultSub").textContent = "Series and parallel must be whole numbers; coefficient is 0 to -1 %/°C.";
      warn.textContent = "";
      return;
    }
    if (r.recommendedA) {
      $("resultAmps").textContent = r.recommendedA + "A MPPT";
      $("resultSub").textContent = "design current " + num(r.designA, 1) + "A with margin · nominal " + num(r.nominalA, 1) + "A";
    } else {
      $("resultAmps").textContent = "Over 250A — split the array";
      $("resultSub").textContent = "design current " + num(r.designA, 1) + "A exceeds common single-controller sizes; use two controllers or a higher battery voltage.";
    }
    $("nominalA").textContent = num(r.nominalA, 1) + "A";
    $("designA").textContent = num(r.designA, 1) + "A";
    $("coldVoc").textContent = num(r.coldVoc, 1) + "V (string " + num(r.stringVoc, 1) + "V at 25°C)";
    $("pvVolts").textContent = r.pvVolts ? ("at least " + r.pvVolts + "V class") : "over 250V — fewer panels in series";
    $("arrayIsc").textContent = num(r.arrayIsc, 1) + "A — controller PV Isc limit must exceed this";
    $("pwmSize").textContent = r.pwmRecommendedA ? (r.pwmRecommendedA + "A PWM (design " + num(r.pwmDesignA, 1) + "A)") : "over 250A";
    $("chargeRate").textContent = r.chargeRateC === null ? "Enter battery Ah" :
      num(r.chargeRateC, 2) + "C at full controller output (" + num(r.nominalRateC, 2) + "C nominal)";
    var notes = [];
    if (r.pvVolts && r.coldVoc > 0.9 * r.pvVolts) notes.push("Cold Voc is within 10% of the " + r.pvVolts + "V class limit — consider the next voltage class for margin on colder mornings.");
    if (r.chargeRateC !== null && r.chargeRateC > 0.5) notes.push("Full controller output is over 0.5C for this bank — check your battery maker's maximum charge current and set a charge limit if needed.");
    if (Number($("batteryVolts").value) === 12 && Number($("arrayWatts").value) >= 800) notes.push("800W+ on 12V needs a very large controller; a 24V or 48V bank halves or quarters the amps for the same array.");
    warn.textContent = notes.join(" ");
  }
  ["arrayWatts", "batteryVolts", "margin", "panelVoc", "series", "panelIsc", "parallel", "coeff", "minTemp", "batteryAh"].forEach(function (id) {
    var el = $(id);
    if (el) { el.addEventListener("input", update); el.addEventListener("change", update); }
  });
  document.querySelectorAll("[data-array-w]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $("arrayWatts").value = btn.getAttribute("data-array-w");
      update();
    });
  });
  update();
}
