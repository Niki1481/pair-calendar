// calendarOverlay.jsx
// Non-invasive DOM overlay:
// Finds calendar date buttons by aria-label="YYYY-MM-DD" (already exists in base code)
// Adds/removes .overlay-grey based on shiftCalculator.

import { useEffect } from "react";
import { calcShift } from "./shiftCalculator.js";
import "./shift-overlay.css";

function applyOverlayOnce(root = document) {
  const buttons = root.querySelectorAll('button[aria-label]');
  buttons.forEach((btn) => {
    const day = btn.getAttribute("aria-label") || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;

    const shift = calcShift(day);
    if (shift === "day" || shift === "night") {
      btn.classList.add("overlay-grey");
    } else {
      btn.classList.remove("overlay-grey");
    }
  });
}

export default function CalendarOverlay() {
  useEffect(() => {
    applyOverlayOnce(document);

    const obs = new MutationObserver(() => {
      applyOverlayOnce(document);
    });

    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-label", "style"]
    });

    return () => obs.disconnect();
  }, []);

  return null;
}
