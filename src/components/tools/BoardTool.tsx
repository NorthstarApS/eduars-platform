import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { NumioFrame, type NumioFrameHandle } from "./NumioFrame";
import { overlayInstanceId, readOverlayRecord, writeOverlayRecord, type NumioStoredRecord } from "../../lib/classroom/numio-host";
import { uid } from "../../lib/classroom/id";
import { formatMs, remainingFromEnd } from "../../lib/classroom/timer";
import { blankBoard, type BoardRecord, type BoardWidget, type BoardWidgetType } from "../../lib/classroom/storage";
import { toolById, type ToolId } from "../../lib/classroom/registry";
import { NoiseMeter } from "../classroom/NoiseMeter";
import { useClassroom } from "../classroom/state";
import { Die } from "./StudioExtras";
import { CoreTool } from "./CoreTool";
import { canvasFor, clampWidget, placeWidget, reflowWidgets } from "../../lib/classroom/board-layout";

const TYPES: BoardWidgetType[] = [
  "heading",
  "text",
  "checklist",
  "timer",
  "clock",
  "image",
  "file",
  "video",
  "traffic",
  "noise",
  "dice",
  "talk",
  "draw",
  "numio",
  "schedule",
];

const OVERLAYS: Array<ToolId | "numio"> = ["tidstager", "brainbreak", "grupper", "klassequiz", "numio", "lydmaaler", "trafiklys", "terninger"];

const PALETTE_CATS = {
  text: ["heading", "text", "checklist", "talk", "draw"] as BoardWidgetType[],
  time: ["timer", "clock", "schedule"] as BoardWidgetType[],
  media: ["image", "file", "video"] as BoardWidgetType[],
  class: ["traffic", "noise", "dice", "numio"] as BoardWidgetType[],
};

const FAV_KEY = "eduars.board.widgetFavs";
const RECENT_KEY = "eduars.board.widgetRecent";

function readWidgetList(key: string): BoardWidgetType[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is BoardWidgetType => TYPES.includes(item as BoardWidgetType));
  } catch {
    return [];
  }
}

function stackWidgetsForMobile(widgets: BoardWidget[], width: number): BoardWidget[] {
  const colW = Math.max(240, width - 28);
  let y = 16;
  return widgets
    .slice()
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((widget) => {
      const h = Math.max(widget.type === "heading" ? 96 : 132, Math.min(widget.h, 280));
      const next = { ...widget, x: 14, y, w: colW, h };
      y += h + 12;
      return next;
    });
}

const WIDGET_ART: Record<BoardWidgetType, string> = {
  heading: "/illustrations/board.jpg",
  text: "/illustrations/skriv.jpg",
  checklist: "/illustrations/checklist.jpg",
  timer: "/illustrations/timer.jpg",
  clock: "/illustrations/timer.jpg",
  image: "/illustrations/board.jpg",
  file: "/illustrations/pages.jpg",
  video: "/illustrations/video.jpg",
  traffic: "/illustrations/traffic.jpg",
  noise: "/illustrations/noise.jpg",
  dice: "/illustrations/dice.jpg",
  talk: "/illustrations/talk.jpg",
  draw: "/illustrations/board.jpg",
  numio: "/illustrations/numio.png",
  schedule: "/illustrations/ugeplan.jpg",
};

export function BoardTool({
  overlay: overlayProp,
  lessonChrome,
  presentation = false,
}: {
  overlay?: ToolId | "numio" | null;
  lessonChrome?: ReactNode;
  presentation?: boolean;
}) {
  const { t, state, setState, present } = useClassroom();
  const board = state.boards.find((item) => item.id === state.activeBoardId) ?? state.boards[0];
  const page = board?.pages[board.active];
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [overlay, setOverlay] = useState<ToolId | "numio" | null>(overlayProp ?? null);
  const numioOverlayRef = useRef<NumioFrameHandle>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [boardSheet, setBoardSheet] = useState(false);
  const [paletteTab, setPaletteTab] = useState<"all" | "fav" | "recent" | "text" | "time" | "media" | "class">("all");
  const [favs, setFavs] = useState<BoardWidgetType[]>([]);
  const [recent, setRecent] = useState<BoardWidgetType[]>([]);
  const editing = !presentation && state.mode !== "classroom";
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const [stageHeight, setStageHeight] = useState<number | null>(null);
  const fillScreen = Boolean(board && page);
  const mobileStack = fillScreen && !presentation && viewport.w > 0 && viewport.w < 700;
  const shownWidgets = mobileStack ? stackWidgetsForMobile(page?.widgets ?? [], viewport.w) : (page?.widgets ?? []);
  const measured = canvasFor(page?.widgets ?? [], undefined, viewport);
  const logical = mobileStack
    ? {
        w: viewport.w,
        h: Math.max(viewport.h, ...shownWidgets.map((widget) => widget.y + widget.h + 20), 240),
      }
    : fillScreen
      ? {
          w: Math.max(viewport.w, ...(page?.widgets ?? []).map((widget) => widget.x + widget.w + 24), 320),
          h: Math.max(viewport.h, ...(page?.widgets ?? []).map((widget) => widget.y + widget.h + 24), 240),
        }
      : measured;

  useEffect(() => {
    if (overlayProp !== undefined) requestOverlay(overlayProp);
  }, [overlayProp]);

  useEffect(() => {
    setFavs(readWidgetList(FAV_KEY));
    setRecent(readWidgetList(RECENT_KEY));
  }, []);

  function patch(fn: (b: BoardRecord) => BoardRecord) {
    setState((s) => ({ ...s, boards: s.boards.map((b) => (b.id === board.id ? fn(b) : b)) }));
  }

  function flushNumioOverlay() {
    if (overlay === "numio") numioOverlayRef.current?.flush();
  }

  function requestOverlay(next: ToolId | "numio" | null) {
    flushNumioOverlay();
    setOverlay(next);
  }

  function persistOverlayNumio(next: NumioStoredRecord) {
    if (!board || !page) return;
    const instanceId = overlayInstanceId(board.id, page.id);
    setState((s) => ({ ...s, numio: writeOverlayRecord(s.numio, instanceId, next) }));
  }

  function add(type: BoardWidgetType) {
    const w = type === "clock" ? 280 : type === "dice" ? 360 : type === "talk" ? 340 : type === "noise" ? 400 : type === "numio" ? 720 : type === "schedule" ? 560 : type === "timer" ? 400 : type === "heading" ? 900 : type === "checklist" ? 560 : type === "traffic" ? 340 : 340;
    const h = type === "heading" ? 120 : type === "dice" ? 260 : type === "talk" ? 220 : type === "noise" ? 200 : type === "clock" ? 300 : type === "numio" ? 520 : type === "schedule" ? 360 : type === "timer" ? 240 : type === "checklist" ? 440 : type === "traffic" ? 240 : 200;
    const id = uid("w");
    patch((b) => ({
      ...b,
      pages: b.pages.map((p, i) => {
        if (i !== b.active) return p;
        const pos = placeWidget(p.widgets, { w, h }, canvasFor(p.widgets, { w, h }, viewport));
        const widget: BoardWidget = {
          id,
          type,
          x: pos.x,
          y: pos.y,
          w,
          h,
          z: p.widgets.length + 1,
          data: defaultData(type, t.board.heading, t.board),
        };
        return { ...p, widgets: [...p.widgets, widget] };
      }),
    }));
    setSelected(id);
    setState((s) => {
      const cur = s.boardWidgetRecent ?? [];
      const next = [type, ...cur.filter((item) => item !== type)].slice(0, 8);
      return { ...s, boardWidgetRecent: next };
    });
    setPaletteOpen(false);
    requestAnimationFrame(() => {
      const node = canvasRef.current?.querySelector(`[data-widget-id="${id}"]`);
      node?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }

  function toggleFav(type: BoardWidgetType) {
    setState((s) => {
      const cur = s.boardWidgetFavs ?? [];
      const next = cur.includes(type) ? cur.filter((item) => item !== type) : [...cur, type];
      return { ...s, boardWidgetFavs: next };
    });
  }

  function widgetLabel(type: BoardWidgetType) {
    if (type === "talk") return t.board.talkList;
    if (type === "numio") return t.board.numio;
    if (type === "schedule") return t.board.schedule;
    return t.board[type];
  }

  const paletteTypes =
    paletteTab === "fav"
      ? favs
      : paletteTab === "recent"
        ? recent
        : paletteTab === "all"
          ? TYPES
          : PALETTE_CATS[paletteTab];

  useEffect(() => {
    if (!board || !page) return;
    const next = reflowWidgets(page.widgets);
    const changed = next.some((widget, i) => widget.x !== page.widgets[i]?.x || widget.y !== page.widgets[i]?.y);
    if (!changed) return;
    setState((s) => ({
      ...s,
      boards: s.boards.map((b) =>
        b.id === board.id ? { ...b, pages: b.pages.map((p, i) => (i === b.active ? { ...p, widgets: next } : p)) } : b,
      ),
    }));
  }, [board?.id, page?.widgets.length]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(320, rect.width - 4);
      const docks = [...document.querySelectorAll<HTMLElement>(".edu-dock")].filter((dock) => !dock.hidden && getComputedStyle(dock).display !== "none");
      const stickyDock = docks.some((dock) => getComputedStyle(dock).position === "sticky" || getComputedStyle(dock).position === "fixed");
      const dockH = docks.reduce((sum, dock) => sum + dock.getBoundingClientRect().height, 0);
      const dockReserve = presentation ? 16 : stickyDock ? Math.max(lessonChrome ? 88 : 24, dockH + 28) : 24;
      const remaining = Math.max(280, window.innerHeight - Math.max(0, rect.top) - dockReserve);
      const availH = Math.max(280, lessonChrome ? Math.min(el.clientHeight || remaining, remaining) : remaining);
      setViewport({ w: Math.round(availW), h: Math.round(availH) });
      if (!fillScreen) {
        setFit(1);
        setStageHeight(null);
        return;
      }
      if (!lessonChrome) setStageHeight(Math.round(availH));
      const sx = availW / Math.max(logical.w, 1);
      const sy = availH / Math.max(logical.h, 1);
      setFit(Math.min(Math.max(0.16, Math.min(sx, sy)), 3.4));
      el.scrollTop = 0;
      el.scrollLeft = 0;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.parentElement) observer.observe(el.parentElement);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [fillScreen, logical.w, logical.h, Boolean(lessonChrome), presentation, state.mode]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setViewport({
      w: Math.round(Math.max(320, rect.width - 4)),
      h: Math.round(Math.max(280, window.innerHeight - Math.max(0, rect.top) - 16)),
    });
  }, [fillScreen, state.mode]);

  if (!board || !page) {
    return (
      <div className="edu-main edu-board-home">
        {lessonChrome}
        <section className="edu-panel edu-empty-clay" style={{ ["--card-tint" as string]: "#cdefe2" }}>
          <img src="/illustrations/board.jpg" alt="" width={140} height={140} />
          <h1>{t.tools.tavle.name}</h1>
          <p>{t.board.empty}</p>
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              const next = blankBoard(t.board.addBoard);
              setState((s) => ({ ...s, boards: [...s.boards, next], activeBoardId: next.id }));
            }}
          >
            {t.board.addBoard}
          </button>
        </section>
      </div>
    );
  }

  const scale = fillScreen ? fit : zoom;

  return (
    <div className="edu-main edu-board-home" data-present={presentation ? "1" : undefined}>
      {lessonChrome}
      {editing ? (
      <>
      {boardSheet ? <button className="edu-sheet-backdrop" type="button" aria-label={t.closePanel} onClick={() => setBoardSheet(false)} /> : null}
      <div className="edu-row edu-board-toolbar" data-sheet={boardSheet ? "open" : "closed"} style={{ justifyContent: "space-between", marginBottom: 8 }}>
        <div className="edu-row">
          <span className="edu-pill">{t.board.boards}</span>
          <select
            value={board.id}
            onChange={(e) => setState((s) => ({ ...s, activeBoardId: e.target.value }))}
            aria-label={t.board.boards}
          >
            {state.boards.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <input value={board.title} onChange={(e) => patch((b) => ({ ...b, title: e.target.value }))} />
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const next = {
                id: uid("board"),
                title: t.board.addBoard,
                active: 0,
                pages: [{ id: uid("page"), widgets: [], background: page.background }],
              };
              setState((s) => ({ ...s, boards: [...s.boards, next], activeBoardId: next.id }));
            }}
          >
            {t.board.addBoard}
          </button>
          <span className="edu-muted">{t.board.savedHere}</span>
        </div>
        <div className="edu-row">
          <label>
            {t.board.background}
            <select
              value={page.background}
              onChange={(e) =>
                patch((b) => ({
                  ...b,
                  pages: b.pages.map((p, i) => (i === b.active ? { ...p, background: e.target.value } : p)),
                }))
              }
            >
              <option value="chalk">{t.board.chalk}</option>
              <option value="white">{t.board.white}</option>
              <option value="cork">{t.board.cork}</option>
              <option value="sky">{t.board.sky}</option>
              <option value="meadow">{t.board.meadow}</option>
              <option value="dusk">{t.board.dusk}</option>
              <option value="paper">{t.board.paper}</option>
            </select>
          </label>
          <button
            className="edu-btn edu-btn-primary"
            type="button"
            onClick={() => {
              const locale = window.location.pathname.split("/").filter(Boolean)[0] || "da-dk";
              const url = `/${locale}/klasse/vis/`;
              const opened = window.open(url, "eduars-present");
              if (!opened) window.location.assign(url);
            }}
          >
            {t.board.showOnScreen}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              const blob = new Blob([JSON.stringify(board)], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = `${board.title || "tavle"}.json`;
              a.click();
            }}
          >
            {t.live.saveBoard}
          </button>
          <label className="edu-btn">
            {t.live.loadBoard}
            <input
              className="sr-only"
              type="file"
              accept="application/json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const next = JSON.parse(await f.text()) as BoardRecord;
                  if (!next.pages?.length) return;
                  patch(() => ({ ...next, id: board.id }));
                } catch {
                  /* ignore invalid */
                }
              }}
            />
          </label>
        </div>
        <div className="edu-board-sheet-tools">
          {OVERLAYS.map((id) => (
            <button key={id} type="button" className="edu-btn" onClick={() => { requestOverlay(id); setBoardSheet(false); }}>
              {id === "numio" ? t.tools.numio.name : t.tools[id].name}
            </button>
          ))}
          {board.pages.map((_, i) => (
            <button key={i} className="edu-pill" type="button" aria-current={i === board.active} onClick={() => { flushNumioOverlay(); patch((b) => ({ ...b, active: i })); }}>
              {t.board.page} {i + 1}
            </button>
          ))}
          <button
            className="edu-btn"
            type="button"
            onClick={() => { flushNumioOverlay(); patch((b) => ({ ...b, pages: [...b.pages, { id: uid("page"), widgets: [], background: page.background }], active: b.pages.length })); }}
          >
            {t.board.addPage}
          </button>
        </div>
      </div>
      </>
      ) : null}
      <div className="edu-board-wrap">
        <div
          className="edu-board-stage"
          ref={stageRef}
          style={{
            minHeight: fillScreen ? (stageHeight ?? "calc(100dvh - 96px)") : undefined,
            height: fillScreen ? (stageHeight ?? "calc(100dvh - 96px)") : Math.max(logical.h, 720) * scale,
          }}
        >
        <div
          ref={canvasRef}
          className="edu-board-canvas"
          data-bg={page.background}
          style={{
            width: logical.w,
            height: fillScreen ? logical.h : Math.max(logical.h, 720),
            minHeight: fillScreen ? logical.h : Math.max(720, logical.h),
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            ["--edu-board-scale" as string]: String(scale),
          } as CSSProperties}
          onClick={() => setSelected(null)}
        >
          {shownWidgets
            .slice()
            .sort((a, b) => a.z - b.z)
            .map((w) => (
              <WidgetView
                key={w.id}
                widget={w}
                selected={!presentation && selected === w.id}
                readOnly={presentation}
                canvas={logical}
                canvasRef={canvasRef}
                t={t}
                present={present.map((s) => s.name)}
                onSelect={() => setSelected(w.id)}
                onChange={(next) =>
                  patch((b) => ({
                    ...b,
                    pages: b.pages.map((p, i) =>
                      i === b.active
                        ? {
                            ...p,
                            widgets: p.widgets.map((x) => {
                              if (x.id !== w.id) return x;
                              return mobileStack ? { ...next, x: x.x, y: x.y, w: x.w, h: x.h } : next;
                            }),
                          }
                        : p,
                    ),
                  }))
                }
                onDelete={() =>
                  patch((b) => ({
                    ...b,
                    pages: b.pages.map((p, i) => (i === b.active ? { ...p, widgets: p.widgets.filter((x) => x.id !== w.id) } : p)),
                  }))
                }
              />
            ))}
        </div>
        {overlay ? (
          <div className="edu-board-overlay" role="dialog" aria-label={t.board.toolsOnBoard}>
            <div className="edu-board-overlay-bar">
              <strong>{overlay === "numio" ? t.tools.numio.name : t.tools[overlay].name}</strong>
              <button className="edu-btn" type="button" onClick={() => requestOverlay(null)}>
                {t.board.closeOverlay}
              </button>
            </div>
            {overlay === "numio" && board && page ? (
              <NumioFrame
                ref={numioOverlayRef}
                instanceId={overlayInstanceId(board.id, page.id)}
                title={t.tools.numio.name}
                className="edu-numio-frame edu-numio-overlay"
                stored={readOverlayRecord(state.numio, overlayInstanceId(board.id, page.id))}
                conflictLabel={t.board.numioConflict}
                onPersist={persistOverlayNumio}
              />
            ) : (
              <div className="edu-board-overlay-body">
                <CoreTool toolId={overlay} locale="da-dk" />
              </div>
            )}
          </div>
        ) : null}
        </div>
      </div>
      {editing ? (
      <>
      <div className="edu-row edu-board-pager" style={{ justifyContent: "center", marginTop: 8 }}>
        {board.pages.map((_, i) => (
          <button key={i} className="edu-pill" type="button" aria-current={i === board.active} onClick={() => { flushNumioOverlay(); patch((b) => ({ ...b, active: i })); }}>
            {t.board.page} {i + 1}
          </button>
        ))}
        <button
          className="edu-btn"
          type="button"
          onClick={() => { flushNumioOverlay(); patch((b) => ({ ...b, pages: [...b.pages, { id: uid("page"), widgets: [], background: page.background }], active: b.pages.length })); }}
        >
          {t.board.addPage}
        </button>
        <button className="edu-iconbtn" type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}>
          −
        </button>
        <span>{Math.round(zoom * 100)} %</span>
        <button className="edu-iconbtn" type="button" onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}>
          +
        </button>
      </div>
      <nav className="edu-dock edu-dock-art edu-board-overlays" aria-label={t.board.toolsOnBoard}>
        {OVERLAYS.map((id) => (
          <button key={id} type="button" className="edu-dock-btn" onClick={() => requestOverlay(id)}>
            <img src={toolById(id)?.illustration ?? "/illustrations/board.jpg"} alt="" width={36} height={36} />
            <span>{id === "numio" ? t.tools.numio.name : t.tools[id].name}</span>
          </button>
        ))}
      </nav>
      <div className="edu-board-mobile-bar">
        <button
          className="edu-btn edu-board-settings-toggle keep"
          type="button"
          aria-expanded={boardSheet}
          onClick={() => {
            setPaletteOpen(false);
            setBoardSheet((value) => !value);
          }}
        >
          {boardSheet ? t.closePanel : t.board.boardSettings}
        </button>
        <div className="edu-board-palette-bar">
          {(favs.length ? favs : recent).slice(0, 3).map((type) => (
            <button key={type} type="button" className="edu-btn" onClick={() => add(type)}>
              {widgetLabel(type)}
            </button>
          ))}
          <button className="edu-btn edu-btn-primary" type="button" aria-expanded={paletteOpen} onClick={() => {
            setBoardSheet(false);
            setPaletteOpen((value) => !value);
          }}>
            {paletteOpen ? t.closePanel : t.board.openPalette}
          </button>
        </div>
      </div>
      {paletteOpen ? <button className="edu-sheet-backdrop edu-palette-backdrop" type="button" aria-label={t.closePanel} onClick={() => setPaletteOpen(false)} /> : null}
      <nav className="edu-dock edu-dock-art edu-widget-palette" aria-label={t.board.palette} data-open={paletteOpen ? "true" : "false"}>
        <div className="edu-palette-tabs" role="tablist">
          {(
            [
              ["all", t.all],
              ["fav", t.favorites],
              ["recent", t.board.recent],
              ["text", t.board.catText],
              ["time", t.board.catTime],
              ["media", t.board.catMedia],
              ["class", t.board.catClass],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className="edu-pill" role="tab" type="button" aria-selected={paletteTab === id} onClick={() => setPaletteTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="edu-palette-grid">
          {paletteTypes.map((type) => (
            <div key={type} className="edu-palette-item">
              <button type="button" className="edu-dock-btn" onClick={() => add(type)}>
                <img src={WIDGET_ART[type]} alt="" width={36} height={36} />
                <span>{widgetLabel(type)}</span>
              </button>
              <button
                type="button"
                className="edu-star edu-palette-star"
                aria-pressed={favs.includes(type)}
                aria-label={favs.includes(type) ? t.board.unpinFavorite : t.board.pinFavorite}
                onClick={() => toggleFav(type)}
              >
                ★
              </button>
            </div>
          ))}
        </div>
      </nav>
      </>
      ) : presentation || state.mode === "classroom" ? (
      <nav className="edu-dock edu-dock-art edu-board-overlays keep" aria-label={t.board.toolsOnBoard}>
        {OVERLAYS.map((id) => (
          <button key={id} type="button" className="edu-dock-btn" onClick={() => requestOverlay(id)}>
            <img src={toolById(id)?.illustration ?? "/illustrations/board.jpg"} alt="" width={36} height={36} />
            <span>{id === "numio" ? t.tools.numio.name : t.tools[id].name}</span>
          </button>
        ))}
      </nav>
      ) : null}
    </div>
  );
}

function defaultData(type: BoardWidgetType, heading: string, board: Record<string, string>): Record<string, unknown> {
  if (type === "heading") return { text: heading };
  if (type === "text") return { text: "" };
  if (type === "checklist") return { items: [{ text: "", done: false }, { text: "", done: false }] };
  if (type === "timer") return { ms: 5 * 60000, endsAt: null };
  if (type === "traffic") return { level: "quiet" };
  if (type === "dice") return { faces: [1, 1] };
  if (type === "talk") return { index: 0 };
  if (type === "schedule") {
    return {
      blocks: [
        { title: board.schedStart, minutes: 5 },
        { title: board.schedWork, minutes: 20 },
        { title: board.schedWrap, minutes: 5 },
      ],
    };
  }
  return {};
}

function displayHeight(widget: BoardWidget) {
  if (widget.type !== "checklist") return widget.h;
  const items = Array.isArray(widget.data.items) ? widget.data.items.length : 2;
  return Math.max(widget.h, 120 + items * 92 + 80);
}

function canvasScale(canvas: HTMLDivElement | null) {
  if (!canvas) return 1;
  const rect = canvas.getBoundingClientRect();
  return canvas.offsetWidth ? rect.width / canvas.offsetWidth : 1;
}

function WidgetView({
  widget,
  selected,
  readOnly,
  canvas,
  canvasRef,
  t,
  present,
  onSelect,
  onChange,
  onDelete,
}: {
  widget: BoardWidget;
  selected: boolean;
  readOnly: boolean;
  canvas: { w: number; h: number };
  canvasRef: { current: HTMLDivElement | null };
  t: ReturnType<typeof useClassroom>["t"];
  present: string[];
  onSelect: () => void;
  onChange: (w: BoardWidget) => void;
  onDelete: () => void;
}) {
  return (
    <div
      className="edu-widget"
      data-type={widget.type}
      data-widget-id={widget.id}
      data-selected={selected}
      style={{ left: widget.x, top: widget.y, width: widget.w, height: displayHeight(widget), zIndex: widget.z }}
      onClick={(e) => {
        e.stopPropagation();
        if (!readOnly) onSelect();
      }}
      onPointerDown={(e) => {
        if (readOnly) return;
        const target = e.target as HTMLElement;
        if (target.dataset.resize || target.closest("input, textarea, button, select, a, canvas")) return;
        const scale = canvasScale(canvasRef.current);
        const startX = widget.x;
        const startY = widget.y;
        const px = e.clientX;
        const py = e.clientY;
        const move = (ev: PointerEvent) => {
          const next = clampWidget(
            { ...widget, x: startX + (ev.clientX - px) / scale, y: startY + (ev.clientY - py) / scale },
            { w: canvas.w, h: canvas.h },
          );
          onChange({ ...widget, ...next });
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }}
    >
      <WidgetInner widget={widget} t={t} present={present} onChange={readOnly ? () => undefined : onChange} readOnly={readOnly} />
      {selected ? (
        <>
          <button type="button" className="edu-iconbtn edu-widget-delete" style={{ position: "absolute", right: -8, top: -8 }} onClick={onDelete}>
            ×
          </button>
          <button
            type="button"
            data-resize="1"
            className="edu-iconbtn edu-resize-handle"
            style={{ position: "absolute", right: -8, bottom: -8 }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const scale = canvasScale(canvasRef.current);
              const sx = e.clientX;
              const sy = e.clientY;
              const sw = widget.w;
              const sh = widget.h;
              const move = (ev: PointerEvent) => {
                const next = clampWidget(
                  { ...widget, w: sw + (ev.clientX - sx) / scale, h: sh + (ev.clientY - sy) / scale },
                  { w: canvas.w, h: canvas.h },
                );
                onChange({ ...widget, w: next.w, h: next.h });
              };
              const up = () => {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", up);
              };
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", up);
            }}
          >
            ↘
          </button>
        </>
      ) : null}
    </div>
  );
}

function WidgetInner({
  widget,
  t,
  present,
  onChange,
  readOnly = false,
}: {
  widget: BoardWidget;
  t: ReturnType<typeof useClassroom>["t"];
  present: string[];
  onChange: (w: BoardWidget) => void;
  readOnly?: boolean;
}) {
  if (widget.type === "heading") {
    if (readOnly) return <p className="edu-board-heading">{String(widget.data.text ?? "")}</p>;
    return (
      <input
        value={String(widget.data.text ?? "")}
        onChange={(e) => onChange({ ...widget, data: { ...widget.data, text: e.target.value } })}
        style={{ width: "100%", fontWeight: 800, background: "transparent", color: "inherit", border: 0 }}
      />
    );
  }
  if (widget.type === "text") {
    return (
      <textarea
        value={String(widget.data.text ?? "")}
        onChange={(e) => onChange({ ...widget, data: { ...widget.data, text: e.target.value } })}
        style={{ width: "100%", height: "100%", background: "transparent", color: "inherit", border: 0 }}
      />
    );
  }
  if (widget.type === "checklist") {
    const items = normalizeChecklist(widget.data.items);
    return (
      <div>
        {items.map((item, i) => (
          <label key={i} className="edu-row">
            <input
              className="edu-check-hit"
              type="checkbox"
              checked={item.done}
              disabled={readOnly}
              onChange={() =>
                onChange({
                  ...widget,
                  data: { items: items.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) },
                })
              }
            />
            <input
              value={item.text}
              readOnly={readOnly}
              onChange={(e) =>
                onChange({
                  ...widget,
                  data: { items: items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) },
                })
              }
            />
          </label>
        ))}
        {readOnly ? null : (
          <button type="button" onClick={() => onChange({ ...widget, data: { items: [...items, { text: "", done: false }] } })}>
            +
          </button>
        )}
      </div>
    );
  }
  if (widget.type === "clock") return <LiveClock />;
  if (widget.type === "timer") return <BoardTimer widget={widget} onChange={onChange} startLabel={t.start} pauseLabel={t.pause} resetLabel={t.reset} />;
  if (widget.type === "numio") {
    return (
      <NumioFrame
        instanceId={widget.id}
        title={t.board.numio}
        className="edu-numio-frame edu-numio-widget"
        stored={{
          numioDoc: typeof widget.data.numioDoc === "string" ? widget.data.numioDoc : undefined,
          numioRev: typeof widget.data.numioRev === "number" ? widget.data.numioRev : undefined,
          numioConflictDoc: typeof widget.data.numioConflictDoc === "string" ? widget.data.numioConflictDoc : undefined,
          numioConflictRev: typeof widget.data.numioConflictRev === "number" ? widget.data.numioConflictRev : undefined,
        }}
        readOnly={readOnly}
        conflictLabel={t.board.numioConflict}
        onPersist={(next) =>
          onChange({
            ...widget,
            data: {
              ...widget.data,
              ...next,
              numioConflictDoc: next.numioConflictDoc,
              numioConflictRev: next.numioConflictRev,
            },
          })
        }
      />
    );
  }
  if (widget.type === "schedule") {
    const blocks = (widget.data.blocks as Array<{ title: string; minutes: number }>) ?? [];
    return (
      <ol className="edu-schedule">
        {blocks.map((block, i) => (
          <li key={`${block.title}-${i}`}>
            <input
              value={block.title}
              readOnly={readOnly}
              onChange={(e) =>
                onChange({
                  ...widget,
                  data: { blocks: blocks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) },
                })
              }
            />
            <input
              type="number"
              min={1}
              value={block.minutes}
              readOnly={readOnly}
              onChange={(e) =>
                onChange({
                  ...widget,
                  data: { blocks: blocks.map((x, j) => (j === i ? { ...x, minutes: Number(e.target.value) || 1 } : x)) },
                })
              }
            />
          </li>
        ))}
        {readOnly ? null : (
          <button
            type="button"
            onClick={() => onChange({ ...widget, data: { blocks: [...blocks, { title: "", minutes: 5 }] } })}
          >
            +
          </button>
        )}
      </ol>
    );
  }
  if (widget.type === "traffic") {
    const level = String(widget.data.level ?? "quiet");
    const label = level === "quiet" ? t.board.quiet : level === "whisper" ? t.board.whisper : t.board.talk;
    return (
      <div>
        <div className="edu-row">
          {(["quiet", "whisper", "talk"] as const).map((lv, i) => (
            <button
              key={lv}
              type="button"
              className="edu-traffic-dot"
              style={{ background: ["#ef4444", "#eab308", "#22c55e"][i], opacity: level === lv ? 1 : 0.4 }}
              onClick={() => onChange({ ...widget, data: { level: lv } })}
            />
          ))}
        </div>
        <strong>{label}</strong>
      </div>
    );
  }
  if (widget.type === "noise") return <NoiseMeter hint={t.board.micLocal} denied={t.board.micDenied} unavailableLabel={t.noise.unavailable} requestingLabel={t.noise.requesting} stoppedLabel={t.noise.stopped} autoStart />;
  if (widget.type === "dice") {
    const faces = ((widget.data.faces as number[]) ?? [1, 1]).slice(0, 4);
    return (
      <div>
        <div className="edu-dice-row">
          {faces.map((face, i) => (
            <Die key={i} face={face} />
          ))}
        </div>
        <button
          type="button"
          className="edu-btn"
          onClick={() => onChange({ ...widget, data: { faces: faces.map(() => 1 + Math.floor(Math.random() * 6)) } })}
        >
          {t.dice.roll}
        </button>
      </div>
    );
  }
  if (widget.type === "talk") {
    const index = Number(widget.data.index ?? 0);
    const name = present.length ? present[index % present.length] : "—";
    return (
      <div>
        <p className="edu-muted">{t.talk.current}</p>
        <strong style={{ fontSize: "2.4rem" }}>{name}</strong>
        <button type="button" className="edu-btn" onClick={() => onChange({ ...widget, data: { index: index + 1 } })}>
          {t.talk.next}
        </button>
      </div>
    );
  }
  if (widget.type === "draw") return <DrawPad widget={widget} onChange={onChange} />;
  if (widget.type === "image" || widget.type === "file" || widget.type === "video") {
    const url = String(widget.data.url ?? "");
    const name = String(widget.data.name ?? "");
    return (
      <div style={{ width: "100%", height: "100%" }}>
        {widget.type === "image" && url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }} /> : null}
        {widget.type === "video" && url ? <video src={url} controls style={{ width: "100%", height: "100%" }} /> : null}
        {widget.type === "file" && name ? <p>{name}</p> : null}
        <input
          type="file"
          accept={widget.type === "image" ? "image/*" : widget.type === "video" ? "video/*" : undefined}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 1_800_000) {
              const nextUrl = URL.createObjectURL(f);
              onChange({ ...widget, data: { url: nextUrl, name: f.name } });
              return;
            }
            const reader = new FileReader();
            reader.onload = () => onChange({ ...widget, data: { url: String(reader.result ?? ""), name: f.name } });
            reader.readAsDataURL(f);
          }}
        />
      </div>
    );
  }
  return null;
}

function LiveClock() {
  const [n, setN] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setN(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const h = n.getHours();
  const m = n.getMinutes();
  const s = n.getSeconds();
  const digital = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return (
    <div className="edu-clock-widget">
      <time className="edu-clock-digital">{digital}</time>
    <svg className="edu-live-clock" viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#fffdf8" stroke="#1b1730" strokeWidth="3.5" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i - 3) * Math.PI) / 6;
        const x = 50 + Math.cos(a) * 34;
        const y = 50 + Math.sin(a) * 34;
        return (
          <text key={i} x={x} y={y + 2.4} textAnchor="middle" fontSize="8" fontWeight="800" fill="#1b1730">
            {i === 0 ? 12 : i}
          </text>
        );
      })}
      <line x1="50" y1="50" x2="50" y2="26" stroke="#1b1730" strokeWidth="3.4" strokeLinecap="round" transform={`rotate(${h * 30 + m / 2} 50 50)`} />
      <line x1="50" y1="50" x2="50" y2="18" stroke="#1b1730" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${m * 6} 50 50)`} />
      <line x1="50" y1="50" x2="50" y2="14" stroke="#c81e1e" strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${s * 6} 50 50)`} />
      <circle cx="50" cy="50" r="2.6" fill="#1b1730" />
    </svg>
    </div>
  );
}

function normalizeChecklist(raw: unknown): Array<{ text: string; done: boolean }> {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => (typeof item === "string" ? { text: item, done: false } : { text: String((item as { text?: string }).text ?? ""), done: Boolean((item as { done?: boolean }).done) }));
}

function BoardTimer({
  widget,
  onChange,
  startLabel,
  pauseLabel,
  resetLabel,
}: {
  widget: BoardWidget;
  onChange: (w: BoardWidget) => void;
  startLabel: string;
  pauseLabel: string;
  resetLabel: string;
}) {
  const endsAt = (widget.data.endsAt as number | null) ?? null;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [endsAt]);
  const remain = endsAt ? remainingFromEnd(endsAt, now) : Number(widget.data.ms ?? 0);
  const running = Boolean(endsAt);
  return (
    <div>
      <time className="edu-big-time">
        {formatMs(remain)}
      </time>
      <button
        type="button"
        className="edu-btn"
        onClick={() =>
          running
            ? onChange({ ...widget, data: { ...widget.data, ms: remain, endsAt: null } })
            : onChange({ ...widget, data: { ...widget.data, endsAt: Date.now() + remain } })
        }
      >
        {running ? pauseLabel : startLabel}
      </button>
      <button
        type="button"
        className="edu-btn"
        onClick={() => onChange({ ...widget, data: { ...widget.data, ms: 5 * 60000, endsAt: null } })}
      >
        {resetLabel}
      </button>
    </div>
  );
}

function DrawPad({ widget, onChange }: { widget: BoardWidget; onChange: (w: BoardWidget) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const widgetRef = useRef(widget);
  const onChangeRef = useRef(onChange);
  widgetRef.current = widget;
  onChangeRef.current = onChange;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const saved = String(widget.data.image ?? "");
    ctx.clearRect(0, 0, c.width, c.height);
    if (saved) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, c.width, c.height);
      img.src = saved;
    }
  }, [widget.data.image]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = "#1b1730";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    let drawing = false;
    const pos = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
    };
    const down = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      drawing = true;
      c.setPointerCapture(e.pointerId);
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    };
    const move = (e: PointerEvent) => {
      if (!drawing) return;
      const p = pos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    const up = (e: PointerEvent) => {
      if (!drawing) return;
      drawing = false;
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      const current = widgetRef.current;
      onChangeRef.current({ ...current, data: { ...current.data, image: c.toDataURL("image/png") } });
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    return () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, []);
  return <canvas ref={ref} width={280} height={160} style={{ width: "100%", height: "100%", touchAction: "none", cursor: "crosshair" }} />;
}
