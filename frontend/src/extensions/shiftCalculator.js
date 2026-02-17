// shiftCalculator.js
// CRITICAL: pure module, no side effects.
// Cycle: Day → Night → Off → Off → Off → repeat
// Start: 2026-02-13 = Day

const START = "2026-02-13"; // Day
const CYCLE = ["day", "night", null, null, null];

function toUtcMidnightMs(ymd) {
  // ymd: "YYYY-MM-DD"
  const [y, m, d] = ymd.split("-").map(Number);
  // Use UTC to avoid timezone drift
  return Date.UTC(y, m - 1, d, 0, 0, 0, 0);
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

/**
 * @param {string} ymd - "YYYY-MM-DD"
 * @returns {"day"|"night"|null}
 */
export function calcShift(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;

  const diffDays = Math.round((toUtcMidnightMs(ymd) - toUtcMidnightMs(START)) / 86400000);
  const idx = mod(diffDays, CYCLE.length);
  return CYCLE[idx];
}

/**
 * @param {string} ymd - "YYYY-MM-DD"
 * @returns {string|null} display text for UI
 */
export function shiftLabel(ymd) {
  const s = calcShift(ymd);
  if (s === "day") return "День";
  if (s === "night") return "Ночь";
  return null;
}
