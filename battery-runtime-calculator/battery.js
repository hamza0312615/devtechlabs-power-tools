"use strict";
/* Battery runtime: usable Wh = Ah x V x depth-of-discharge x inverter efficiency.
   Optional Peukert correction for lead-acid (rated at the 20-hour rate):
   full-discharge hours t = 20 x (Ah / (I x 20))^k, runtime = t x DoD. */
function batteryRuntime(input) {
  var ah = Number(input.ah), volts = Number(input.volts), loadW = Number(input.loadW);
  var dod = Number(input.dodPercent) / 100, eff = Number(input.efficiencyPercent) / 100;
  var peukert = Number(input.peukert || 0);
  if (!(ah > 0 && volts > 0 && loadW > 0 && dod > 0 && dod <= 1 && eff > 0 && eff <= 1)) return null;
  var nominalWh = ah * volts;
  var dcCurrent = loadW / eff / volts;
  var hours, usableWh;
  if (peukert > 1) {
    var fullHours = 20 * Math.pow(ah / (dcCurrent * 20), peukert);
    hours = fullHours * dod;
    usableWh = loadW * hours;
  } else {
    usableWh = nominalWh * dod * eff;
    hours = usableWh / loadW;
  }
  return { hours: hours, usableWh: usableWh, nominalWh: nominalWh, dcCurrent: dcCurrent };
}
if (typeof module !== "undefined" && module.exports) module.exports = { batteryRuntime: batteryRuntime };

if (typeof document !== "undefined") {
  var DOD_DEFAULTS = { lifepo4: 80, agm: 50, flooded: 50 };
  function $(id) { return document.getElementById(id); }
  function fmtHours(h) {
    if (h < 1) return Math.round(h * 60) + " minutes";
    if (h < 48) return (Math.round(h * 10) / 10).toLocaleString("en-US") + " hours";
    return (Math.round(h / 24 * 10) / 10).toLocaleString("en-US") + " days (" + Math.round(h).toLocaleString("en-US") + " hours)";
  }
  function update() {
    var chem = $("chemistry").value;
    var usePeukert = $("peukertToggle").checked && chem !== "lifepo4";
    $("peukertField").style.display = chem === "lifepo4" ? "none" : "";
    var r = batteryRuntime({
      ah: $("ah").value, volts: $("volts").value, loadW: $("load").value,
      dodPercent: $("dod").value, efficiencyPercent: $("efficiency").value,
      peukert: usePeukert ? $("peukert").value : 0
    });
    if (!r) { $("resultHours").textContent = "Enter valid values"; return; }
    $("resultHours").textContent = fmtHours(r.hours);
    $("resultSub").textContent = "of continuous runtime at " + Number($("load").value).toLocaleString("en-US") + " W";
    $("usableWh").textContent = Math.round(r.usableWh).toLocaleString("en-US") + " Wh";
    $("nominalWh").textContent = Math.round(r.nominalWh).toLocaleString("en-US") + " Wh";
    $("dcCurrent").textContent = (Math.round(r.dcCurrent * 10) / 10).toLocaleString("en-US") + " A";
    $("perDay").textContent = (Math.round(r.hours / 24 * 100) / 100).toLocaleString("en-US") + " days";
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      s.batteryAh = Number($("ah").value); s.voltage = Number($("volts").value);
      s.loadW = Number($("load").value); s.chemistry = chem;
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
    ["ah", "volts", "load", "dod", "efficiency", "peukert", "peukertToggle"].forEach(function (id) {
      $(id).addEventListener("input", update); $(id).addEventListener("change", update);
    });
    $("chemistry").addEventListener("change", function () {
      $("dod").value = DOD_DEFAULTS[$("chemistry").value];
      update();
    });
    document.querySelectorAll("[data-preset-watts]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("load").value = btn.getAttribute("data-preset-watts");
        $("load").dispatchEvent(new Event("input", { bubbles: true }));
        update();
      });
    });

    /* Duty-cycle estimator: average watts = running watts x duty cycle. */
    function dutyUpdate() {
      var w = Number($("dutyWatts").value), pct = Number($("dutyPercent").value);
      if (!(w > 0 && pct > 0 && pct <= 100)) {
        $("dutyResult").textContent = "Enter running watts and a duty cycle between 1% and 100%.";
        return null;
      }
      var avg = Math.round(w * pct / 100 * 10) / 10;
      $("dutyResult").textContent = w + " W × " + pct + "% of the time = " + avg +
        " W average (" + Math.round(avg * 24).toLocaleString("en-US") + " Wh per day).";
      $("dutyApply").textContent = "Use " + avg + " W as my load";
      return avg;
    }
    ["dutyWatts", "dutyPercent"].forEach(function (id) {
      $(id).addEventListener("input", dutyUpdate);
    });
    $("dutyApply").addEventListener("click", function () {
      var avg = dutyUpdate();
      if (avg === null) return;
      $("load").value = avg;
      $("load").dispatchEvent(new Event("input", { bubbles: true }));
      update();
    });
    dutyUpdate();
    update();
  });
}
