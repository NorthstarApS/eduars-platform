import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { DragPayload, DropEvent, DropTargetMeta, Point } from "../../lib/dnd/types";

type RegisteredTarget = DropTargetMeta & {
  getRect: () => DOMRect | null;
};

type ActiveDrag = {
  item: DragPayload;
  origin: Point;
  current: Point;
  pointerId: number;
  activated: boolean;
  hoveredTargetId: string | null;
};

type DndContextValue = {
  activeDrag: ActiveDrag | null;
  pickedItem: DragPayload | null;
  hoveredTargetId: string | null;
  startPointerDrag: (event: ReactPointerEvent, item: DragPayload, threshold?: number) => void;
  pickWithKeyboard: (item: DragPayload | null, announcement?: string) => void;
  dropPickedOn: (targetId: string) => boolean;
  cancelDrag: (announcement?: string) => void;
  registerDroppable: (target: RegisteredTarget) => () => void;
  announce: (message: string, politeness?: "polite" | "assertive") => void;
};

const DndCtx = createContext<DndContextValue | null>(null);

function findBestTarget(targets: Map<string, RegisteredTarget>, item: DragPayload, point: Point): RegisteredTarget | null {
  let best: { target: RegisteredTarget; area: number } | null = null;
  for (const target of targets.values()) {
    if (target.disabled) continue;
    if (!target.accepts.includes(item.type)) continue;
    const rect = target.getRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) continue;
    if (point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom) {
      const area = rect.width * rect.height;
      if (!best || area < best.area) {
        best = { target, area };
      }
    }
  }
  return best?.target ?? null;
}

export function DndProvider({
  children,
  onDrop,
  renderOverlay,
}: {
  children: ReactNode;
  onDrop: (event: DropEvent) => void;
  renderOverlay?: (item: DragPayload) => ReactNode;
}) {
  const targetsRef = useRef<Map<string, RegisteredTarget>>(new Map());
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const activeDragRef = useRef<ActiveDrag | null>(null);
  activeDragRef.current = activeDrag;

  const [pickedItem, setPickedItem] = useState<DragPayload | null>(null);
  const pickedRef = useRef<DragPayload | null>(null);
  pickedRef.current = pickedItem;

  const [politeMsg, setPoliteMsg] = useState("");
  const [assertiveMsg, setAssertiveMsg] = useState("");
  const msgSeq = useRef(0);

  const announce = useCallback((message: string, politeness: "polite" | "assertive" = "polite") => {
    msgSeq.current += 1;
    const padded = msgSeq.current % 2 === 0 ? message : message + String.fromCharCode(0x200a);
    if (politeness === "assertive") setAssertiveMsg(padded);
    else setPoliteMsg(padded);
  }, []);

  const registerDroppable = useCallback((target: RegisteredTarget) => {
    targetsRef.current.set(target.id, target);
    return () => {
      targetsRef.current.delete(target.id);
    };
  }, []);

  const cancelDrag = useCallback(
    (announcement?: string) => {
      setActiveDrag(null);
      setPickedItem(null);
      if (announcement) announce(announcement);
    },
    [announce],
  );

  const pickWithKeyboard = useCallback(
    (item: DragPayload | null, announcement?: string) => {
      setPickedItem(item);
      if (announcement) announce(announcement);
    },
    [announce],
  );

  const dropPickedOn = useCallback((targetId: string): boolean => {
    const item = pickedRef.current;
    if (!item) return false;
    const target = targetsRef.current.get(targetId) ?? null;
    if (!target || target.disabled || !target.accepts.includes(item.type)) return false;
    const rect = target.getRect();
    const clientPoint = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: 0, y: 0 };
    setPickedItem(null);
    onDropRef.current({
      item,
      target: {
        id: target.id,
        containerId: target.containerId,
        accepts: target.accepts,
        disabled: target.disabled,
        data: target.data,
      },
      clientPoint,
      source: "keyboard",
    });
    return true;
  }, []);

  const startPointerDrag = useCallback(
    (event: ReactPointerEvent, item: DragPayload, threshold = 6) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      const origin = { x: event.clientX, y: event.clientY };
      const pointerId = event.pointerId;
      let activated = false;

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dist = Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y);
        if (!activated && dist < threshold) return;
        if (!activated) {
          activated = true;
          setPickedItem(null);
        }
        const point = { x: ev.clientX, y: ev.clientY };
        const best = findBestTarget(targetsRef.current, item, point);
        setActiveDrag({
          item,
          origin,
          current: point,
          pointerId,
          activated: true,
          hoveredTargetId: best?.id ?? null,
        });
      };

      const finish = (ev: PointerEvent, cancelled: boolean) => {
        if (ev.pointerId !== pointerId) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        if (!activated) return;
        setActiveDrag(null);
        if (cancelled) return;
        const point = { x: ev.clientX, y: ev.clientY };
        const best = findBestTarget(targetsRef.current, item, point);
        onDropRef.current({
          item,
          target: best
            ? {
                id: best.id,
                containerId: best.containerId,
                accepts: best.accepts,
                disabled: best.disabled,
                data: best.data,
              }
            : null,
          clientPoint: point,
          source: "pointer",
        });
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [],
  );

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && (activeDragRef.current || pickedRef.current)) {
        ev.preventDefault();
        setActiveDrag(null);
        setPickedItem(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo<DndContextValue>(
    () => ({
      activeDrag,
      pickedItem,
      hoveredTargetId: activeDrag?.hoveredTargetId ?? null,
      startPointerDrag,
      pickWithKeyboard,
      dropPickedOn,
      cancelDrag,
      registerDroppable,
      announce,
    }),
    [activeDrag, announce, cancelDrag, dropPickedOn, pickWithKeyboard, pickedItem, registerDroppable, startPointerDrag],
  );

  const overlayTransform = activeDrag?.activated
    ? "translate3d(" + Math.round(activeDrag.current.x) + "px, " + Math.round(activeDrag.current.y) + "px, 0) translate(-50%, -50%)"
    : undefined;

  return (
    <DndCtx.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true" role="status">
        {politeMsg}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true" role="alert">
        {assertiveMsg}
      </div>
      {activeDrag?.activated ? (
        <div className="edu-dnd-overlay" aria-hidden="true" style={{ transform: overlayTransform }}>
          {renderOverlay ? renderOverlay(activeDrag.item) : (
            <span className="edu-dnd-overlay-pill">{activeDrag.item.label ?? activeDrag.item.id}</span>
          )}
        </div>
      ) : null}
    </DndCtx.Provider>
  );
}

export function useDnd(): DndContextValue {
  const ctx = useContext(DndCtx);
  if (!ctx) throw new Error("useDnd must be used inside DndProvider");
  return ctx;
}

export function useDroppable<T = unknown>({
  id,
  containerId,
  accepts,
  disabled = false,
  data,
}: {
  id: string;
  containerId: string;
  accepts: readonly string[];
  disabled?: boolean;
  data?: T;
}) {
  const { registerDroppable, activeDrag, pickedItem, hoveredTargetId } = useDnd();
  const nodeRef = useRef<HTMLElement | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const acceptsKey = accepts.join("|");

  useEffect(() => {
    return registerDroppable({
      id,
      containerId,
      accepts,
      disabled,
      get data() {
        return dataRef.current;
      },
      getRect: () => nodeRef.current?.getBoundingClientRect() ?? null,
    });
  }, [acceptsKey, containerId, disabled, id, registerDroppable]);

  const activeItem = activeDrag?.activated ? activeDrag.item : pickedItem;
  const canDrop = Boolean(activeItem && !disabled && accepts.includes(activeItem.type));
  const isOver = hoveredTargetId === id && canDrop;

  const setRef = useCallback((el: HTMLElement | null) => {
    nodeRef.current = el;
  }, []);

  return { setRef, isOver, canDrop };
}

export function useDraggable<T = unknown>({
  id,
  type,
  sourceContainerId,
  label,
  data,
  disabled = false,
  threshold = 6,
}: {
  id: string;
  type: string;
  sourceContainerId?: string;
  label?: string;
  data: T;
  disabled?: boolean;
  threshold?: number;
}) {
  const { startPointerDrag, activeDrag, pickedItem } = useDnd();
  const isDragging = Boolean(activeDrag?.activated && activeDrag.item.id === id && activeDrag.item.type === type);
  const isPicked = Boolean(pickedItem && pickedItem.id === id && pickedItem.type === type);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent) => {
      if (disabled) return;
      startPointerDrag(event, { id, type, sourceContainerId, label, data }, threshold);
    },
    [data, disabled, id, label, sourceContainerId, startPointerDrag, threshold, type],
  );

  return {
    isDragging,
    isPicked,
    dragProps: {
      onPointerDown,
      "data-dnd-dragging": isDragging ? "true" : undefined,
      "data-dnd-picked": isPicked ? "true" : undefined,
    },
  };
}
