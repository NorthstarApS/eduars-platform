import { useEffect, useRef, useState } from "react";

type MicState = "idle" | "requesting" | "measuring" | "denied" | "unavailable" | "stopped";

export function NoiseMeter({
  hint,
  denied,
  startLabel,
  stopLabel,
  quietLabel,
  livelyLabel,
  loudLabel,
  unavailableLabel,
  requestingLabel,
  stoppedLabel,
  autoStart = false,
}: {
  hint: string;
  denied: string;
  startLabel?: string;
  stopLabel?: string;
  quietLabel?: string;
  livelyLabel?: string;
  loudLabel?: string;
  unavailableLabel?: string;
  requestingLabel?: string;
  stoppedLabel?: string;
  autoStart?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<MicState>(autoStart ? "requesting" : "idle");
  const [level, setLevel] = useState(0);
  const measuring = state === "measuring" || state === "requesting";

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !canvas.current || measuring) return;
    const w = canvas.current.width;
    const h = canvas.current.height;
    c.fillStyle = "#cfc6e8";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#16a34a";
    c.fillRect(0, 0, 10, h);
    c.fillStyle = "#1b1730";
    c.font = "700 20px sans-serif";
    c.fillText("0%", 18, h / 2 + 7);
  }, [measuring]);

  useEffect(() => {
    if (state !== "requesting" && state !== "measuring") return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let ctx: AudioContext | null = null;
    let stopped = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setState("unavailable");
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (stopped) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        setState("measuring");
        const draw = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const v of data) {
            const n = (v - 128) / 128;
            sum += n * n;
          }
          const rms = Math.sqrt(sum / data.length);
          setLevel(rms);
          const c = canvas.current?.getContext("2d");
          if (c && canvas.current) {
            const w = canvas.current.width;
            const h = canvas.current.height;
            c.clearRect(0, 0, w, h);
            c.fillStyle = "#efeaf8";
            c.fillRect(0, 0, w, h);
            const pct = Math.min(1, rms * 5);
            c.fillStyle = rms > 0.2 ? "#ef4444" : rms > 0.08 ? "#eab308" : "#16a34a";
            c.fillRect(0, 0, w * pct, h);
            c.fillStyle = "#1b1730";
            c.font = "700 18px sans-serif";
            c.fillText(`${Math.round(pct * 100)}%`, 12, h / 2 + 6);
          }
          raf = requestAnimationFrame(draw);
        };
        draw();
      } catch (error) {
        const name = error instanceof DOMException ? error.name : "";
        setState(name === "NotFoundError" || name === "NotReadableError" ? "unavailable" : "denied");
        setLevel(0);
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
      void ctx?.close();
    };
  }, [state]);

  const label = state === "measuring" ? (level > 0.2 ? loudLabel : level > 0.08 ? livelyLabel : quietLabel) : null;
  const statusText =
    state === "denied"
      ? denied
      : state === "unavailable"
        ? (unavailableLabel ?? hint)
        : state === "requesting"
          ? (requestingLabel ?? hint)
          : state === "stopped"
            ? (stoppedLabel ?? hint)
            : hint;

  return (
    <div className="edu-noise" data-mic={state}>
      <canvas ref={canvas} width={520} height={48} />
      {label ? <strong className="edu-noise-label">{label}</strong> : null}
      <p className="edu-noise-readout">{state === "measuring" ? Math.round(Math.min(1, level * 5) * 100) : 0}%</p>
      <p className="edu-muted">{statusText}</p>
      {startLabel && stopLabel ? (
        <button
          className="edu-btn edu-btn-primary"
          type="button"
          onClick={() => setState((v) => (v === "measuring" || v === "requesting" ? "stopped" : "requesting"))}
        >
          {state === "measuring" || state === "requesting" ? stopLabel : startLabel}
        </button>
      ) : null}
    </div>
  );
}
