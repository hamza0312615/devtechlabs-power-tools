"use strict";
/* Battery bank: series adds voltage (Ah unchanged per string),
   parallel strings add amp-hours (voltage unchanged).
   Series per string S = target volts / each battery volts (must be whole).
   Bank Ah = each Ah x parallel strings P. Energy Wh = bank V x bank Ah
   = total batteries x each V x each Ah. Usable Wh = Wh x depth of discharge. */
function batteryBank(input) {
  var eachV = Number(input.eachVolts), eachAh = Number(input.eachAh);
  var targetV = Number(input.targetVolts), parallel = Number(input.parallel);
  var dod = Number(input.dodPercent) / 100;
  if (!(eachV > 0 && eachAh > 0 && targetV > 0 && parallel >= 1 && dod > 0 && dod <= 1)) return null;
  if (Math.floor(parallel) !== parallel) return null;
  var seriesFloat = targetV / eachV;
  var series = Math.round(seriesFloat);
  if (series < 1 || Math.abs(seriesFloat - series) > 1e-9) {
    return { error: "not-divisible", seriesFloat: seriesFloat };
  }
  var total = series * parallel;
  var bankAh = eachAh * parallel;
  var nominalWh = targetV * bankAh;
  var usableWh = nominalWh * dod;
  return {
    series: series, parallel: parallel, total: total,
    bankVolts: targetV, bankAh: bankAh,
    nominalWh: nominalWh, usableWh: usableWh,
    usableAh: bankAh * dod,
    layout: series + "S" + parallel + "P"
  };
}
if (typeof module !== "undefined" && module.exports) module.exports = { batteryBank: batteryBank };

if (typeof document !== "undefined") {
  var DOD_DEFAULTS = { lifepo4: 80, agm: 50, flooded: 50 };
  function $(id) { return document.getElementById(id); }
  function num(n, dec) {
    var f = Math.pow(10, dec || 0);
    return (Math.round(n * f) / f).toLocaleString("en-US");
  }
  function energy(wh) {
    return num(wh) + " Wh (" + num(wh / 1000, 2) + " kWh)";
  }
  function update() {
    var chem = $("chemistry").value;
    var r = batteryBank({
      eachVolts: $("eachVolts").value, eachAh: $("eachAh").value,
      targetVolts: $("targetVolts").value, parallel: $("parallel").value,
      dodPercent: $("dod").value
    });
    var warn = $("bankWarning");
    if (!r) {
      $("resultBank").textContent = "Enter valid values";
      $("resultSub").textContent = "Parallel strings must be a whole number, 1 or more.";
      warn.textContent = "";
      return;
    }
    if (r.error) {
      $("resultBank").textContent = "No exact series fit";
      $("resultSub").textContent = "Target voltage must be a whole multiple of each battery's voltage.";
      warn.textContent = "A " + num(Number($("targetVolts").value)) + "V bank cannot be built exactly from " +
        num(Number($("eachVolts").value)) + "V batteries in series (" +
        num(r.seriesFloat, 2) + " in series is not a whole battery). " +
        "Pick a target that divides evenly — for 12V batteries that means 12V, 24V, 36V or 48V — " +
        "or use batteries of a different voltage. Never mix voltages to force a fit.";
      return;
    }
    $("resultBank").textContent = num(r.bankVolts) + "V · " + num(r.bankAh) + "Ah";
    $("resultSub").textContent = r.layout + " layout — " + r.series + " in series × " +
      r.parallel + (r.parallel === 1 ? " string" : " parallel strings");
    $("totalBatteries").textContent = num(r.total) + " batteries (" + r.series + " series × " + r.parallel + " parallel)";
    $("seriesEach").textContent = r.series + " × " + num(Number($("eachVolts").value)) + "V in series per string";
    $("nominalEnergy").textContent = energy(r.nominalWh);
    $("usableEnergy").textContent = energy(r.usableWh) + " at " + num(Number($("dod").value)) + "% depth of discharge";
    $("usableAh").textContent = num(r.usableAh, 1) + " Ah usable at " + num(r.bankVolts) + "V";
    var notes = [];
    if (r.parallel >= 4) {
      notes.push("Four or more parallel strings share current unevenly unless cable lengths and take-off points are carefully balanced — many makers limit parallel connections, so check your battery manual before building this.");
    }
    if (chem === "lifepo4" && r.series > 1) {
      notes.push("Many 12V LiFePO4 drop-in batteries are NOT approved for series connection (the internal BMS may not handle the higher voltage). Only wire lithium batteries in series if the maker explicitly allows it for your exact model.");
    }
    if (chem !== "lifepo4" && r.series > 1) {
      notes.push("Series lead-acid strings drift out of balance over time: use identical batteries of the same age, charge fully, and follow the maker's equalization/balancing guidance.");
    }
    warn.textContent = notes.join(" ");
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      s.batteryAh = r.bankAh; s.voltage = r.bankVolts; s.chemistry = chem;
      window.DevTechPower.save(s);
    }
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      if (s.chemistry && DOD_DEFAULTS[s.chemistry] !== undefined) {
        $("chemistry").value = s.chemistry;
        $("dod").value = DOD_DEFAULTS[s.chemistry];
      }
    }
    ["eachVolts", "eachAh", "targetVolts", "parallel", "dod"].forEach(function (id) {
      $(id).addEventListener("input", update); $(id).addEventListener("change", update);
    });
    $("chemistry").addEventListener("change", function () {
      $("dod").value = DOD_DEFAULTS[$("chemistry").value];
      update();
    });
    document.querySelectorAll("[data-bank-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var p = btn.getAttribute("data-bank-preset").split(",");
        $("eachVolts").value = p[0]; $("eachAh").value = p[1];
        $("targetVolts").value = p[2]; $("parallel").value = p[3];
        update();
      });
    });
    update();
  });
}
