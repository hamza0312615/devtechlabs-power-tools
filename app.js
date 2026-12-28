"use strict";
/* DevTech Labs Power — shared system planner state.
   Values are stored only in this browser (localStorage). Nothing is uploaded. */
(function () {
  var KEY = "devtech-power-system-v1";
  var DEFAULTS = { batteryAh: 100, voltage: 12, loadW: 100, panelW: 200, chemistry: "lifepo4" };

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return Object.assign({}, DEFAULTS);
      var parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULTS, parsed);
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save(state) {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: tools still work */ }
    renderStrip(state);
  }
  function fmt(n, unit) {
    var v = Number(n);
    if (!isFinite(v) || v <= 0) return "—";
    return (Math.round(v * 10) / 10).toLocaleString("en-US") + " " + unit;
  }
  function renderStrip(state) {
    document.querySelectorAll("[data-system-strip]").forEach(function (el) {
      var values = el.querySelector("[data-system-values]");
      if (!values) return;
      values.innerHTML = "";
      [
        ["Battery", fmt(state.batteryAh, "Ah") + " · " + fmt(state.voltage, "V")],
        ["Load", fmt(state.loadW, "W")],
        ["Panels", fmt(state.panelW, "W")]
      ].forEach(function (pair) {
        var pill = document.createElement("span");
        pill.className = "pill";
        pill.textContent = pair[0] + ": " + pair[1];
        values.appendChild(pill);
      });
    });
  }
  function prefill(state) {
    document.querySelectorAll("[data-system]").forEach(function (input) {
      var key = input.getAttribute("data-system");
      if (state[key] !== undefined && state[key] !== null && state[key] !== "") {
        input.value = state[key];
      }
      input.addEventListener("input", function () {
        var next = load();
        var val = input.type === "number" || input.tagName === "SELECT" && !isNaN(Number(input.value))
          ? Number(input.value) : input.value;
        next[key] = val;
        save(next);
      });
      input.addEventListener("change", function () {
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });
  }
  function init() {
    var state = load();
    prefill(state);
    renderStrip(state);
    document.querySelectorAll("[data-system-clear]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        try { window.localStorage.removeItem(KEY); } catch (e) {}
        save(Object.assign({}, DEFAULTS));
      });
    });
  }
  window.DevTechPower = { load: load, save: save, KEY: KEY };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
