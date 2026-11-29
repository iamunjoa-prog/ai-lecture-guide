import type { Metadata } from "next";
import { AppShell } from "@/components/ui";
import { ResultEmptyState } from "@/components/ResultEmptyState";
import { decodeDiagnosis, type SearchParamsRecord } from "@/lib/diagnosis-state";
import { PAGE_TITLES, type LearnPage } from "@/lib/step-flow";
import { buildCourseData, type CourseData } from "./course-data";

/** 단계 쪽 메타데이터 (진단 결과마다 주소가 달라 색인하지 않는다) */
export const learnMetadata = (page: LearnPage): Metadata => ({
  title: PAGE_TITLES[page],
  robots: { index: false, follow: true },
});

/** 주소 쿼리 → 진단 + 공통 값. 잘못된 주소면 null (쪽에서 안내 화면을 그린다) */
export function loadCourse(params: SearchParamsRecord): CourseData | null {
  const diagnosis = decodeDiagnosis(params);
  return diagnosis ? buildCourseData(diagnosis) : null;
}

export function LearnEmpty() {
  return (
    <AppShell>
      <ResultEmptyState />
    </AppShell>
  );
}

/** StepShell에 넘기는 공통 속성 */
export function shellProps(data: CourseData) {
  return {
    course: data.course,
    levelLabel: data.levelLabel,
    query: data.query,
    resultHref: data.resultHref,
    courseHrefs: data.courseHrefs,
    studyStyle: data.style,
    journeySteps: data.journeySteps,
    titles: data.titles,
  };
}
