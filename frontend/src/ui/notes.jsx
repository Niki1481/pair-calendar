import React, { useEffect, useMemo, useState } from "react";
import {
  attachPhoto,
  createNote,
  deleteNote,
  listDay,
  moveNote,
  updateNote,
  uploadPhoto
} from "../api.js";

export default function Notes({ day }) {
  const [notes, setNotes] = useState([]);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [author, setAuthor] = useState(localStorage.getItem("pc_name") || "nikita");

  const [editingId, setEditingId] = useState(null);
  const isEditing = useMemo(() => !!editingId, [editingId]);

  useEffect(() => {
    setShowForm(false);
    setEditingId(null);
    setTitle("");
    setDescription("");
    setAuthor(localStorage.getItem("pc_name") || "nikita");

    (async () => {
      const j = await listDay(day);
      setNotes(j.notes || []);
    })().catch(() => setNotes([]));
  }, [day]);

  async function reload() {
    const j = await listDay(day);
    setNotes(j.notes || []);
  }

  function openAdd() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setAuthor(localStorage.getItem("pc_name") || "nikita");
    setShowForm(true);
  }

  function openEdit(n) {
    setEditingId(n.id);
    setTitle(n.title || "");
    setDescription(n.description || "");
    setAuthor(n.author || (localStorage.getItem("pc_name") || "nikita"));
    setShowForm(true);
  }

  async function save() {
    if (!showForm) return;

    if (isEditing) {
      await updateNote(editingId, { title, description });
    } else {
      await createNote({ day, title, description, author });
    }
    await reload();
    setShowForm(false);
    setEditingId(null);
    setTitle("");
    setDescription("");
  }

  async function remove(id) {
    await deleteNote(id);
    await reload();
  }

  async function move(id, dir) {
    await moveNote(id, dir);
    await reload();
  }

  async function addPhotoToNote(id, file) {
    const up = await uploadPhoto(file);
    await attachPhoto(id, up.path);
    await reload();
  }

  return (
    <div className="card">
      <div className="row space">
        <div className="subtle" style={{ fontSize: 26 }}>Заметки на {day}</div>
        <button className="btn btn-green" onClick={openAdd}>Добавить заметку</button>
      </div>

      {showForm && (
        <>
          <div className="hr" />
          <div className="subtle" style={{ fontSize: 22 }}>
            {isEditing ? "Редактирование" : "Новая заметка"}
          </div>
          <div style={{ height: 10 }} />
          <div className="row">
            <div style={{ flex: 1, minWidth: 240 }}>
              <div className="subtle">Заголовок</div>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="" />
            </div>
            <div style={{ flex: 1, minWidth: 240 }}>
              <div className="subtle">Автор</div>
              <select className="select" value={author} onChange={(e) => setAuthor(e.target.value)} disabled={isEditing}>
                <option value="nikita">Никита</option>
                <option value="agnia">Агния</option>
              </select>
              <small>Цвет: Никита — синий, Агния — розовый</small>
            </div>
          </div>
          <div style={{ height: 10 }} />
          <div>
            <div className="subtle">Описание</div>
            <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="" />
          </div>

          <div style={{ height: 12 }} />

          <div className="row" style={{ justifyContent: "center" }}>
            <label className="btn btn-gray" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              Добавить фотографию
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!isEditing) {
                    alert("Сначала нажмите 'Сохранить', затем добавьте фото к заметке из списка.");
                    return;
                  }
                  await addPhotoToNote(editingId, file);
                }}
              />
            </label>

            <button className="btn btn-green" onClick={save}>Сохранить</button>
            <button className="btn btn-red" onClick={() => { setShowForm(false); setEditingId(null); }}>Удалить</button>
          </div>
        </>
      )}

      <div className="hr" />

      {notes.length === 0 ? (
        <div className="subtle" style={{ textAlign: "center" }}>
          Пока пусто. Добавьте первую заметку.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {notes.map((n, idx) => (
            <div key={n.id} className="note">
              <div className="row space">
                <h3 className="noteTitle">{n.title || "(без заголовка)"}</h3>
                <span className={`pill ${n.author === "agnia" ? "pill-pink" : "pill-blue"}`}>
                  {n.author === "agnia" ? "Агния" : "Никита"}
                </span>
              </div>
              <p className="noteDesc">{n.description || ""}</p>

              {n.photo_path && (
                <div style={{ marginTop: 10 }}>
                  <img src={n.photo_path} alt="" style={{ width: "100%", borderRadius: 16, border: "1px solid var(--line)" }} />
                </div>
              )}

              <div className="noteMeta">
                <button className="btn btn-gray" onClick={() => openEdit(n)}>Редактировать</button>
                <button className="btn btn-red" onClick={() => remove(n.id)}>Удалить</button>

                <button className="btn btn-gray" onClick={() => move(n.id, "up")} title="Переместить вверх">⬆️</button>
                <button className="btn btn-gray" onClick={() => move(n.id, "down")} title="Переместить вниз">⬇️</button>

                <label className="btn btn-gray" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  Добавить фотографию
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      await addPhotoToNote(n.id, file);
                    }}
                  />
                </label>
              </div>

              <small>Порядок: {idx + 1}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
