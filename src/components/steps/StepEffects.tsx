"use client";

import { useEffect, useRef } from "react";
import { LAST_STEP_KEY, rememberLastStep, type LearnPage } from "@/lib/step-flow";
import { useSaved } from "../saved/use-saved";
import { useLocationHash } from "../use-location-hash";

/**
 * 단계 쪽(/learn/*)이 함께 두는 작은 동작 (아무것도 그리지 않는다):
 *  1. 마지막으로 본 단계를 진단마다 기억 (localStorage `aig:step:v1`, 막혀 있으면 조용히 넘어간다) → 결과 화면의 '이어서 하기'
 *  2. 주소 해시(#lecture-…, #pcard-…, #term-…)가 가리키는 곳으로 스크롤. 카드 덱은 하이드레이션 뒤에야 그 카드를 보이게 하므로
 *     브라우저의 첫 해시 스크롤이 못 간다 → 보이게 된 뒤 한 번 더 맞춘다
 *  3. 하이드레이션이 끝났다는 표시 (`[data-testid="step-ready"][data-ready]`, 내 학습함을 읽은 뒤엔 `data-saved`도. E2E가 기다린다)
 */
export function StepEffects({ page, query }: { page: LearnPage; query: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  const { ready: savedReady } = useSaved();

  useEffect(() => {
    marker.current?.setAttribute("data-ready", "");
  }, []);

  useEffect(() => {
    if (page === "summary") return;
    try {
      window.localStorage.setItem(LAST_STEP_KEY, rememberLastStep(window.localStorage.getItem(LAST_STEP_KEY), query, page));
    } catch {
      /* 저장이 막혀 있으면 이어서 하기만 없다 */
    }
  }, [page, query]);

  const hash = useLocationHash();
  useEffect(() => {
    if (!hash) return;
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      /* 잘못된 인코딩은 그대로 */
    }
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el instanceof HTMLDetailsElement) el.open = true;
      const top = el.getBoundingClientRect().top;
      if (top < 56 || top > window.innerHeight * 0.6) el.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  return <span ref={marker} hidden data-testid="step-ready" data-saved={savedReady ? "" : undefined} />;
}
