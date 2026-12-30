"use strict";
/* Solar charging time:
   energy needed (Wh) = Ah x V x fraction to recharge
   daily solar yield (Wh) = panel W x peak sun hours x system efficiency
   days = energy needed / daily yield */
function solarChargeTime(input) {
  var ah = Number(input.ah), volts = Number(input.volts);
  var recharge = Number(input.rechargePercent) / 100;
  var panelW = Number(input.panelW), psh = Number(input.peakSunHours);
  var eff = Number(input.efficiencyPercent) / 100;
  if (!(ah > 0 && volts > 0 && recharge > 0 && recharge <= 1 && panelW > 0 && psh > 0 && eff > 0 && eff <= 1)) return null;
  var energyWh = ah * volts * recharge;
  var dailyWh = panelW * psh * eff;
  return {
    energyWh: energyWh, dailyWh: dailyWh,
    days: energyWh / dailyWh,
    peakSunHoursNeeded: energyWh / (panelW * eff),
    panelWForOneDay: energyWh / (psh * eff)
  };
}
if (typeof module !== "undefined" && module.exports) module.exports = { solarChargeTime: solarChargeTime };

if (typeof document !== "undefined") {
  function $(id) { return document.getElementById(id); }
  function update() {
    var r = solarChargeTime({
      ah: $("ah").value, volts: $("volts").value, rechargePercent: $("recharge").value,
      panelW: $("panel").value, peakSunHours: $("psh").value, efficiencyPercent: $("efficiency").value
    });
    if (!r) { $("resultDays").textContent = "Enter valid values"; return; }
    var days = Math.round(r.days * 10) / 10;
    $("resultDays").textContent = days.toLocaleString("en-US") + (days === 1 ? " day" : " days");
    $("resultSub").textContent = "of typical sun to replace " + $("recharge").value + "% of this battery";
    $("energyWh").textContent = Math.round(r.energyWh).toLocaleString("en-US") + " Wh";
    $("dailyWh").textContent = Math.round(r.dailyWh).toLocaleString("en-US") + " Wh/day";
    var volts = Number($("volts").value);
    if ($("dailyAh") && volts > 0) $("dailyAh").textContent = (Math.round(r.dailyWh / volts * 10) / 10).toLocaleString("en-US") + " Ah/day at " + volts + "V";
    if ($("monthlyKwh")) $("monthlyKwh").textContent = (Math.round(r.dailyWh * 30 / 100) / 10).toLocaleString("en-US") + " kWh";
    $("pshNeeded").textContent = (Math.round(r.peakSunHoursNeeded * 10) / 10).toLocaleString("en-US") + " peak sun hours";
    $("panelOneDay").textContent = Math.round(r.panelWForOneDay).toLocaleString("en-US") + " W";
    if (window.DevTechPower) {
      var s = window.DevTechPower.load();
      s.batteryAh = Number($("ah").value); s.voltage = Number($("volts").value);
      s.panelW = Number($("panel").value);
      window.DevTechPower.save(s);
    }
  }
  document.addEventListener("DOMContentLoaded", function () {
    ["ah", "volts", "recharge", "panel", "psh", "efficiency"].forEach(function (id) {
      $(id).addEventListener("input", update); $(id).addEventListener("change", update);
    });
    document.querySelectorAll("[data-psh]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("psh").value = btn.getAttribute("data-psh");
        update();
      });
    });
    update();
  });
}
