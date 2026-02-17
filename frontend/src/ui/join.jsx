import React, { useState } from "react";
import { joinPair } from "../api.js";

export default function Join({ onDone }) {
  const [code, setCode] = useState(new URLSearchParams(window.location.hash.split("?")[1] || "").get("code") || "");
  const [name, setName] = useState("nikita");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    try {
      const j = await joinPair(code.trim(), name);
      localStorage.setItem("pc_token", j.token);
      localStorage.setItem("pc_name", j.name);
      onDone?.();
    } catch {
      alert("Не удалось войти. Проверьте invite code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <div className="title">Календарь для двоих</div>
      <div className="subtle" style={{ textAlign: "center" }}>
        Введите invite code пары и выберите, кто вы.
      </div>
      <div className="hr" />
      <div className="row">
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="subtle">Invite code</div>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="" />
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="subtle">Автор</div>
          <select className="select" value={name} onChange={(e) => setName(e.target.value)}>
            <option value="nikita">Никита</option>
            <option value="agnia">Агния</option>
          </select>
        </div>
      </div>
      <div className="hr" />
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="btn btn-green" onClick={submit} disabled={loading}>
          {loading ? "Подключаю..." : "Войти"}
        </button>
      </div>
    </div>
  );
}
