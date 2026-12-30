import { useCallback, useEffect, useRef, useState } from "react";
import type { HistoryState } from "./types";

export function createHistory<T>(present: T, maxDepth = 40): HistoryState<T> {
  return { past: [], present, future: [], maxDepth: Math.max(1, maxDepth) };
}

export function pushHistory<T>(state: HistoryState<T>, next: T): HistoryState<T> {
  const past = [...state.past, state.present];
  const trimmed = past.length > state.maxDepth ? past.slice(past.length - state.maxDepth) : past;
  return { ...state, past: trimmed, present: next, future: [] };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const past = state.past.slice(0, -1);
  return { ...state, past, present: previous, future: [state.present, ...state.future] };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const [next, ...rest] = state.future;
  return { ...state, past: [...state.past, state.present], present: next, future: rest };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function useUndoRedo<T>({
  current,
  onApply,
  enabled = true,
  maxDepth = 40,
  resetKey,
}: {
  current: T;
  onApply: (next: T) => void;
  enabled?: boolean;
  maxDepth?: number;
  resetKey?: string;
}) {
  const [stacks, setStacks] = useState<{ past: T[]; future: T[] }>({ past: [], future: [] });
  const stacksRef = useRef(stacks);
  stacksRef.current = stacks;
  const currentRef = useRef(current);
  currentRef.current = current;
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  useEffect(() => {
    const empty = { past: [] as T[], future: [] as T[] };
    stacksRef.current = empty;
    setStacks(empty);
  }, [resetKey]);

  const record = useCallback(
    (snapshotBeforeChange?: T) => {
      const snap = snapshotBeforeChange !== undefined ? snapshotBeforeChange : currentRef.current;
      const prev = stacksRef.current;
      const nextPast = [...prev.past, snap];
      const next = {
        past: nextPast.length > maxDepth ? nextPast.slice(nextPast.length - maxDepth) : nextPast,
        future: [] as T[],
      };
      stacksRef.current = next;
      setStacks(next);
    },
    [maxDepth],
  );

  const commit = useCallback(
    (next: T) => {
      record(currentRef.current);
      onApplyRef.current(next);
    },
    [record],
  );

  const undo = useCallback((): boolean => {
    const prev = stacksRef.current;
    if (prev.past.length === 0) return false;
    const previous = prev.past[prev.past.length - 1];
    const next = {
      past: prev.past.slice(0, -1),
      future: [currentRef.current, ...prev.future].slice(0, maxDepth),
    };
    stacksRef.current = next;
    setStacks(next);
    onApplyRef.current(previous);
    return true;
  }, [maxDepth]);

  const redo = useCallback((): boolean => {
    const prev = stacksRef.current;
    if (prev.future.length === 0) return false;
    const [nextVal, ...rest] = prev.future;
    const next = {
      past: [...prev.past, currentRef.current].slice(-maxDepth),
      future: rest,
    };
    stacksRef.current = next;
    setStacks(next);
    onApplyRef.current(nextVal);
    return true;
  }, [maxDepth]);

  const clear = useCallback(() => {
    const empty = { past: [] as T[], future: [] as T[] };
    stacksRef.current = empty;
    setStacks(empty);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (stacksRef.current.past.length > 0) {
          event.preventDefault();
          undo();
        }
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        if (stacksRef.current.future.length > 0) {
          event.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, redo, undo]);

  return {
    record,
    commit,
    undo,
    redo,
    clear,
    canUndo: stacks.past.length > 0,
    canRedo: stacks.future.length > 0,
    undoCount: stacks.past.length,
    redoCount: stacks.future.length,
  };
}
