import { useEffect, useRef } from "react";
import {
  numioEmbedSrc,
  parseTafelJson,
  readNumioApi,
  readNumioRecord,
  writeNumioRecord,
} from "../../lib/classroom/numio-host";
import { useClassroom } from "../classroom/state";

export function NumioFrame({
  instanceId,
  title,
  className,
}: {
  instanceId: string;
  title: string;
  className?: string;
}) {
  const { state, setState, userEmail } = useClassroom();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const lastJson = useRef<string>("");
  const stored = readNumioRecord(state.numio, instanceId);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let cancelled = false;
    const applyStored = () => {
      const api = readNumioApi(frame.contentWindow);
      if (!api || cancelled) return false;
      if (stored.json && parseTafelJson(stored.json)) {
        api.open?.(stored.json);
        lastJson.current = stored.json;
      } else {
        lastJson.current = api.getState?.() ?? "";
      }
      return true;
    };
    const onLoad = () => {
      window.setTimeout(() => {
        applyStored();
      }, 50);
    };
    frame.addEventListener("load", onLoad);
    applyStored();
    const timer = window.setInterval(() => {
      const api = readNumioApi(frame.contentWindow);
      if (!api?.getState) return;
      const json = api.getState();
      if (!json || json === lastJson.current) return;
      if (!parseTafelJson(json)) return;
      lastJson.current = json;
      if (!userEmail) return;
      setState((prev) => {
        const current = readNumioRecord(prev.numio, instanceId);
        if (current.json === json) return prev;
        return {
          ...prev,
          numio: writeNumioRecord(prev.numio, instanceId, {
            json,
            revision: (current.revision ?? 0) + 1,
            updatedAt: Date.now(),
          }),
        };
      });
    }, 1200);
    return () => {
      cancelled = true;
      frame.removeEventListener("load", onLoad);
      window.clearInterval(timer);
    };
  }, [instanceId, setState, stored.json, userEmail]);

  return (
    <iframe
      ref={frameRef}
      className={className}
      title={title}
      src={numioEmbedSrc(instanceId)}
      data-numio-instance={instanceId}
    />
  );
}
