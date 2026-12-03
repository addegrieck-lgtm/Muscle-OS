"use client";

import { useCallback, useEffect, useState } from "react";
import { programSchema, type Program } from "@/lib/types";

const KEY = "france2035.program.v1";

export const EMPTY_PROGRAM: Program = { version: 1, name: "Mon programme", reforms: [] };

/** Programme stocké dans le navigateur (aucune donnée envoyée à un serveur). Validé à la lecture. */
export function loadProgram(): Program {
  if (typeof window === "undefined") return EMPTY_PROGRAM;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_PROGRAM;
    const parsed = programSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY_PROGRAM;
  } catch {
    return EMPTY_PROGRAM;
  }
}

export function saveProgram(p: Program) {
  window.localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new Event("france2035:program"));
}

export function useProgram(): [Program, (p: Program) => void, boolean] {
  const [program, setProgram] = useState<Program>(EMPTY_PROGRAM);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setProgram(loadProgram());
    setReady(true);
    const sync = () => setProgram(loadProgram());
    window.addEventListener("france2035:program", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("france2035:program", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const update = useCallback((p: Program) => {
    const next = { ...p, reforms: p.reforms.map((r) => r) };
    setProgram(next);
    saveProgram(next);
  }, []);
  return [program, update, ready];
}
