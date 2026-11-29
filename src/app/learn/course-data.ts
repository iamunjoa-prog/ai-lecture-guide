/**
 * 진단 한 건에서 /result · /learn/* 쪽들이 함께 쓰는 값을 한 번에 만든다 (서버 전용, 순수 계산).
 * 쪽마다 필요한 것만 꺼내 쓴다.
 */
import { glossary, instructors, practiceCards, skills, theory, videos } from "@/components/catalog";
import { selectAffiliate, type AffiliateItem } from "@/lib/affiliate";
import { COURSE_LABELS, COURSES, courseHref, nextCourse } from "@/lib/course";
import { encodeDiagnosis, diagnosisHref } from "@/lib/diagnosis-state";
import { findCoverageGaps } from "@/lib/coverage";
import { glossaryById, INITIAL_TERMS, selectStarterTerms } from "@/lib/glossary";
import { journeyInputs } from "@/lib/journey";
import { cardsForCourse } from "@/lib/practice-cards-ui";
import { buildRoadmap } from "@/lib/recommend";
import { selectSkills } from "@/lib/skills";
import { theoryCountFor } from "@/lib/study-style";
import { selectTheory } from "@/lib/theory";
import affiliateJson from "@data/affiliate.json";
import type { DiagnosisResult, Level } from "@/types";

export function buildCourseData(diagnosis: DiagnosisResult) {
  const style = diagnosis.studyStyle;
  const course = diagnosis.level;
  // 이 과정의 실습 2.0 카드 (순서대로). 강의와 분리되어 있고, 관련 강의는 '더 알고 싶다면'에만 잇는다
  const courseCards = cardsForCourse(practiceCards, course);
  // 실습 위주 공부 방법의 동점 정리: 이 과정 실습 카드의 관련 강의 먼저
  const easyPracticeIds = new Set(courseCards.flatMap((c) => c.relatedLectureIds));
  const roadmap = buildRoadmap(diagnosis, videos, instructors, { easyPracticeIds });
  const roadmapVideos = roadmap.steps.flatMap((st) => st.items.map((it) => it.video));
  const byId = glossaryById(glossary);
  const starterTerms = selectStarterTerms(diagnosis, glossary, roadmapVideos);
  const theoryConcepts = selectTheory(diagnosis, theory, theoryCountFor(style));
  // 요즘 주목받는 AI 스킬: 입문 과정에는 보여 주지 않는다
  const isBeginner = course === "beginner";
  const pickedSkills = isBeginner ? [] : selectSkills(diagnosis, skills);

  const query = encodeDiagnosis(diagnosis);
  const resultHref = diagnosisHref(diagnosis);
  const next = nextCourse(course);
  const courseHrefs = Object.fromEntries(COURSES.map((c) => [c, courseHref(diagnosis, c)])) as Record<Level, string>;

  const journeySteps = journeyInputs(
    roadmap.steps,
    courseCards,
    starterTerms.slice(0, INITIAL_TERMS).map((t) => t.id),
    theoryConcepts.map((c) => c.id),
  );
  const titles: Record<string, string> = Object.fromEntries([
    ...courseCards.map((c) => [c.id, c.title] as const),
    ...roadmapVideos.map((v) => [v.id, v.title] as const),
  ]);
  /** 학습 정리의 '용어' 개수: 이 과정에서 보는 용어(시작 전 용어 + 강의 카드의 핵심 용어) */
  const courseTermIds = [...new Set([...starterTerms.map((t) => t.id), ...roadmapVideos.flatMap((v) => v.terms ?? [])])];

  return {
    diagnosis,
    style,
    course,
    levelLabel: COURSE_LABELS[course],
    isBeginner,
    query,
    resultHref,
    courseCards,
    roadmap,
    roadmapVideos,
    coverageGaps: findCoverageGaps(diagnosis, videos),
    byId,
    starterTerms,
    theoryConcepts,
    pickedSkills,
    affiliateItems: selectAffiliate(diagnosis, affiliateJson as unknown as AffiliateItem[], 2),
    next,
    courseHrefs,
    journeySteps,
    titles,
    courseTermIds,
  };
}

export type CourseData = ReturnType<typeof buildCourseData>;
