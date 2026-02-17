import React, { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { listMonth } from "../api.js";

const RU_MONTHS = [
  "Январь","Февраль","Март","Апрель","Май","Июнь",
  "Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"
];

function ym(d) { return dayjs(d).format("YYYY-MM"); }
function ymd(d) { return dayjs(d).format("YYYY-MM-DD"); }

export default function Calendar({ selectedDay, onSelectDay }) {
  const [cursor, setCursor] = useState(dayjs(selectedDay).startOf("month"));
  const [notesByDay, setNotesByDay] = useState({});
  const touch = useRef({ x: 0, y: 0 });

  const header = useMemo(() => {
    const m = cursor.month();
    const y = cursor.year();
    return `${RU_MONTHS[m]} ${y}`;
  }, [cursor]);

  useEffect(() => {
    (async () => {
      const j = await listMonth(ym(cursor));
      const map = {};
      for (const n of j.notes || []) {
        map[n.day] = true;
      }
      setNotesByDay(map);
    })().catch(() => setNotesByDay({}));
  }, [cursor]);

  const grid = useMemo(() => buildMonthGrid(cursor), [cursor]);

  function prevMonth() { setCursor((c) => c.subtract(1, "month")); }
  function nextMonth() { setCursor((c) => c.add(1, "month")); }

  function onTouchStart(e) {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e) {
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) nextMonth();
      else prevMonth();
    }
  }

  return (
    <div className="card" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="title">{header}</div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 8, marginBottom: 10, textAlign: "center" }}>
        {["пн","вт","ср","чт","пт","сб","вс"].map((d) => (
          <div key={d} className="subtle" style={{ fontSize: 20 }}>{d}</div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 8 }}>
        {grid.map((cell, i) => {
          if (!cell) return <div key={"e"+i} style={{ height: 48 }} />;
          const day = ymd(cell);
          const isSelected = day === selectedDay;
          const dow = cell.day(); // 0 Sun ... 6 Sat
          const isWeekend = dow === 0 || dow === 6;
          const hasNote = !!notesByDay[day];

          return (
            <button
              key={day}
              onClick={() => onSelectDay(day)}
              style={{
                height: 48,
                borderRadius: 16,
                border: isSelected ? "2px solid var(--accent)" : "1px solid var(--line)",
                background: hasNote ? "var(--green)" : "white",
                cursor: "pointer",
                fontSize: 22,
                color: isWeekend ? "var(--red)" : "var(--text)"
              }}
              aria-label={day}
              title={day}
            >
              {cell.date()}
            </button>
          );
        })}
      </div>

      <div className="hr" />
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="btn btn-gray" onClick={prevMonth}>←</button>
        <button className="btn btn-gray" onClick={nextMonth}>→</button>
      </div>

      <div className="subtle" style={{ textAlign: "center", marginTop: 8 }}>
        Свайп влево/вправо — переключение месяцев
      </div>
    </div>
  );
}

function buildMonthGrid(monthStart) {
  const start = monthStart.startOf("month");
  const startDow = (start.day() + 6) % 7; // Mon=0 ... Sun=6
  const daysInMonth = start.daysInMonth();

  const grid = [];
  for (let i = 0; i < startDow; i++) grid.push(null);
  for (let d = 1; d <= daysInMonth; d++) grid.push(start.date(d));
  while (grid.length % 7 !== 0) grid.push(null);
  return grid;
}
