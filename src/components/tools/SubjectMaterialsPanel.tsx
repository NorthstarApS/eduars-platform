import { useState } from "react";
import { uid } from "../../lib/classroom/id";
import type { SubjectMaterial, SubjectMaterialRoom } from "../../lib/classroom/storage";
import { useClassroom } from "../classroom/state";

export function SubjectMaterialsPanel({ room }: { room: SubjectMaterialRoom }) {
  const { t, state, setState } = useClassroom();
  const materials = state.subjectMaterials?.[room] ?? [];
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  function write(next: SubjectMaterial[]) {
    setState((s) => ({
      ...s,
      subjectMaterials: { ...(s.subjectMaterials ?? {}), [room]: next },
    }));
  }

  function resetForm() {
    setTitle("");
    setBody("");
    setEditingId(null);
  }

  function saveMaterial() {
    const trimmed = title.trim();
    if (!trimmed) return;
    const now = Date.now();
    if (editingId) {
      write(
        materials.map((item) =>
          item.id === editingId ? { ...item, title: trimmed, body: body.trim(), updatedAt: now } : item,
        ),
      );
    } else {
      write([
        ...materials,
        { id: uid("mat"), title: trimmed, body: body.trim(), createdAt: now, updatedAt: now },
      ]);
    }
    resetForm();
  }

  return (
    <section className="edu-panel edu-subject-materials">
      <h2>{t.subjects.ownMaterials}</h2>
      <p className="edu-muted">{t.subjects.ownMaterialsLead}</p>
      <p className="edu-muted">{t.subjects.cannedStay}</p>
      <form
        className="edu-subject-material-form"
        onSubmit={(e) => {
          e.preventDefault();
          saveMaterial();
        }}
      >
        <label className="edu-field">
          {t.subjects.materialTitle}
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label className="edu-field">
          {t.subjects.materialBody}
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <div className="edu-row">
          <button className="edu-btn edu-btn-primary" type="submit">
            {editingId ? t.subjects.saveMaterial : t.subjects.addMaterial}
          </button>
          {editingId ? (
            <button className="edu-btn" type="button" onClick={resetForm}>
              {t.cancel}
            </button>
          ) : null}
        </div>
      </form>
      {materials.length === 0 ? <p className="edu-muted">{t.subjects.emptyMaterials}</p> : null}
      <ul className="edu-subject-material-list">
        {materials.map((item) => (
          <li key={item.id} className="edu-subject-material-item">
            <button
              type="button"
              className="edu-btn edu-btn-quiet"
              onClick={() => setOpenId((current) => (current === item.id ? null : item.id))}
            >
              {item.title}
            </button>
            {openId === item.id || editingId === item.id ? <p>{item.body || t.subjects.materialBodyEmpty}</p> : null}
            <div className="edu-row">
              <button
                className="edu-btn"
                type="button"
                onClick={() => {
                  setEditingId(item.id);
                  setTitle(item.title);
                  setBody(item.body);
                  setOpenId(item.id);
                }}
              >
                {t.subjects.editMaterial}
              </button>
              <button
                className="edu-btn"
                type="button"
                onClick={() => {
                  write(materials.filter((entry) => entry.id !== item.id));
                  if (editingId === item.id) resetForm();
                  if (openId === item.id) setOpenId(null);
                }}
              >
                {t.delete}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p className="edu-muted">{t.subjects.materialSaved}</p>
    </section>
  );
}
