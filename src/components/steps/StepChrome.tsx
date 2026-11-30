import Link from "next/link";
import type { ReactNode } from "react";
import { cn, Slide } from "@/components/ui";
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
 * 위에 붙는 쪽 이동 탭: 용어 · 강의 · 실습 · 스킬 · 정리 (입문 과정은 스킬 없음).
 * '어느 쪽을 보고 있나'(이동)만 알려 준다. 진도(얼마나 했나)는 '내 진도' 블록이 따로 보여 준다.
 * 숫자·동그라미 없이 글자 + 밑줄, 사이에 작은 '›'로 순서를 보여 주고 지금 바로 다음 쪽에만 '다음' 꼬리표를 붙인다.
 * (지나온 쪽에 ✓를 달지 않는다: 지나감 ≠ 해냄.) 어느 쪽으로든 바로 갈 수 있다(잠금 없음). 지금 쪽은 aria-current="page".
 */
export function StepIndicator({ course, current, query }: { course: Level; current: LearnPage; query: string }) {
  const nodes: { page: LearnPage; short: string }[] = [
    ...stepsFor(course).map((s) => ({ page: s as LearnPage, short: STEP_SHORT_LABELS[s] })),
    { page: "summary" as LearnPage, short: SUMMARY_SHORT_LABEL },
  ];
  return (
    <nav aria-label="학습 쪽 이동" className="sticky top-0 z-20 border-b border-border bg-bg" data-testid="step-indicator">
      <ul
        className="mx-auto grid max-w-content px-3"
        style={{ gridTemplateColumns: `repeat(${nodes.length}, minmax(0, 1fr))` }}
      >
        {nodes.map((node, i) => {
          const here = node.page === current;
          const curIdx = nodes.findIndex((n) => n.page === current);
          const isNext = i === curIdx + 1;
          return (
            <li key={node.page} className="relative flex" data-step={node.page}>
              {i > 0 ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[14px] leading-none text-fg-muted/60"
                >
                  ›
                </span>
              ) : null}
              <Link
                href={learnHref(node.page, query)}
                aria-current={here ? "page" : undefined}
                aria-label={isNext ? `${PAGE_TITLES[node.page]}, 다음 단계` : PAGE_TITLES[node.page]}
                className="relative flex min-h-12 w-full items-center justify-center px-1 text-center"
                data-testid="step-node"
              >
                {isNext ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0.5 text-center text-[11px] leading-none text-fg-muted"
                    data-testid="step-next-caption"
                  >
                    다음
                  </span>
                ) : null}
                <span
                  aria-hidden="true"
                  data-testid="step-label"
                  className={cn(
                    "border-b-[3px] py-2 text-[15px] leading-tight break-keep transition-colors duration-200",
                    here ? "border-ink font-bold text-fg" : "border-transparent font-medium text-fg-muted",
                  )}
                >
                  {node.short}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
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
