"use client";

import Link from "next/link";
import { cn, IconArrowRight, IconCheck } from "@/components/ui";
import { buildCourseMap, completionHref, COURSE_DESCRIPTIONS, COURSES, courseNodeName, courseNodeTag, recommendHint } from "@/lib/course";
import type { Level } from "@/types";
import { useCurrentCourse } from "./CurrentCourse";
import { useSaved } from "./saved/use-saved";

/**
 * 과정 지도: 입문 → 활용 → 응용 → 심화. 결과 화면과 학습 정리에 있다.
 * - 모든 과정을 언제든 열 수 있다(잠금 없음): 노드 = 같은 진단으로 `l=`만 바꾼 결과 주소
 * - 지금 과정(내 학습함 `course.current`) = '지금', 다른 과정을 열어 보는 중이면 그 과정 = '보는 중'(미리 보기, 지금 과정은 그대로)
 * - 수료한 과정 = ✓ (내 학습함 `completedCourses`), 지금 과정 다음 과정에는 추천 안내만
 * - 지금 과정은 이 지도가 바꾸지 않는다: 진단 결과 · '다음 과정 시작하기' · '이 과정으로 바꾸기'만 바꾼다 (CurrentCourse.tsx)
 * 서버·하이드레이션 중에는 수료 표시 없이 그리고, 브라우저 저장을 읽은 뒤 채운다.
 */
export function CourseMap({ course, hrefs }: { course: Level; hrefs: Record<Level, string> }) {
  const { state, ready, available } = useSaved();
  const loaded = ready && available;
  const { current, previewing } = useCurrentCourse(course);
  const completed = new Set(loaded ? state.completedCourses.map((c) => c.course) : []);
  const nodes = buildCourseMap(current, completed, (c) => hrefs[c], course);
  const currentDone = completed.has(current);
  const viewingDone = completed.has(course);
  const next = nodes.find((n) => n.recommended);

  return (
    <nav aria-labelledby="course-map-title" className="pt-5" data-testid="course-map" data-ready={ready ? "" : undefined}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="course-map-title" className="text-[17px] font-bold tracking-[-0.02em] text-fg">
          과정 지도
        </h2>
        <p className="shrink-0 text-[13px] text-fg-muted">언제든 다른 과정을 열 수 있어요</p>
      </div>
      <ol className="mt-3 grid grid-cols-4" data-testid="course-map-nodes">
        {nodes.map((n, i) => (
          <li key={n.course} className="relative flex flex-col items-center" data-course={n.course} data-done={n.done ? "" : undefined}>
            {i > 0 && (
              <span aria-hidden="true" className="absolute top-[15px] right-1/2 h-0.5 w-full bg-border">
                <span
                  className="block h-full origin-left bg-brand transition-transform duration-500"
                  style={{ transform: `scaleX(${nodes[i - 1].done ? 1 : 0})` }}
                />
              </span>
            )}
            <Link
              href={n.href}
              aria-current={n.viewing ? "page" : undefined}
              aria-label={courseNodeName(n, currentDone)}
              className="flex min-h-11 w-full flex-col items-center rounded-md px-0.5 pt-0.5 text-center"
              data-testid="course-node"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "relative z-10 flex size-7 items-center justify-center rounded-full text-[12px] font-semibold transition-colors duration-300",
                  n.done
                    ? "bg-brand text-ink-fg"
                    : n.current
                      ? "border-2 border-accent bg-bg text-fg"
                      : "border border-border-strong bg-bg text-fg-muted",
                  n.viewing && !n.current && "ring-2 ring-fg/25 ring-offset-2 ring-offset-bg",
                )}
              >
                {n.done ? <IconCheck size={15} strokeWidth={2.5} /> : COURSES.indexOf(n.course) + 1}
              </span>
              <span aria-hidden="true" className={cn("mt-1.5 text-[14px] leading-tight", n.current || n.viewing ? "font-bold text-fg" : "font-medium text-fg-muted")}>
                {n.short}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "text-[11px] leading-tight",
                  n.current ? "rounded-full bg-accent-soft px-2 py-0.5 font-bold text-accent-soft-fg" : n.viewing ? "font-semibold text-fg" : "text-fg-muted",
                )}
                data-testid="course-node-tag"
              >
                {courseNodeTag(n)}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 border-b border-border pb-1" data-testid="course-map-detail">
        {previewing ? (
          <p className="min-w-0 py-2 text-[14px] leading-snug text-fg-muted" data-testid="course-map-preview">
            {COURSE_DESCRIPTIONS[course]}
          </p>
        ) : next ? (
          <p className="min-w-0 py-2 text-[14px] leading-snug text-fg-muted" data-testid="course-map-hint">
            <Link href={next.href} className="font-semibold text-fg underline decoration-border-strong underline-offset-4">
              {next.label}
            </Link>{" "}
            · {recommendHint(currentDone)}
          </p>
        ) : (
          <p className="min-w-0 py-2 text-[14px] leading-snug text-fg-muted">{COURSE_DESCRIPTIONS[course]}</p>
        )}
        {viewingDone && (
          <Link
            href={completionHref(course)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-[14px] font-semibold text-brand"
            data-testid="course-map-badge"
          >
            수료 카드 보기
            <IconArrowRight size={15} strokeWidth={2} />
          </Link>
        )}
      </div>
    </nav>
  );
}
