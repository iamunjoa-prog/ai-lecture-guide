"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn, IconArrowRight, IconCheck, Slide } from "@/components/ui";
import { CourseMap } from "@/components/CourseMap";
import { switchCurrentCourse } from "@/components/CurrentCourse";
import { useRestartDiagnosis } from "@/components/ResultHeroActions";
import { SiteFooterLinks } from "@/components/SiteFooterLinks";
import { completionHref, COURSE_LABELS } from "@/lib/course";
import { buildJourney, type JourneyStepInput } from "@/lib/journey";
import { conceptSubstitutes } from "@/lib/study-style";
import { countIn, learnHref, PAGE_TITLES, summarySub, type StepKey } from "@/lib/step-flow";
import type { Level, StudyStyle } from "@/types";
import { useSaved } from "../saved/use-saved";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";

export interface SummaryData {
  course: Level;
  studyStyle: StudyStyle;
  query: string;
  steps: StepKey[];
  journeySteps: JourneyStepInput[];
  /** 이 과정에서 보는 용어 id (시작 전 용어 + 강의 카드 핵심 용어) */
  termIds: string[];
  /** 3분 이론 개념 id */
  conceptIds: string[];
  /** 스킬 단계에서 보여 주는 개수 (입문 과정은 0) */
  skillCount: number;
  courseHrefs: Record<Level, string>;
  nextCourse: Level | null;
}

/** 이 브라우저의 내 학습함에서 읽은 이 과정의 진행 */
function useProgress(d: SummaryData) {
  const { state, ready, available } = useSaved();
  const loaded = ready && available;
  const journey = buildJourney(d.course, d.journeySteps, loaded ? state : null, d.studyStyle);
  const savedTerms = new Set(loaded ? state.terms.map((t) => t.id) : []);
  const readConcepts = new Set(loaded ? state.theoryRead.map((t) => t.id) : []);
  const lectureTotal = new Set(d.journeySteps.flatMap((s) => s.lectureIds)).size;
  const practiceTotal = new Set(d.journeySteps.flatMap((s) => s.practiceIds)).size;
  return {
    ready,
    journey,
    lectures: { done: journey.lecturesDone, total: lectureTotal },
    practices: { done: journey.practicesDone, total: practiceTotal },
    terms: { done: countIn(d.termIds, savedTerms), total: new Set(d.termIds).size },
    concepts: { done: countIn(d.conceptIds, readConcepts), total: new Set(d.conceptIds).size },
  };
}

/** 머리말 아래 한 줄: 저장한 개수 (읽기 전에는 자리만 잡아 둔다) */
export function SummarySub({ data }: { data: SummaryData }) {
  const p = useProgress(data);
  return (
    <p className={cn("mt-1.5 text-[15px] leading-relaxed text-fg-muted", !p.ready && "invisible")} data-testid="summary-sub" aria-live="polite">
      {summarySub({ lectures: p.lectures.done, practices: p.practices.done, terms: p.terms.done })}
    </p>
  );
}

const rowCls =
  "flex min-h-16 w-full items-center gap-3 border-b border-border py-3 text-left transition-colors duration-200 hover:bg-surface-2";

/** 학습 정리 본문: 단계별 진행 · 과정 수료 상태 · 과정 지도 · 다음 과정 · 다시 진단 */
export function LearnSummary({ data }: { data: SummaryData }) {
  const p = useProgress(data);
  const restart = useRestartDiagnosis();
  const { course, query, courseHrefs, nextCourse } = data;
  const { journey } = p;
  const href = (s: StepKey) => learnHref(s, query);

  const rows: { step: StepKey; n: number; detail: string; done: boolean }[] = data.steps.map((step, i) => {
    switch (step) {
      case "terms": {
        const parts = [`용어 ${p.terms.done}/${p.terms.total}개 저장`];
        if (p.concepts.total > 0) parts.push(`개념 ${p.concepts.done}/${p.concepts.total}개 읽음`);
        const done = p.terms.total + p.concepts.total > 0 && p.terms.done === p.terms.total && p.concepts.done === p.concepts.total;
        return { step, n: i + 1, detail: parts.join(", "), done };
      }
      case "lectures":
        return {
          step,
          n: i + 1,
          detail: `강의 ${p.lectures.done}/${p.lectures.total}개 다 봤어요`,
          done: p.lectures.total > 0 && p.lectures.done === p.lectures.total,
        };
      case "practice":
        return {
          step,
          n: i + 1,
          detail: `실습 ${p.practices.done}/${p.practices.total}개 완료`,
          done: p.practices.total > 0 && p.practices.done === p.practices.total,
        };
      case "skills":
        return { step, n: i + 1, detail: `요즘 주목받는 활용법 ${data.skillCount}가지를 골랐어요`, done: false };
    }
  });

  return (
    <>
      <Slide tone="light" innerClassName="pt-5 pb-2">
        <ol aria-label="단계별 진행" className="border-t border-border" data-testid="summary-steps" data-ready={p.ready ? "" : undefined}>
          {rows.map((r) => (
            <li key={r.step} data-step={r.step} data-done={r.done ? "" : undefined}>
              <Link href={href(r.step)} className={rowCls} data-testid="summary-step">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold tabular-nums",
                    r.done ? "bg-accent text-accent-fg" : "border border-border-strong text-fg-muted",
                  )}
                >
                  {r.done ? <IconCheck size={16} strokeWidth={2.5} /> : r.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold text-fg">
                    {PAGE_TITLES[r.step]}
                  </span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-fg-muted tabular-nums" data-testid="summary-step-detail">
                    {r.detail}
                    {r.done && <span className="sr-only"> (모두 마쳤어요)</span>}
                  </span>
                </span>
                <IconArrowRight size={16} strokeWidth={2} className="shrink-0 text-fg-muted" />
              </Link>
            </li>
          ))}
        </ol>

        <CourseStatus course={course} journeyDone={journey.allDone} stepsDone={journey.stepsDone} stepTotal={journey.steps.length} style={data.studyStyle} lecturesHref={href("lectures")} />
      </Slide>

      <Slide tone="light" innerClassName="pb-2">
        <CourseMap course={course} hrefs={courseHrefs} />
        <div className="mt-5 flex flex-col items-stretch gap-2.5">
          {nextCourse && (
            <Link
              href={courseHrefs[nextCourse]}
              onClick={() => switchCurrentCourse(nextCourse)}
              className={journey.allDone ? PRIMARY_CTA : SECONDARY_CTA}
              data-testid="summary-next-course"
            >
              다음 과정 시작하기 · {COURSE_LABELS[nextCourse]}
            </Link>
          )}
          <button
            type="button"
            onClick={restart}
            className="inline-flex min-h-11 items-center justify-center rounded-full px-3 text-[15px] font-medium text-fg-muted underline decoration-border-strong underline-offset-4 hover:text-fg"
            data-testid="summary-restart"
          >
            다시 진단
          </button>
        </div>
        <SiteFooterLinks exclude={course === "beginner" ? ["home", "skills"] : ["home"]} className="mt-6" />
      </Slide>
    </>
  );
}

function CourseStatus({
  course,
  journeyDone,
  stepsDone,
  stepTotal,
  style,
  lecturesHref,
}: {
  course: Level;
  journeyDone: boolean;
  stepsDone: number;
  stepTotal: number;
  style: StudyStyle;
  lecturesHref: string;
}): ReactNode {
  const label = COURSE_LABELS[course];
  if (journeyDone) {
    return (
      <div className="mt-5 rounded-xl border border-accent px-4 py-4" data-testid="summary-done">
        <p className="text-[16px] font-bold text-fg">{label}을 마쳤어요</p>
        <p className="mt-0.5 text-[14px] leading-relaxed text-fg-muted">
          모든 단계에서 강의와 실습을 하나씩 해냈어요. 수료 카드는 언제든 다시 볼 수 있어요.
        </p>
        <Link
          href={completionHref(course)}
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-[15px] font-semibold text-ink-fg transition-colors duration-200 hover:bg-ink-hover"
          data-testid="summary-badge"
        >
          수료 카드 보기
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-5 rounded-xl bg-surface-2 px-4 py-4" data-testid="summary-progress">
      <p className="text-[15px] font-semibold text-fg tabular-nums" data-testid="summary-stage-count">
        {label} 단계 {stepsDone}/{stepTotal} 완료
      </p>
      <p className="mt-0.5 text-[14px] leading-relaxed text-fg-muted">
        단계마다 강의 1개와 {conceptSubstitutes(style) ? "실습이나 3분 이론 1개" : "실습 1개"}를 마치면 과정을 수료해요.
      </p>
      <Link href={lecturesHref} className="mt-1 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-accent-ink">
        내 학습 여정 보기
        <IconArrowRight size={15} strokeWidth={2} />
      </Link>
    </div>
  );
}
