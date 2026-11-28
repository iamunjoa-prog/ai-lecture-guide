"use client";

import { useSyncExternalStore } from "react";
import { parseAppPrefs, PRACTICE_PREFS_KEY, serializeAppPrefs, type AppPrefs } from "@/lib/practice-cards-ui";

/**
 * 실습 카드에서 고른 앱·생활 분야 (모든 카드에 함께 쓰인다). localStorage `aig:practice:v1`.
 * 서버·하이드레이션 중에는 null(→ 카드의 첫 앱 · 기본 분야)이고, 하이드레이션 직후 저장된 값으로 다시 그린다.
 * 저장소가 막혀 있으면 이 탭 안에서만 기억한다.
 */
let prefs: AppPrefs | null = null;
const listeners = new Set<() => void>();

function load(): AppPrefs {
  try {
    return parseAppPrefs(window.localStorage.getItem(PRACTICE_PREFS_KEY));
  } catch {
    return {};
  }
}

function snapshot(): AppPrefs {
  if (!prefs) prefs = load();
  return prefs;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === PRACTICE_PREFS_KEY) {
      prefs = load();
      listeners.forEach((fn) => fn());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePracticePrefs(): AppPrefs | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

export function updatePracticePrefs(fn: (p: AppPrefs) => AppPrefs): void {
  const next = fn(snapshot());
  prefs = next;
  try {
    window.localStorage.setItem(PRACTICE_PREFS_KEY, serializeAppPrefs(next));
  } catch {
    /* 저장이 막혀 있으면 이 탭 안에서만 기억한다 */
  }
  listeners.forEach((fn) => fn());
}
