import { useEffect, useState, type ReactNode } from "react";
import { useClassroom } from "./state";

export function ToolSplit({
  className,
  children,
  keep = false,
}: {
  className?: string;
  children: ReactNode;
  keep?: boolean;
}) {
  const { t, state } = useClassroom();
  const [open, setOpen] = useState(false);
  const classroom = state.mode === "classroom" && !keep;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div
      className={`edu-split edu-adaptive ${className ?? ""}`.trim()}
      data-sheet={open ? "open" : "closed"}
      data-keep={keep ? "1" : undefined}
    >
      {classroom ? null : (
        <>
          <button
            className="edu-btn edu-settings-toggle keep"
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? t.closePanel : t.settings}
          </button>
          {open ? (
            <button className="edu-sheet-backdrop" type="button" aria-label={t.closePanel} onClick={() => setOpen(false)} />
          ) : null}
        </>
      )}
      {children}
    </div>
  );
}
