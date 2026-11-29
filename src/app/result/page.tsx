import type { Metadata } from "next";
import { AppShell, ResultHero, Slide, type ResultHeroChipGroup } from "@/components/ui";
import { CourseMap } from "@/components/CourseMap";
import { AdoptCurrentCourse, CoursePreviewNote, ResultEyebrow } from "@/components/CurrentCourse";
import { ResultEmptyState } from "@/components/ResultEmptyState";
import { ResultHeroActions } from "@/components/ResultHeroActions";
import { SiteFooterLinks } from "@/components/SiteFooterLinks";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { RememberDiagnosis } from "@/components/saved/RememberDiagnosis";
import { LegacyHashRedirect } from "@/components/steps/LegacyHashRedirect";
import { StartActions } from "@/components/steps/StartActions";
import { buildConclusion } from "@/lib/conclusion";
import { COURSE_LABELS, COURSES, courseHref } from "@/lib/course";
import { decodeDiagnosis, diagnosisHref, encodeDiagnosis, type SearchParamsRecord } from "@/lib/diagnosis-state";
import { summaryLine } from "@/lib/journey";
import { DOMAIN_LABELS, GOAL_LABELS, STUDY_STYLE_LABELS } from "@/lib/questions";
import { startPlan } from "@/lib/step-flow";
import type { Level } from "@/types";

export const metadata: Metadata = {
  title: "진단 결과",
  // 진단 결과마다 주소가 달라 검색에 노출할 필요가 없다
  robots: { index: false, follow: true },
};

/**
 * 진단 결과 요약 (짧은 화면): 제목 · 결론 · 요약 한 줄(펼치면 칩) · 과정 지도 · 시작 버튼.
 * 강의·실습 목록은 여기 없다 → /learn/terms → /learn/lectures → /learn/practice → /learn/skills → /learn/summary (lib/step-flow.ts).
 * 예전 `/result?…#practice` 같은 링크는 LegacyHashRedirect가 새 단계 쪽으로 옮긴다.
 */
export default async function ResultPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const diagnosis = decodeDiagnosis(await searchParams);

  if (!diagnosis) {
    return (
      <AppShell>
        <ResultEmptyState />
      </AppShell>
    );
  }

  const course = diagnosis.level;
  const levelLabel = COURSE_LABELS[course];
  const style = diagnosis.studyStyle;
  const query = encodeDiagnosis(diagnosis);
  const resultHref = diagnosisHref(diagnosis);
  const courseHrefs = Object.fromEntries(COURSES.map((c) => [c, courseHref(diagnosis, c)])) as Record<Level, string>;

  const chipGroups: ResultHeroChipGroup[] = [
    { label: "과정", chips: [{ label: levelLabel }] },
    {
      label: "분야",
      chips:
        diagnosis.domains.length > 0 ? diagnosis.domains.map((d) => ({ label: DOMAIN_LABELS[d] })) : [{ label: "분야 미정" }],
    },
    // 목표는 고른 순서(우선순위)대로 하나씩. 목표가 여럿이면 첫 목표에 '1순위'
    {
      label: "목표",
      chips: diagnosis.goals.map((g, i) => ({
        label: GOAL_LABELS[g],
        badge: i === 0 && diagnosis.goals.length > 1 ? "1순위" : undefined,
      })),
    },
    { label: "공부 방법", chips: [{ label: STUDY_STYLE_LABELS[style] }] },
  ];
  if (diagnosis.preferKorean) chipGroups.push({ label: "언어", chips: [{ label: "한국어 우선" }] });

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <RememberDiagnosis href={resultHref} />
      <AdoptCurrentCourse course={course} href={resultHref} />
      <LegacyHashRedirect course={course} query={query} />
      {/* 키노트 히어로 */}
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar showSkills={course !== "beginner"} />
        <ResultHero
          eyebrow={<ResultEyebrow course={course} />}
          title={
            <>
              <span className="text-accent">{levelLabel}</span>에서 시작해요.
            </>
          }
          notice={<CoursePreviewNote course={course} hrefs={courseHrefs} />}
          conclusion={buildConclusion(diagnosis)}
          summary={summaryLine(
            diagnosis.domains.map((d) => DOMAIN_LABELS[d]),
            diagnosis.goals.length,
            STUDY_STYLE_LABELS[style],
          )}
          chipGroups={chipGroups}
          actions={<ResultHeroActions />}
        />
      </Slide>

      <Slide tone="light" innerClassName="pb-8">
        <CourseMap course={course} hrefs={courseHrefs} />
        <div className="mt-6" data-testid="start-area">
          <StartActions plan={startPlan(style, course)} course={course} query={query} />
        </div>
        <SiteFooterLinks exclude={course === "beginner" ? ["home", "skills"] : ["home"]} className="mt-8" />
      </Slide>
    </main>
  );
}
