import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/ru";
import CalendarOverlay from "./extensions/calendarOverlay.jsx";
import ShiftInfoBlock from "./extensions/shiftInfoBlock.jsx";
import OfflineFetchPatch from "./extensions/offline/offlineFetchPatch.jsx";
dayjs.locale("ru");

import { me, connectRealtime, getVapidPublicKey, pushSubscribe, pushTest } from "./api.js";
import Join from "./ui/join.jsx";
import Calendar from "./ui/calendar.jsx";
import Notes from "./ui/notes.jsx";
import { wishesFor, isAgniasBirthday } from "./wishes.js";

function ymd(d) { return dayjs(d).format("YYYY-MM-DD"); }

export default function App() {
  const [auth, setAuth] = useState({ ok: false, loading: true });
  const [selectedDay, setSelectedDay] = useState(ymd(new Date()));
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        await me();
        setAuth({ ok: true, loading: false });
      } catch {
        setAuth({ ok: false, loading: false });
      }
    })();
  }, []);

  useEffect(() => {
    if (!auth.ok) return;
    const socket = connectRealtime(() => setRefreshTick((x) => x + 1));
    return () => socket?.disconnect();
  }, [auth.ok]);

  const today = useMemo(() => ymd(new Date()), []);
  const wishes = useMemo(() => wishesFor(today), [today]);
  const birthday = useMemo(() => isAgniasBirthday(today), [today]);

  async function enableNotifications() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      alert("Push уведомления не поддерживаются на этом устройстве.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      alert("Нужно разрешить уведомления.");
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const publicKey = await getVapidPublicKey();
    if (!publicKey) {
      alert("На сервере не настроены push-ключи (но UI работает).");
      return;
    }

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });

    await pushSubscribe(sub.toJSON());
    alert("Уведомления включены ✅ Можно нажать 'Тест'.");
  }

  async function sendTestNotification() {
    try {
      await pushTest();
      alert("Тест отправлен ✅");
    } catch {
      alert("Не удалось отправить тест.");
    }
  }

  if (auth.loading) return <div className="container">
      
      <OfflineFetchPatch />
<CalendarOverlay />
<div className="card">Загрузка...</div></div>;

  if (!auth.ok) {
    return (
      <div className="container">
        <Join onDone={() => setAuth({ ok: true, loading: false })} />
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <div className="row space">
          <div className="badge">Пожелание Никите: {wishes.nikita}</div>
          <div className="badge">Пожелание Агнии: {wishes.agnia}</div>
        </div>
        {birthday && (
          <div className="hr" />
        )}
        {birthday && (
          <div className="badge" style={{ borderColor: "#E85AA7" }}>
            🎂 Сегодня 23 марта: С ДНЁМ РОЖДЕНИЯ, АГНИЯ!
          </div>
        )}
        <div className="hr" />
        <div className="row" style={{ justifyContent: "center" }}>
          <button className="btn btn-green" onClick={enableNotifications}>Включить уведомления (09:00)</button>
          <button className="btn btn-gray" onClick={sendTestNotification}>Тест уведомления</button>
        </div>
      </div>

      <div style={{ height: 14 }} />

      <Calendar
        key={refreshTick}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
      />

      <div style={{ height: 14 }} />

      <ShiftInfoBlock day={selectedDay} />


      <Notes
        key={selectedDay + ":" + refreshTick}
        day={selectedDay}
      />
    </div>
  );
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}
