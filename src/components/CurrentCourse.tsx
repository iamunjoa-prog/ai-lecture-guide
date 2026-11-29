"use client";

import Link from "next/link";
import { useEffect } from "react";
import { cn } from "@/components/ui";
import { adoptCourse, COURSE_LABELS, currentCourseLine } from "@/lib/course";
import { takeFreshResult } from "@/lib/diagnosis-state";
import { setCurrentCourse } from "@/lib/saved";
import type { Level } from "@/types";
import { showToast } from "./saved/toast";
import { getSavedStore, nowIso, updateSaved, useSaved } from "./saved/use-saved";

/**
 * 지금 과정 (내 학습함 `course.current`). 과정 지도로 다른 과정을 여는 것은 미리 보기라 바꾸지 않는다.
 * 저장을 읽기 전·지금 과정이 아직 없으면 보는 과정을 지금 과정으로 본다.
 */
export function useCurrentCourse(viewing: Level): { current: Level; previewing: boolean; loaded: boolean } {
  const { state, ready, available } = useSaved();
  const loaded = ready && available;
  const current = (loaded ? state.course?.current : undefined) ?? viewing;
  return { current, previewing: current !== viewing, loaded };
}

/** 결과 화면을 열 때: 방금 마친 진단의 결과거나 지금 과정이 없으면 이 과정을 지금 과정으로 (course.ts `adoptCourse`) */
export function AdoptCurrentCourse({ course, href }: { course: Level; href: string }) {
  useEffect(() => {
    const fresh = takeFreshResult(href);
    getSavedStore().update((s) => {
      const next = adoptCourse(s.course?.current, course, fresh);
      return next ? setCurrentCourse(s, next, nowIso()) : s;
    });
  }, [course, href]);
  return null;
}

/** 지금 과정을 바꾼다 ('이 과정으로 바꾸기' · '다음 과정 시작하기') */
export function switchCurrentCourse(course: Level): boolean {
  return updateSaved((s) => setCurrentCourse(s, course, nowIso()));
}

/**
 * 미리 보는 중 안내 (결과 히어로, 어두운 무대 위).
 * "지금 과정은 {지금 과정}이에요 · [지금 과정으로 돌아가기] [이 과정으로 바꾸기]". 지금 과정을 보고 있으면 아무것도 그리지 않는다.
 */
export function CoursePreviewNote({
  course,
  hrefs,
  tone = "stage",
}: {
  course: Level;
  hrefs: Record<Level, string>;
  /** stage: 어두운 무대 위 (진단 결과) · light: 흰 본문 위 (학습 단계 쪽) */
  tone?: "stage" | "light";
}) {
  const { current, previewing } = useCurrentCourse(course);
  if (!previewing) return null;
  const light = tone === "light";
  return (
    <div
      className={cn("mt-2 flex flex-wrap items-center gap-x-3 text-[14px] leading-snug", light ? "text-fg-muted" : "text-stage-muted")}
      data-testid="course-preview"
    >
      <span>{currentCourseLine(current)} ·</span>
      <Link
        href={hrefs[current]}
        className={cn(
          "inline-flex min-h-11 items-center font-semibold underline underline-offset-4",
          light ? "text-fg decoration-border-strong" : "text-stage-fg decoration-stage-muted",
        )}
        data-testid="course-preview-back"
      >
        지금 과정으로 돌아가기
      </Link>
      <button
        type="button"
        onClick={() => {
          if (switchCurrentCourse(course)) showToast(`지금 과정을 ${COURSE_LABELS[course]}으로 바꿨어요`, "ok");
        }}
        className="group inline-flex min-h-11 items-center"
        data-testid="course-preview-switch"
      >
        <span
          className={cn(
            "rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors duration-200",
            light ? "border-border-strong text-fg group-hover:border-fg-subtle" : "border-stage-border text-stage-fg group-hover:border-stage-muted",
          )}
        >
          이 과정으로 바꾸기
        </span>
      </button>
    </div>
  );
}

/** 히어로 라벨: 지금 과정이면 "진단 완료", 미리 보는 중이면 "과정 미리 보기" */
export function ResultEyebrow({ course }: { course: Level }) {
  const { previewing } = useCurrentCourse(course);
  return <>{previewing ? "과정 미리 보기" : "진단 완료"}</>;
}
