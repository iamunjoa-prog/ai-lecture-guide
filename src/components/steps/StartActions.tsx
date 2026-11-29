"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { cn } from "@/components/ui";
import { PRIMARY_CTA } from "./cta";
import { lastStepFor, LAST_STEP_KEY, learnHref, RESTART_LABEL, RESUME_LABEL, type StartPlan } from "@/lib/step-flow";
import type { Level } from "@/types";

function readLast(): string | null {
  try {
    return window.localStorage.getItem(LAST_STEP_KEY);
  } catch {
    return null;
  }
}
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/**
 * 결과 화면 시작 버튼. 공부 방법이 버튼만 바꾼다 (lib/step-flow.ts `startPlan`).
 * 이미 단계를 보기 시작했으면(마지막으로 본 단계를 기억해 둠) 기본 버튼이 '이어서 하기 →'(그 단계)로 바뀌고
 * 작은 링크 '처음부터 시작하기'가 생긴다. 서버·하이드레이션 중에는 항상 기본 버튼.
 */
export function StartActions({ plan, course, query }: { plan: StartPlan; course: Level; query: string }) {
  const raw = useSyncExternalStore(subscribe, readLast, () => null);
  const last = lastStepFor(raw, query, course);

  const primary = last
    ? { label: RESUME_LABEL, href: learnHref(last, query) }
    : { label: plan.primary.label, href: learnHref(plan.primary.page, query) };
  const secondary = last
    ? { label: RESTART_LABEL, href: learnHref(plan.primary.page, query) }
    : plan.secondary
      ? { label: plan.secondary.label, href: learnHref(plan.secondary.page, query) }
      : null;

  return (
    <div className="flex flex-col items-center" data-testid="start-actions" data-resume={last ? "" : undefined}>
      <Link href={primary.href} className={cn(PRIMARY_CTA, "w-full")} data-testid="start-primary">
        {primary.label}
      </Link>
      <p className="mt-3 text-center text-[14px] leading-relaxed text-fg-muted" data-testid="start-helper">
        {plan.helper}
      </p>
      {secondary && (
        <Link
          href={secondary.href}
          className="mt-1 inline-flex min-h-11 items-center rounded-full px-3 text-[15px] font-medium text-fg underline decoration-border-strong underline-offset-4"
          data-testid="start-secondary"
        >
          {secondary.label}
        </Link>
      )}
    </div>
  );
}
