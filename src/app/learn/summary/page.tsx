import { LearnSummary, SummarySub, type SummaryData } from "@/components/steps/LearnSummary";
import { StepShell } from "@/components/steps/StepChrome";
import type { SearchParamsRecord } from "@/lib/diagnosis-state";
import { stepsFor } from "@/lib/step-flow";
import { LearnEmpty, learnMetadata, loadCourse, shellProps } from "../shared";

export const metadata = learnMetadata("summary");

/** 학습 정리: 단계별 진행 · 수료 상태 · 과정 지도와 다음 과정 · 다시 진단 */
export default async function SummaryPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const data = loadCourse(await searchParams);
  if (!data) return <LearnEmpty />;
  const summary: SummaryData = {
    course: data.course,
    studyStyle: data.style,
    query: data.query,
    steps: stepsFor(data.course),
    journeySteps: data.journeySteps,
    termIds: data.courseTermIds,
    conceptIds: data.theoryConcepts.map((c) => c.id),
    skillCount: data.pickedSkills.length,
    courseHrefs: data.courseHrefs,
    nextCourse: data.next,
  };
  return (
    <StepShell page="summary" {...shellProps(data)} sub={<SummarySub data={summary} />}>
      <LearnSummary data={summary} />
    </StepShell>
  );
}
