import { useEffect, useRef, useState } from "react";
import { uid } from "../../lib/classroom/id";
import { parseYouTubeId, pauseNear, type VideoPause } from "../../lib/classroom/video";
import { useClassroom } from "../classroom/state";

type YtPlayer = {
  pauseVideo: () => void;
  playVideo: () => void;
  getCurrentTime: () => number;
  destroy: () => void;
};

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YtPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector("script[data-eduars-yt]");
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    if (existing) {
      const wait = window.setInterval(() => {
        if (window.YT?.Player) {
          window.clearInterval(wait);
          resolve();
        }
      }, 50);
      return;
    }
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.dataset.eduarsYt = "1";
    tag.onerror = () => reject(new Error("yt"));
    document.body.appendChild(tag);
  });
}

export function VideoTool() {
  const { t, state, setState, ready } = useClassroom();
  const [tab, setTab] = useState<"yt" | "file">("yt");
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [pauses, setPauses] = useState<VideoPause[]>([]);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [source, setSource] = useState<"youtube" | "file">("youtube");
  const [playing, setPlaying] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const [halt, setHalt] = useState<VideoPause | null>(null);
  const [ended, setEnded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const ytHost = useRef<HTMLDivElement>(null);
  const ytPlayer = useRef<YtPlayer | null>(null);
  const hydrated = useRef(false);
  const pauseArmed = useRef(true);
  const haltRef = useRef<VideoPause | null>(null);
  const setupRef = useRef({ link: "", title: "", before: "", after: "", pauses: [] as VideoPause[], source: "youtube" as "youtube" | "file", fileName: "" });
  const [ytError, setYtError] = useState<string | null>(null);
  const ytId = parseYouTubeId(link);

  useEffect(() => {
    if (!ready || hydrated.current) return;
    hydrated.current = true;
    const p = state.videoSetup ?? { link: "", title: "", before: "", after: "", pauses: [], source: "youtube" as const, fileName: "" };
    setLink(p.link ?? "");
    setTitle(p.title ?? "");
    setBefore(p.before ?? "");
    setAfter(p.after ?? "");
    setPauses(p.pauses ?? []);
    setFileName(p.fileName ?? "");
    setSource(p.source === "file" ? "file" : "youtube");
    setTab(p.source === "file" ? "file" : "yt");
    setupRef.current = {
      link: p.link ?? "",
      title: p.title ?? "",
      before: p.before ?? "",
      after: p.after ?? "",
      pauses: p.pauses ?? [],
      source: p.source === "file" ? "file" : "youtube",
      fileName: p.fileName ?? "",
    };
  }, [ready, state.videoSetup]);

  function persist(patch: Partial<typeof setupRef.current> = {}) {
    const next = { ...setupRef.current, ...patch };
    setupRef.current = next;
    setState((s) => ({
      ...s,
      videoSetup: {
        link: next.link,
        title: next.title,
        before: next.before,
        after: next.after,
        pauses: next.pauses,
        source: next.source === "file" ? "file" : "youtube",
        fileName: next.fileName ?? "",
      },
    }));
  }

  function onTime(sec: number) {
    const hit = pauseNear(pauses, sec);
    if (!hit) {
      pauseArmed.current = true;
      return;
    }
    if (!pauseArmed.current || haltRef.current?.id === hit.id) return;
    pauseArmed.current = false;
    haltRef.current = hit;
    setHalt(hit);
    videoRef.current?.pause();
    ytPlayer.current?.pauseVideo();
  }

  function startPlayback() {
    persist();
    pauseArmed.current = true;
    haltRef.current = null;
    setEnded(false);
    setHalt(null);
    setPlaying(true);
    setSetupOpen(false);
  }

  function playDemo() {
    persist();
    pauseArmed.current = true;
    haltRef.current = null;
    setTab("file");
    setFileUrl("/media/eduars-demo.mp4");
    setEnded(false);
    setHalt(null);
    setPlaying(true);
    setSetupOpen(false);
  }

  function updatePauses(next: VideoPause[]) {
    setPauses(next);
    persist({ pauses: next });
  }

  useEffect(() => {
    if (!playing || tab !== "yt" || !ytId || !ytHost.current) return;
    let cancelled = false;
    let timer = 0;
    setYtError(null);
    void loadYouTubeApi()
      .then(() => {
        if (cancelled || !ytHost.current || !window.YT) return;
        ytHost.current.innerHTML = "";
        const mount = document.createElement("div");
        ytHost.current.appendChild(mount);
        ytPlayer.current = new window.YT.Player(mount, {
          videoId: ytId,
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: 480,
          playerVars: { rel: 0, modestbranding: 1 },
        });
        timer = window.setInterval(() => {
          const sec = ytPlayer.current?.getCurrentTime?.() ?? 0;
          onTime(sec);
        }, 350);
      })
      .catch(() => setYtError(t.video.invalid));
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      ytPlayer.current?.destroy();
      ytPlayer.current = null;
    };
  }, [playing, tab, ytId]);

  return (
    <div className="edu-main edu-video-page">
      <section className="edu-video-stage">
        <div className="edu-video-bar">
          <div>
            <h1>{title || t.tools.videovisning.name}</h1>
            {before ? <p>{before}</p> : <p className="edu-muted">{t.video.stageHint}</p>}
          </div>
          <div className="edu-row">
            <button className="edu-btn edu-btn-primary" type="button" onClick={playDemo}>
              {t.video.demo}
            </button>
            <button className="edu-btn" type="button" onClick={() => setSetupOpen((v) => !v)}>
              {setupOpen ? t.video.hideSetup : t.video.setup}
            </button>
          </div>
        </div>
        {setupOpen ? (
          <div className="edu-video-drawer">
            <div className="edu-row">
              <button
                className="edu-pill"
                type="button"
                aria-pressed={tab === "yt"}
                onClick={() => {
                  setTab("yt");
                  setSource("youtube");
                  persist({ source: "youtube" });
                }}
              >
                YouTube
              </button>
              <button
                className="edu-pill"
                type="button"
                aria-pressed={tab === "file"}
                onClick={() => {
                  setTab("file");
                  setSource("file");
                  persist({ source: "file" });
                }}
              >
                {t.video.file}
              </button>
            </div>
            {tab === "yt" ? (
              <label className="edu-field">
                {t.video.link}
                <input
                  value={link}
                  onChange={(e) => {
                    const next = e.target.value;
                    setLink(next);
                    persist({ link: next, source: "youtube" });
                  }}
                />
              </label>
            ) : (
              <div>
                <input
                  type="file"
                  accept="video/*"
                  aria-label={t.video.file}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (fileUrl?.startsWith("blob:")) URL.revokeObjectURL(fileUrl);
                    setFileUrl(URL.createObjectURL(f));
                    setFileName(f.name);
                    setSource("file");
                    persist({ source: "file", fileName: f.name });
                  }}
                />
                {fileName ? <p>{t.video.fileNameSaved}: {fileName}</p> : null}
                <p className="edu-muted">{t.video.fileLocal}</p>
                {fileName && !fileUrl ? <p role="status">{t.video.fileReselect}</p> : null}
              </div>
            )}
            <label className="edu-field">
              {t.video.title}
              <input
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  persist({ title: next });
                }}
                placeholder={t.video.optional}
              />
            </label>
            <p className="edu-muted">{t.video.privacy}</p>
            <p className="edu-muted">{t.video.fileNotOnServer}</p>
            <button className="edu-btn edu-btn-primary" type="button" onClick={startPlayback}>
              {t.video.show}
            </button>
          </div>
        ) : null}
        {!playing ? (
          <div className="edu-video-poster">
            <img src="/illustrations/video.jpg" alt="" width={180} height={180} />
            <p>{t.video.poster}</p>
            <button className="edu-btn edu-btn-primary" type="button" onClick={playDemo}>
              {t.video.demo}
            </button>
          </div>
        ) : null}
        {playing && tab === "yt" && ytId ? <div ref={ytHost} className="edu-yt-host" /> : null}
        {playing && tab === "yt" && !ytId ? <p role="alert">{t.video.invalid}</p> : null}
        {ytError ? <p role="alert">{ytError}</p> : null}
        {playing && tab === "file" && fileUrl ? (
          <video
            ref={videoRef}
            src={fileUrl}
            controls
            autoPlay
            width="100%"
            onTimeUpdate={(e) => onTime((e.target as HTMLVideoElement).currentTime)}
            onEnded={() => setEnded(true)}
          />
        ) : null}
        {halt ? (
          <div className="edu-video-halt">
            <p>{halt.question}</p>
            <button
              className="edu-btn edu-btn-primary"
              type="button"
              onClick={() => {
                haltRef.current = null;
                setHalt(null);
                videoRef.current?.play();
                ytPlayer.current?.playVideo();
              }}
            >
              {t.start}
            </button>
          </div>
        ) : null}
        {ended && after ? <p>{after}</p> : null}
      </section>
      <section className="edu-panel edu-video-questions">
        <h2>
          {t.video.questions} <small>{t.video.optional}</small>
        </h2>
        <label className="edu-field">
          {t.video.before}
          <textarea
            value={before}
            onChange={(e) => {
              const next = e.target.value;
              setBefore(next);
              persist({ before: next });
            }}
            rows={2}
          />
        </label>
        <p className="edu-muted">{t.video.during}</p>
        {pauses.map((p) => (
          <div key={p.id} className="edu-row">
            <input
              type="number"
              value={p.atSec}
              onChange={(e) => updatePauses(pauses.map((x) => (x.id === p.id ? { ...x, atSec: Number(e.target.value) } : x)))}
            />
            <input
              value={p.question}
              onChange={(e) => updatePauses(pauses.map((x) => (x.id === p.id ? { ...x, question: e.target.value } : x)))}
            />
          </div>
        ))}
        <button className="edu-btn" type="button" onClick={() => updatePauses([...pauses, { id: uid("p"), atSec: 30, question: "" }])}>
          {t.video.addPause}
        </button>
        <label className="edu-field">
          {t.video.after}
          <textarea
            value={after}
            onChange={(e) => {
              const next = e.target.value;
              setAfter(next);
              persist({ after: next });
            }}
            rows={2}
          />
        </label>
        <div className="edu-row">
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              persist();
              void navigator.clipboard.writeText(window.location.href);
            }}
          >
            {t.video.copy}
          </button>
          <button
            className="edu-btn"
            type="button"
            onClick={() => {
              setLink("");
              setTitle("");
              setBefore("");
              setAfter("");
              setPauses([]);
              setPlaying(false);
              setEnded(false);
              haltRef.current = null;
              pauseArmed.current = true;
              setHalt(null);
              setFileName("");
              setSource("youtube");
              setTab("yt");
              if (fileUrl?.startsWith("blob:")) URL.revokeObjectURL(fileUrl);
              setFileUrl(null);
              persist({ link: "", title: "", before: "", after: "", pauses: [], source: "youtube", fileName: "" });
              try {

              } catch {
                /* cache only */
              }
            }}
          >
            {t.video.clear}
          </button>
        </div>
        <p className="edu-muted">{t.video.saved}</p>
      </section>
    </div>
  );
}
