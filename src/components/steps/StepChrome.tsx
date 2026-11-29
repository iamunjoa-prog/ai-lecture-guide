import Link from "next/link";
import type { ReactNode } from "react";
import { cn, IconCheck, Slide } from "@/components/ui";
import { AdoptCurrentCourse, CoursePreviewNote } from "@/components/CurrentCourse";
import { CourseCompletionRecorder } from "@/components/CourseCompletionRecorder";
import { RememberDiagnosis } from "@/components/saved/RememberDiagnosis";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import type { JourneyStepInput } from "@/lib/journey";
import {
  learnHref,
  PAGE_TITLES,
  resultPath,
  STEP_COPY,
  STEP_SHORT_LABELS,
  stepNav,
  stepsFor,
  SUMMARY_SHORT_LABEL,
  type LearnPage,
  type StepKey,
} from "@/lib/step-flow";
import type { Level, StudyStyle } from "@/types";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";
import { StepEffects } from "./StepEffects";

/**
 * 위에 붙는 단계 표시줄: ① 용어 ─ ② 강의 ─ ③ 실습 ─ ④ 스킬 ─ 정리 (입문 과정은 3단계 + 정리).
 * 어느 단계로든 바로 갈 수 있다(잠금 없음). 지금 단계는 aria-current="step". 320px에서도 한 줄.
 */
export function StepIndicator({ course, current, query }: { course: Level; current: LearnPage; query: string }) {
  const nodes: { page: LearnPage; short: string; n: number | null }[] = [
    ...stepsFor(course).map((s, i) => ({ page: s as LearnPage, short: STEP_SHORT_LABELS[s], n: i + 1 })),
    { page: "summary" as LearnPage, short: SUMMARY_SHORT_LABEL, n: null },
  ];
  return (
    <nav aria-label="학습 단계" className="sticky top-0 z-20 border-b border-border bg-bg" data-testid="step-indicator">
      <ol
        className="mx-auto grid max-w-content px-3 pb-1 pt-1.5"
        style={{ gridTemplateColumns: `repeat(${nodes.length}, minmax(0, 1fr))` }}
      >
        {nodes.map((node, i) => {
          const here = node.page === current;
          return (
            <li key={node.page} className="relative flex flex-col items-center" data-step={node.page}>
              {i > 0 && <span aria-hidden="true" className="absolute top-[17px] right-1/2 h-0.5 w-full bg-border" />}
              <Link
                href={learnHref(node.page, query)}
                aria-current={here ? "step" : undefined}
                aria-label={node.n ? `${node.n}단계 ${PAGE_TITLES[node.page]}` : PAGE_TITLES.summary}
                className="relative z-10 flex min-h-11 w-full flex-col items-center rounded-md pt-0.5 text-center"
                data-testid="step-node"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums transition-colors duration-200",
                    here
                      ? "bg-ink text-ink-fg"
                      : node.n
                        ? "border border-border-strong bg-bg text-fg-muted"
                        : "border border-dashed border-border-strong bg-bg text-fg-muted",
                  )}
                >
                  {node.n ?? <IconCheck size={14} strokeWidth={2.5} />}
                </span>
                <span aria-hidden="true" className={cn("mt-0.5 text-[12px] leading-tight", here ? "font-bold text-fg" : "font-medium text-fg-muted")}>
                  {node.short}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** 단계 맨 아래: [← 이전] [다음: … →] + 안내. 따라다니지 않는 보통 줄이다 */
export function StepFooter({ page, course, query, lastStep }: { page: LearnPage; course: Level; query: string; lastStep: StepKey }) {
  const hrefOf = (p: LearnPage | "result") => (p === "result" ? resultPath(query) : learnHref(p, query));
  if (page === "summary") {
    // 학습 정리: 마지막 단계로 돌아가는 길만 (다음 과정은 정리 본문이 안내한다)
    return (
      <nav aria-label="단계 이동" className="mx-auto w-full max-w-content px-5 pb-10 pt-2" data-testid="step-footer">
        <Link href={learnHref(lastStep, query)} className={cn(SECONDARY_CTA, "min-h-12")} data-testid="step-prev">
          ← 이전
        </Link>
      </nav>
    );
  }
  const nav = stepNav(page, course);
  return (
    <nav
      aria-label="단계 이동"
      className="mx-auto mt-6 w-full max-w-content border-t border-border px-5 pb-[max(40px,env(safe-area-inset-bottom))] pt-6"
      data-testid="step-footer"
    >
      <div className="flex gap-2.5">
        <Link href={hrefOf(nav.prev.page)} className={cn(SECONDARY_CTA, "shrink-0")} data-testid="step-prev">
          {nav.prev.label}
        </Link>
        <Link href={hrefOf(nav.next.page)} className={cn(PRIMARY_CTA, "min-w-0 flex-1 px-4")} data-testid="step-next">
          {nav.next.label}
        </Link>
      </div>
      <p className="mt-3 text-center text-[14px] leading-relaxed text-fg-muted" data-testid="step-helper">
        {nav.next.helper}
      </p>
    </nav>
  );
}

/**
 * /learn/* 공통 틀: 위 메뉴 · 단계 표시줄(붙음) · 작은 머리줄(과정 이름 + 결과로 돌아가기) · 머리말 · 내용 · 이전/다음.
 * 쪽마다 서버에서 이 틀로 감싼다(주소 쿼리를 알아야 해서 layout이 아니라 컴포넌트).
 */
export function StepShell({
  page,
  course,
  levelLabel,
  query,
  resultHref,
  courseHrefs,
  studyStyle,
  journeySteps,
  titles,
  sub,
  children,
}: {
  page: LearnPage;
  course: Level;
  levelLabel: string;
  query: string;
  resultHref: string;
  courseHrefs: Record<Level, string>;
  studyStyle: StudyStyle;
  journeySteps: JourneyStepInput[];
  titles: Record<string, string>;
  /** 머리말 아래 한 줄 (학습 정리는 저장한 개수가 들어가서 클라이언트 조각을 넘긴다) */
  sub?: ReactNode;
  children: ReactNode;
}) {
  const copy = STEP_COPY[page];
  const steps = stepsFor(course);
  return (
    <main className="flex min-h-dvh flex-col bg-bg" data-page={page}>
      <RememberDiagnosis href={resultHref} />
      <AdoptCurrentCourse course={course} href={resultHref} />
      <CourseCompletionRecorder course={course} steps={journeySteps} studyStyle={studyStyle} resultHref={resultHref} titles={titles} />
      <StepEffects page={page} query={query} />
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar showSkills={course !== "beginner"} />
      </Slide>
      <StepIndicator course={course} current={page} query={query} />
      <Slide tone="light" innerClassName="pt-1">
        <div className="flex min-h-11 items-center justify-between gap-3" data-testid="step-meta">
          <p className="text-[13px] font-medium text-fg-muted" data-testid="step-course">
            {levelLabel}
          </p>
          <Link
            href={resultHref}
            className="-mr-2 inline-flex min-h-11 items-center rounded-full px-2 text-[13px] font-medium text-fg-muted underline decoration-border-strong underline-offset-4 hover:text-fg"
            data-testid="step-back-result"
          >
            결과로 돌아가기
          </Link>
        </div>
        <CoursePreviewNote course={course} hrefs={courseHrefs} tone="light" />
        <h1
          className="display mt-1 text-[clamp(22px,6.4vw,28px)] leading-snug text-fg text-balance break-keep"
          data-testid="step-heading"
        >
          {copy.heading}
        </h1>
        {sub ?? (copy.sub && (
          <p className="mt-1.5 text-[15px] leading-relaxed text-fg-muted" data-testid="step-sub">
            {copy.sub}
          </p>
        ))}
      </Slide>
      {children}
      <StepFooter page={page} course={course} query={query} lastStep={steps[steps.length - 1]} />
    </main>
  );
}
