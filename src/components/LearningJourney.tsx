"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { cn, IconArrowRight, IconCheck } from "@/components/ui";
import { completionHref, COURSE_LABELS, nextCourse } from "@/lib/course";
import {
  buildJourney,
  practiceStepAnchorId,
  stepAccessibleName,
  stepAnchorId,
  stepDetailLine,
  stepExtraCount,
  stepRuleLine,
  type JourneyStepInput,
} from "@/lib/journey";
import { completionOf, HIGHLIGHT_MAX, recordCourseCompletion } from "@/lib/saved";
import { journeyTarget, PROGRESS_HINTS } from "@/lib/study-style";
import type { Level, StudyStyle } from "@/types";
import { switchCurrentCourse } from "./CurrentCourse";
import { showToast } from "./saved/toast";
import { nowIso, updateSaved, useSaved } from "./saved/use-saved";

/**
 * 내 학습 여정: 지금 과정의 [1단계] → [2단계] → [3단계]
 * - 단계 완료 = 강의 1개 '다 봤어요' + 실습 1개 '완료' (개념 위주면 3분 이론 '읽었어요'가 실습을 대신할 수 있다). lib/journey.ts
 * - 모든 단계를 마치면 과정 수료: 내 학습함에 수료 기록(그때의 요약)을 남기고 수료 카드로 가는 길과 다음 과정을 보여 준다
 * - 서버·하이드레이션 중에는 진행 0
 */
export function LearningJourney({
  course,
  steps,
  studyStyle = "all",
  resultHref,
  nextHref,
  titles,
}: {
  course: Level;
  steps: JourneyStepInput[];
  studyStyle?: StudyStyle;
  /** 지금 과정 결과 주소 (수료 기록에 남긴다) */
  resultHref: string;
  /** 다음 과정 결과 주소 (심화면 없음) */
  nextHref?: string;
  /** 수료 카드 '배운 것'에 쓰는 이름: 실습 카드 id · 강의 id → 제목 */
  titles: Record<string, string>;
}) {
  const uid = useId();
  const { state, ready, available } = useSaved();
  const loaded = ready && available;
  const journey = buildJourney(course, steps, loaded ? state : null, studyStyle);
  const toPractice = journeyTarget(studyStyle) === "practice";
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? Math.min(journey.activeIndex, journey.steps.length - 1);
  const step = journey.steps[selected];
  const detailId = `${uid}-detail`;
  const recorded = loaded ? completionOf(state, course) : undefined;
  const next = nextCourse(course);

  // 과정을 처음 마친 순간: 수료 기록 (그때의 요약을 남겨 두면 나중에 다시 볼 수 있다)
  useEffect(() => {
    if (!loaded || !journey.allDone || recorded) return;
    const done = new Set(state.practiceDone.map((p) => p.id));
    const doneLectures = new Set(state.lectures.filter((l) => l.status === "done").map((l) => l.id));
    const practiceTitles = steps.flatMap((s) => s.practiceIds).filter((id) => done.has(id)).map((id) => titles[id]);
    const lectureTitles = steps.flatMap((s) => s.lectureIds).filter((id) => doneLectures.has(id)).map((id) => titles[id]);
    const highlights = [...new Set([...practiceTitles, ...lectureTitles].filter(Boolean))].slice(0, HIGHLIGHT_MAX);
    const ok = updateSaved((s) =>
      recordCourseCompletion(
        s,
        {
          course,
          href: resultHref,
          lectures: journey.lecturesDone,
          practices: journey.practicesDone,
          concepts: journey.conceptsRead,
          highlights,
        },
        nowIso(),
      ),
    );
    if (ok) showToast(`${COURSE_LABELS[course]}을 마쳤어요`, "ok");
  }, [loaded, journey.allDone, recorded, course, resultHref, steps, titles, state, journey.lecturesDone, journey.practicesDone, journey.conceptsRead]);

  return (
    <section aria-labelledby={`${uid}-title`} className="pt-6 pb-2" data-testid="journey" data-ready={ready ? "" : undefined}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`${uid}-title`} className="text-[17px] font-bold tracking-[-0.02em] text-fg">
          내 학습 여정 · {COURSE_LABELS[course]}
        </h2>
        <p className="shrink-0 text-[13px] text-fg-muted tabular-nums" data-testid="journey-total">
          단계 {journey.stepsDone}/{journey.steps.length}
        </p>
      </div>

      <ol
        aria-label="학습 단계"
        className="mt-3 grid"
        style={{ gridTemplateColumns: `repeat(${journey.steps.length}, minmax(0, 1fr))` }}
        data-testid="journey-steps"
      >
        {journey.steps.map((s, i) => {
          const current = i === journey.activeIndex;
          const isSel = selected === i;
          return (
            <li
              key={s.label}
              className="relative flex flex-col items-center"
              aria-current={current ? "step" : undefined}
              data-node="step"
              data-complete={s.complete ? "" : undefined}
            >
              {i > 0 && (
                <span aria-hidden="true" className="absolute top-[15px] right-1/2 h-0.5 w-full bg-border">
                  <span
                    className="block h-full origin-left bg-accent transition-transform duration-500"
                    style={{ transform: `scaleX(${journey.steps[i - 1].complete ? 1 : 0})` }}
                  />
                </span>
              )}
              <button
                type="button"
                aria-pressed={isSel}
                aria-controls={detailId}
                aria-label={stepAccessibleName(s, current)}
                onClick={() => setPicked(i)}
                className="group flex min-h-11 w-full flex-col items-center rounded-md px-0.5 pt-0.5 text-center"
                data-testid="journey-step"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 flex size-7 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums transition-colors duration-300",
                    s.complete
                      ? "bg-accent text-accent-fg"
                      : current
                        ? "border-2 border-accent bg-bg text-accent-ink"
                        : "border border-border-strong bg-bg text-fg-muted",
                    isSel && "ring-2 ring-fg/25 ring-offset-2 ring-offset-bg",
                  )}
                >
                  {s.complete ? <IconCheck size={15} strokeWidth={2.5} /> : s.number}
                </span>
                <span aria-hidden="true" className={cn("mt-1.5 text-[11px] font-medium", current ? "text-accent-ink" : "text-fg-muted")}>
                  {s.number}단계
                </span>
                <span
                  aria-hidden="true"
                  className={cn("text-[12px] leading-tight break-keep", isSel ? "font-semibold text-fg" : "font-medium text-fg-muted")}
                >
                  {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* 고른 단계 상세 */}
      <div id={detailId} aria-live="polite" className="mt-3 rounded-xl bg-surface-2 px-4 pt-3 pb-1" data-testid="journey-detail">
        {step && (
          <>
            <p className="flex flex-wrap items-center gap-x-2 text-[15px] font-semibold text-fg">
              {step.number}단계 · {step.label}
              {step.complete ? (
                <span className="text-[12px] font-semibold text-accent-ink">완료</span>
              ) : (
                selected === journey.activeIndex && <span className="text-[12px] font-semibold text-accent-ink">지금 할 단계</span>
              )}
            </p>
            <p className="mt-0.5 text-[13px] text-fg-muted tabular-nums" data-testid="journey-detail-line">
              {stepDetailLine(step)}
              {step.termsSaved > 0 && ` (용어 ${step.termsSaved}개 저장)`}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="journey-rule" aria-label={stepRuleLine(step)}>
              <span className="text-[12px] font-semibold text-fg-muted">완료 조건</span>
              <Req met={step.lectureMet} label="강의 1개" />
              {step.needsPractice && (
                <Req met={step.practiceMet} label={step.conceptCounts ? (step.practices > 0 ? "실습 또는 3분 이론 1개" : "3분 이론 1개") : "실습 1개"} />
              )}
            </div>
            {step.complete && stepExtraCount(step) > 0 && (
              <p className="mt-1 text-[13px] text-fg-muted" data-testid="journey-extra">
                남은 {stepExtraCount(step)}개는 더 하기(선택)예요.
              </p>
            )}
            {journey.stepsDone === 0 && !step.lectureMet && step.practicesDone === 0 && (
              <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted" data-testid="journey-hint">
                {PROGRESS_HINTS[studyStyle]}
              </p>
            )}
            {picked !== null || step.number > 1 || toPractice ? (
              <a
                href={`#${toPractice && step.practices > 0 ? practiceStepAnchorId(step.number) : stepAnchorId(step.number)}`}
                className="mt-1 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-accent-ink"
                data-testid="journey-goto"
              >
                {toPractice && step.practices > 0 ? "이 단계 실습 보기" : "이 단계 강의 보기"}
                <IconArrowRight size={15} strokeWidth={2} />
              </a>
            ) : (
              <div className="h-3" />
            )}
          </>
        )}
      </div>

      {journey.allDone && (
        <div className="mt-3 rounded-xl border border-accent px-4 py-4" data-testid="journey-done">
          <p className="text-[16px] font-bold text-fg">{COURSE_LABELS[course]}을 마쳤어요</p>
          <p className="mt-0.5 text-[14px] leading-relaxed text-fg-muted">
            모든 단계에서 강의와 실습을 하나씩 해냈어요. 남은 것은 더 하기(선택)로 언제든 볼 수 있어요.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href={completionHref(course)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-[15px] font-semibold text-ink-fg transition-colors duration-200 hover:bg-ink-hover"
              data-testid="journey-badge"
            >
              수료 카드 보기
            </Link>
            {next && nextHref && (
              <Link
                href={nextHref}
                onClick={() => switchCurrentCourse(next)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-strong px-5 text-[15px] font-semibold text-fg"
                data-testid="journey-next-course"
              >
                다음 과정 시작하기 · {COURSE_LABELS[next]}
                <IconArrowRight size={16} strokeWidth={2} />
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Req({ met, label }: { met: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-[13px] font-semibold",
        met ? "border-transparent bg-accent-soft text-accent-soft-fg" : "border-border-strong text-fg-muted",
      )}
      data-met={met ? "" : undefined}
    >
      {met ? <IconCheck size={13} strokeWidth={2.5} /> : <span aria-hidden="true" className="size-2 rounded-full border border-current" />}
      {label}
      <span className="sr-only">{met ? " 완료" : " 남음"}</span>
    </span>
  );
}
