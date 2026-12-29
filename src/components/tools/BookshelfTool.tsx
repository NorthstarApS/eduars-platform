import { useState } from "react";
import { uid } from "../../lib/classroom/id";
import type { Book, BookStatus } from "../../lib/classroom/storage";
import { useClassroom } from "../classroom/state";

const COLORS = ["#6945d6", "#1f6b46", "#c45c26", "#392475", "#b8860b", "#3d6f8f"];

function statusLabel(t: ReturnType<typeof useClassroom>["t"], status: BookStatus | undefined) {
  if (status === "loaned") return t.books.loaned;
  if (status === "returned") return t.books.returned;
  return t.books.available;
}

export function BookshelfTool() {
  const { t, cls, state, setState } = useClassroom();
  const classId = cls?.id ?? "";
  const books = classId ? (state.books[classId] ?? []) : [];
  const goal = classId ? (state.bookGoal[classId] ?? 25) : 25;
  const [view, setView] = useState<"shelf" | "list">("shelf");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);
  const pages = books.reduce((s, b) => s + (b.pages || 0), 0);
  const months = Array.from(new Set(books.map((b) => b.month.trim()).filter(Boolean)));
  const loaned = books.filter((b) => b.status === "loaned").length;

  function setBooks(next: Book[]) {
    if (!classId) return;
    setState((s) => ({ ...s, books: { ...s.books, [classId]: next } }));
  }

  function patchBook(id: string, patch: Partial<Book>) {
    setBooks(books.map((book) => (book.id === id ? { ...book, ...patch } : book)));
  }

  if (!cls) {
    return (
      <div className="edu-main">
        <section className="edu-panel edu-empty-clay" style={{ ["--card-tint" as string]: "#fff1c7" }}>
          <img src="/illustrations/books.jpg" alt="" width={140} height={140} />
          <h1>{t.tools.boghylden.name}</h1>
          <p>{t.books.needClass}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="edu-main">
      <div className="edu-panel edu-goal-card">
        <img src="/illustrations/books.jpg" alt="" width={72} height={72} />
        <div>
          <h2>{t.books.goal}</h2>
          <p>
            {books.length} {t.books.ofBooks} · {pages} {t.books.pages.toLowerCase()} · {loaned} {t.books.loaned.toLowerCase()}
          </p>
        </div>
        <div className="edu-goal-bar" aria-hidden="true">
          <div style={{ width: `${Math.min(100, (books.length / Math.max(1, goal)) * 100)}%` }} />
        </div>
        <label>
          {t.books.editGoal}
          <input
            type="number"
            min={1}
            value={goal}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (!Number.isFinite(next) || next < 1) return;
              setState((s) => ({ ...s, bookGoal: { ...s.bookGoal, [classId]: Math.round(next) } }));
            }}
          />
        </label>
      </div>
      <p className="edu-muted">{t.books.loanHint}</p>
      <div className="edu-row" style={{ marginBottom: 12 }}>
        <button className="edu-pill" type="button" aria-pressed={view === "shelf"} onClick={() => setView("shelf")}>
          {t.books.shelf}
        </button>
        <button className="edu-pill" type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
          {t.books.list}
        </button>
        <button className="edu-btn edu-btn-primary" type="button" onClick={() => setOpen(true)}>
          {t.books.addBook}
        </button>
        <button className="edu-btn" type="button" onClick={() => window.print()}>
          {t.print}
        </button>
      </div>
      {cls ? (
        <h1 className="edu-print-title">
          {cls.name} · {t.tools.boghylden.name}
        </h1>
      ) : null}
      {view === "shelf" ? (
        <div className="edu-shelf edu-shelf-stage">
          {books.length === 0 ? (
            <div className="edu-empty-clay edu-shelf-empty">
              <img src="/illustrations/books.jpg" alt="" width={120} height={120} />
              <p className="edu-muted">{t.books.empty}</p>
            </div>
          ) : null}
          {books.map((b, i) => (
            <button
              key={b.id}
              type="button"
              className="edu-spine"
              data-status={b.status ?? "available"}
              style={{ background: b.color || COLORS[i % COLORS.length], height: 140 + (b.pages % 50) }}
              onClick={() => setEditing(b)}
            >
              {b.title}
              <span className="edu-spine-status">{statusLabel(t, b.status)}</span>
            </button>
          ))}
          {months.map((month) => (
            <figure key={month} className="edu-shelf-plant">
              <img src="/illustrations/books.jpg" alt="" width={72} height={72} />
              <figcaption>
                {t.books.plants}: {month}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <ul>
          {books.length === 0 ? <p className="edu-muted">{t.books.empty}</p> : null}
          {books.map((b) => (
            <li key={b.id} className="edu-book-loan-row">
              {b.title} — {b.author} · {b.pages} · {b.reader} · {b.month} · {statusLabel(t, b.status)}
              {b.status === "loaned" && b.borrower ? ` · ${b.borrower}` : ""}
              <button type="button" onClick={() => setEditing(b)}>
                {t.books.edit}
              </button>
              {b.status !== "loaned" ? (
                <button type="button" onClick={() => patchBook(b.id, { status: "loaned", borrower: b.borrower || b.reader })}>
                  {t.books.markLoaned}
                </button>
              ) : (
                <button type="button" onClick={() => patchBook(b.id, { status: "returned" })}>
                  {t.books.markReturned}
                </button>
              )}
              {b.status !== "available" ? (
                <button type="button" onClick={() => patchBook(b.id, { status: "available", borrower: "" })}>
                  {t.books.markAvailable}
                </button>
              ) : null}
              <button type="button" onClick={() => setBooks(books.filter((x) => x.id !== b.id))}>
                {t.delete}
              </button>
            </li>
          ))}
        </ul>
      )}
      {months.length ? <p className="edu-muted">{t.books.plantsHint}</p> : null}
      {open || editing ? (
        <BookForm
          t={t}
          initial={editing}
          onClose={() => {
            setOpen(false);
            setEditing(null);
          }}
          onSave={(book) => {
            setBooks(editing ? books.map((b) => (b.id === editing.id ? book : b)) : [...books, book]);
            setOpen(false);
            setEditing(null);
          }}
          onDelete={
            editing
              ? () => {
                  setBooks(books.filter((b) => b.id !== editing.id));
                  setEditing(null);
                }
              : undefined
          }
        />
      ) : null}
    </div>
  );
}

function BookForm({
  t,
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  t: ReturnType<typeof useClassroom>["t"];
  initial: Book | null;
  onClose: () => void;
  onSave: (b: Book) => void;
  onDelete?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [author, setAuthor] = useState(initial?.author ?? "");
  const [pages, setPages] = useState(initial?.pages ?? 0);
  const [reader, setReader] = useState(initial?.reader ?? "");
  const [month, setMonth] = useState(initial?.month ?? "");
  const [status, setStatus] = useState<BookStatus>(initial?.status ?? "available");
  const [borrower, setBorrower] = useState(initial?.borrower ?? "");
  return (
    <form
      className="edu-panel"
      style={{ marginTop: 16 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        onSave({
          id: initial?.id ?? uid("book"),
          title: title.trim(),
          author,
          pages: Number.isFinite(pages) && pages >= 0 ? pages : 0,
          reader,
          month,
          color: initial?.color ?? COLORS[title.length % COLORS.length],
          status,
          borrower: status === "loaned" ? borrower || reader : borrower,
        });
      }}
    >
      <label className="edu-field">
        {t.books.title}
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <label className="edu-field">
        {t.books.author}
        <input value={author} onChange={(e) => setAuthor(e.target.value)} />
      </label>
      <label className="edu-field">
        {t.books.pages}
        <input type="number" min={0} value={pages} onChange={(e) => setPages(Number(e.target.value))} />
      </label>
      <label className="edu-field">
        {t.books.reader}
        <input value={reader} onChange={(e) => setReader(e.target.value)} />
      </label>
      <label className="edu-field">
        {t.books.month}
        <input value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>
      <label className="edu-field">
        {t.books.status}
        <select value={status} onChange={(e) => setStatus(e.target.value as BookStatus)}>
          <option value="available">{t.books.available}</option>
          <option value="loaned">{t.books.loaned}</option>
          <option value="returned">{t.books.returned}</option>
        </select>
      </label>
      <label className="edu-field">
        {t.books.borrower}
        <input value={borrower} onChange={(e) => setBorrower(e.target.value)} />
      </label>
      <div className="edu-row">
        <button className="edu-btn edu-btn-primary" type="submit">
          {t.save}
        </button>
        <button className="edu-btn" type="button" onClick={onClose}>
          {t.cancel}
        </button>
        {onDelete ? (
          <button className="edu-btn" type="button" onClick={onDelete}>
            {t.delete}
          </button>
        ) : null}
      </div>
    </form>
  );
}
