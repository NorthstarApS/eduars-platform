import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import {
  decideOpen,
  decideSave,
  isSameOriginWindow,
  numioEmbedSrc,
  parseNumioDoc,
  type NumioStoredRecord,
} from "../../lib/classroom/numio-host";

export type NumioFrameHandle = {
  flush: () => void;
};

type MtApi = {
  getState?: () => string;
  open?: (json: string) => boolean;
};

function readMt(frame: HTMLIFrameElement | null): MtApi | null {
  if (!frame) return null;
  const win = frame.contentWindow;
  if (!isSameOriginWindow(win)) return null;
  const mt = (win as Window & { MT?: MtApi }).MT;
  if (!mt || typeof mt.getState !== "function" || typeof mt.open !== "function") return null;
  return mt;
}

function readLive(frame: HTMLIFrameElement | null, instanceId: string) {
  const mt = readMt(frame);
  if (!mt?.getState) return null;
  try {
    return parseNumioDoc(mt.getState(), instanceId);
  } catch {
    return null;
  }
}

export const NumioFrame = forwardRef<
  NumioFrameHandle,
  {
    instanceId: string;
    title: string;
    className: string;
    stored: NumioStoredRecord;
    readOnly?: boolean;
    conflictLabel: string;
    onPersist: (next: NumioStoredRecord) => void;
  }
>(function NumioFrame({ instanceId, title, className, stored, readOnly = false, conflictLabel, onPersist }, ref) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const storedRef = useRef(stored);
  const persistRef = useRef(onPersist);
  const readOnlyRef = useRef(readOnly);
  const readyRef = useRef(false);
  const [conflict, setConflict] = useState(Boolean(stored.numioConflictDoc));
  storedRef.current = stored;
  persistRef.current = onPersist;
  readOnlyRef.current = readOnly;

  function persist(next: NumioStoredRecord) {
    persistRef.current(next);
  }

  function restore() {
    if (readyRef.current) return true;
    const frame = iframeRef.current;
    const mt = readMt(frame);
    if (!mt?.open) return false;
    const live = readLive(frame, instanceId);
    const decision = decideOpen(storedRef.current, live);
    if (decision.action === "open") {
      const ok = mt.open(decision.doc.json);
      if (!ok) return false;
    } else if (decision.action === "conflict") {
      setConflict(true);
      persist({
        ...storedRef.current,
        numioConflictDoc: decision.live.json,
        numioConflictRev: decision.live.revision,
      });
    } else if (decision.action === "keep-live" && live && !readOnlyRef.current) {
      const save = decideSave(storedRef.current, live);
      if (save.action === "save") {
        persist({ numioDoc: save.doc.json, numioRev: save.doc.revision });
      } else if (save.action === "conflict") {
        setConflict(true);
        persist({
          ...storedRef.current,
          numioConflictDoc: save.live.json,
          numioConflictRev: save.live.revision,
        });
      }
    }
    readyRef.current = true;
    return true;
  }

  function flush() {
    if (!readyRef.current || readOnlyRef.current) return;
    const live = readLive(iframeRef.current, instanceId);
    if (!live) return;
    const decision = decideSave(storedRef.current, live);
    if (decision.action === "save") {
      persist({ numioDoc: decision.doc.json, numioRev: decision.doc.revision });
      setConflict(false);
    } else if (decision.action === "conflict") {
      setConflict(true);
      persist({
        ...storedRef.current,
        numioConflictDoc: decision.live.json,
        numioConflictRev: decision.live.revision,
      });
    }
  }

  useImperativeHandle(ref, () => ({ flush }), []);

  useLayoutEffect(() => {
    readyRef.current = false;
    return () => {
      flush();
    };
  }, [instanceId]);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener("pagehide", onHide);
    const timer = window.setInterval(() => flush(), 1500);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", onHide);
    };
  }, [instanceId]);

  return (
    <div className="edu-numio-host" data-numio-instance={instanceId} data-numio-conflict={conflict ? "1" : "0"}>
      {conflict ? (
        <p className="edu-numio-conflict" role="status">
          {conflictLabel}
        </p>
      ) : null}
      <iframe
        key={instanceId}
        ref={iframeRef}
        className={className}
        title={title}
        src={numioEmbedSrc(instanceId)}
        onLoad={() => {
          if (restore()) return;
          window.setTimeout(() => restore(), 40);
          window.setTimeout(() => restore(), 200);
        }}
      />
    </div>
  );
});
