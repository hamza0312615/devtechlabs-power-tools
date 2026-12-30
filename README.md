# DevTech Labs Power — power.devtechlabs.xyz

Premium static tool website: connected off-grid power sizing calculators
(battery runtime, solar charging time, inverter size) for RV / van / cabin /
home-backup users. Built 28 December 2026. Files only — deployment is handled by
the coordinator (no deploy/GitHub/DNS/Search Console steps done here).

## Structure

```
index.html                                      Homepage
styles.css                                      Shared design system (navy + amber)
app.js                                          Shared system planner (localStorage)
favicon.svg
battery-runtime-calculator/index.html + battery.js
solar-panel-charging-time-calculator/index.html + solar.js
inverter-size-calculator/index.html + inverter.js
about/ contact/ privacy-policy/ terms/          Trust/legal pages
404.html  robots.txt  sitemap.xml  vercel.json  (cleanUrls + trailingSlash)
```

Clean URLs are folder/index.html. No external fonts, CDNs, images or trackers;
inline SVG icons only. Each tool's JS is a separate deferred file and exports
its pure calculation function for Node testing (`module.exports` guard).

## Differentiator: connected system planner

`app.js` stores `{batteryAh, voltage, loadW, panelW, chemistry}` in
localStorage (`devtech-power-system-v1`) and pre-fills inputs marked
`data-system="..."` across all three tools, with a "Your system" strip on each
page. Data never leaves the browser; homepage has a reset button.

## Formulas

- Battery runtime: `hours = Ah × V × DoD × inverter eff ÷ load W`
  (DoD defaults 80% LiFePO4, 50% AGM/flooded; optional Peukert correction
  `t = 20 × (Ah/(I×20))^k`, runtime = t × DoD, lead-acid only).
- Solar charging: `days = (Ah × V × % recharge) ÷ (panel W × peak sun hours × system eff)`.
- Inverter: `recommended = Σ(watts×qty) × (1+margin)` rounded up to standard
  sizes; peak surge = running + largest single surge extra (one motor starts);
  battery amps = watts ÷ (V × eff) at 12/24/48V.

Every tool page: how-to, formula, 3 worked examples, reference table generated
from the formula, common mistakes, 6 FAQs (JSON-LD matches visible text),
sources for constants, safety disclaimer. Peak-sun-hours table is labelled as
typical estimates with NREL PVWatts cited/linked.

## Verify

```bash
for f in app.js battery-runtime-calculator/battery.js \
         solar-panel-charging-time-calculator/solar.js \
         inverter-size-calculator/inverter.js; do node --check "$f"; done
```

Spot checks (expected → actual verified at build):
- Battery 100Ah/12V/LiFePO4 80% DoD/100W/90% → 8.64h, 864Wh usable.
- Solar 100Ah/12V/50% recharge/200W/5 PSH/75% → 0.8 days, 750Wh/day.
- Inverter fridge90(450 surge)+lights40+TV110+laptop90, 25% margin →
  330W running, 690W peak, 500W recommended.

## Notes for coordinator

- Canonical/OG URLs assume `https://power.devtechlabs.xyz/`.
- No ads, no affiliate links, no analytics — add later per AdSense gate.
- Last-updated date on pages: 28 December 2026.
