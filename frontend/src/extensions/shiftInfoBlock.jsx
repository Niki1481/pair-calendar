// shiftInfoBlock.jsx
// Small UI block above Notes, uses existing base classes.

import React, { useMemo } from "react";
import { shiftLabel } from "./shiftCalculator.js";

export default function ShiftInfoBlock({ day }) {
  const label = useMemo(() => shiftLabel(day), [day]);
  if (!label) return null;

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="row" style={{ justifyContent: "center" }}>
        <div className="badge">{label}</div>
      </div>
    </div>
  );
}
