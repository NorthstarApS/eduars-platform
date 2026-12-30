import { useEffect, useMemo, useState } from "react";

export const WHEEL_PALETTE = ["#dcd4fa", "#cdefe2", "#d4e9fa", "#ffdcd0", "#fff1c7", "#f4d9eb", "#ffca45", "#c9b8f5"];
const PALETTE = WHEEL_PALETTE;

function normalizeDeg(value: number) {
  return ((value % 360) + 360) % 360;
}

export function landingIndex(rotationDeg: number, count: number) {
  const n = Math.max(count, 1);
  const slice = 360 / n;
  const pointer = normalizeDeg(360 - normalizeDeg(rotationDeg));
  return Math.floor(pointer / slice) % n;
}

export function nextWheelRotation(currentRot: number, index: number, count: number) {
  const n = Math.max(count, 1);
  const slice = 360 / n;
  const target = normalizeDeg(360 - index * slice - slice / 2);
  const current = normalizeDeg(currentRot);
  const delta = normalizeDeg(target - current);
  return currentRot + 360 * 6 + delta;
}

/** Above this count, rim text cannot stay classroom-readable on the wheel itself. */
export const WHEEL_NAME_BOARD_MIN = 13;

export function wheelUsesNameBoard(count: number) {
  return count >= WHEEL_NAME_BOARD_MIN;
}

export function ColorWheel({
  labels,
  onPick,
  spinLabel,
  reduced,
  prepareSpin,
  selectedIndex = null,
  selectedLabel = null,
  rimPresentation = "names",
}: {
  labels: string[];
  onPick: (index: number) => void;
  spinLabel: string;
  reduced: boolean;
  prepareSpin?: () => string[];
  selectedIndex?: number | null;
  selectedLabel?: string | null;
  rimPresentation?: "names" | "board";
}) {
  const [rot, setRot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(labels);
  const active = shown.length ? shown : labels;
  const n = Math.max(active.length, 1);
  const slice = 360 / n;
  const boardRim = rimPresentation === "board";
  const bg = useMemo(
    () =>
      active.length
        ? `conic-gradient(${active
            .map((_, i) => `${PALETTE[i % PALETTE.length]} ${i * slice}deg ${(i + 1) * slice}deg`)
            .join(",")})`
        : "#eee",
    [active, slice],
  );

  useEffect(() => {
    if (!busy) setShown(labels);
  }, [labels, busy]);

  function spin() {
    const nextLabels = prepareSpin?.() ?? labels;
    if (!nextLabels.length || busy) return;
    setShown(nextLabels);
    const index = Math.floor(Math.random() * nextLabels.length);
    if (reduced) {
      onPick(index);
      return;
    }
    setBusy(true);
    setRot((current) => nextWheelRotation(current, index, nextLabels.length));
    window.setTimeout(() => {
      setBusy(false);
      onPick(index);
    }, 2800);
  }

  return (
    <div className="edu-wheel-stand">
      <div className="edu-wheel-pointer" aria-hidden="true" />
      <button
        type="button"
        className="edu-wheel"
        data-wheel-rim={boardRim ? "board" : "names"}
        style={{ background: bg, transform: `rotate(${rot}deg)`, transition: reduced ? "none" : "transform 2.7s cubic-bezier(.12,.7,.1,1)" }}
        onClick={spin}
        aria-label={spinLabel}
        disabled={!active.length || busy}
      >
        {active.map((label, i) => {
          const mid = i * slice + slice / 2;
          const rad = ((mid - 90) * Math.PI) / 180;
          const many = n > 8;
          const numbered = n > 32;
          const reach = boardRim ? 38 : numbered ? 36 : n > 8 ? 33 : 34;
          const screenMid = normalizeDeg(mid + rot);
          const flip = many && !numbered && !boardRim && screenMid > 90 && screenMid < 270;
          const radial = (flip ? mid + 90 : mid - 90) - rot;
          return (
            <span
              key={`${label}-${i}`}
              className="edu-wheel-label"
              data-count={boardRim ? "board" : n > 16 ? "crowd" : n > 8 ? "mid" : "few"}
              data-orient={boardRim || numbered ? "upright" : many ? "radial" : "upright"}
              data-wheel-slice={i}
              data-selected={selectedIndex === i ? "true" : "false"}
              title={label}
              aria-hidden={boardRim ? "true" : undefined}
              style={{
                left: `calc(50% + ${Math.cos(rad) * reach}%)`,
                top: `calc(50% + ${Math.sin(rad) * reach}%)`,
                transform: `translate(-50%, -50%) rotate(${boardRim || numbered || !many ? -rot : radial}deg)`,
              }}
            >
              {boardRim ? "" : numbered ? i + 1 : label}
            </span>
          );
        })}
        <span className="edu-wheel-hub" data-wheel-hub-result={selectedLabel ?? ""} style={{ transform: `rotate(${-rot}deg)` }}>
          {selectedLabel || spinLabel}
        </span>
      </button>
    </div>
  );
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = () => setReduced(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}
