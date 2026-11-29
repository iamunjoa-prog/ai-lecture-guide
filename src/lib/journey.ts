/**
 * 강의 쪽 '내 학습 여정' = 지금 과정의 로드맵 단계 (순수 함수).
 *
 *   [1단계] → [2단계] → [3단계]   (과정 지도는 그 위에 따로: course.ts · CourseMap)
 *
 * 수료 규칙 (느슨함, 2026-11-28 오너 결정)
 *  - 단계 완료 = 그 단계 강의 1개 이상 '다 봤어요' + 그 단계 실습 카드 1개 이상 '완료'
 *    · 개념이 주인공인 공부 방법(theory · practice_theory)은 그 단계의 3분 이론 '읽었어요' 1개가 실습을 대신할 수 있다
 *    · 그 단계에 실습 카드가 없으면(그리고 대신할 개념도 없으면) 강의 1개면 된다
 *  - 과정 수료 = 모든 단계 완료. 단계의 나머지 강의·실습·개념은 '더 하기(선택)'
 *  - 실습 카드는 순서로 단계에 놓인다(1→1단계, 2→2단계, 3·4→3단계, course.ts `stepIndexForOrder`). 개념도 같은 규칙
 *  - 용어는 개수와 저장한 개수만 정보로 보여 주고, 완료에는 넣지 않는다 (저장만으로는 익혔는지 알 수 없어서)
 *  - 지금 단계 = 아직 끝나지 않은 첫 단계. 저장 상태가 없으면(서버 렌더·하이드레이션 중) 진행은 모두 0
 */
import type { Level, StudyStyle } from "../types";
import { COURSE_LABELS, stepIndexForOrder } from "./course";
import type { SavedState } from "./saved";
import { conceptSubstitutes } from "./study-style";

/** 단계 한 줄 설명 (강의 쪽 단계 제목 아래) */
export const STEP_SUMMARIES: Record<string, string> = {
  "기초 다지기": "먼저 기본기를 채워 두면 다음 단계가 수월해요.",
  "실전 활용": "이 과정에서 바로 써먹을 수 있는 강의예요.",
  "한 단계 더": "익숙해지면 한 단계 더 나아가 보세요.",
};

export interface JourneyStepInput {
  label: string;
  lectureIds: readonly string[];
  /** 이 단계의 실습 카드 id */
  practiceIds: readonly string[];
  /** 이 단계에서 익히면 좋은 용어 id (정보용) */
  termIds: readonly string[];
  /** 이 단계의 3분 이론 개념 id (개념 위주 공부 방법에서 실습을 대신할 수 있다) */
  conceptIds?: readonly string[];
}

export interface JourneyStep {
  /** 1부터 */
  number: number;
  label: string;
  lectures: number;
  lecturesDone: number;
  practices: number;
  practicesDone: number;
  terms: number;
  termsSaved: number;
  concepts: number;
  conceptsRead: number;
  /** 강의 1개 조건을 채움 */
  lectureMet: boolean;
  /** 실습(또는 대신하는 개념) 조건이 있음 */
  needsPractice: boolean;
  /** 실습 조건을 채움 (조건이 없으면 true) */
  practiceMet: boolean;
  /** 이 단계에서 개념 '읽었어요'가 실습을 대신할 수 있음 */
  conceptCounts: boolean;
  complete: boolean;
}

export interface Journey {
  course: Level;
  courseLabel: string;
  steps: JourneyStep[];
  /** 아직 끝나지 않은 첫 단계의 위치(0부터). 모두 끝났으면 steps.length */
  activeIndex: number;
  /** 과정 수료 */
  allDone: boolean;
  stepsDone: number;
  /** 수료 카드 요약에 쓰는 개수 (이 과정 로드맵 안에서) */
  lecturesDone: number;
  practicesDone: number;
  conceptsRead: number;
}

type SavedLike = Pick<SavedState, "lectures" | "terms"> & Partial<Pick<SavedState, "theoryRead" | "practiceDone">>;

export function buildJourney(
  course: Level,
  steps: readonly JourneyStepInput[],
  saved: SavedLike | null,
  style: StudyStyle = "all",
): Journey {
  const doneLectures = new Set(saved?.lectures.filter((l) => l.status === "done").map((l) => l.id));
  const donePractices = new Set(saved?.practiceDone?.map((p) => p.id));
  const savedTerms = new Set(saved?.terms.map((t) => t.id));
  const readConcepts = new Set(saved?.theoryRead?.map((t) => t.id));
  const substitute = conceptSubstitutes(style);

  const out: JourneyStep[] = steps.map((s, i) => {
    const lectureIds = [...new Set(s.lectureIds)];
    const practiceIds = [...new Set(s.practiceIds)];
    const termIds = [...new Set(s.termIds)];
    const conceptIds = [...new Set(s.conceptIds ?? [])];
    const lecturesDone = lectureIds.filter((id) => doneLectures.has(id)).length;
    const practicesDone = practiceIds.filter((id) => donePractices.has(id)).length;
    const conceptsRead = conceptIds.filter((id) => readConcepts.has(id)).length;
    const conceptCounts = substitute && conceptIds.length > 0;
    const lectureMet = lectureIds.length === 0 || lecturesDone >= 1;
    const needsPractice = practiceIds.length > 0 || conceptCounts;
    const practiceMet = !needsPractice || practicesDone >= 1 || (conceptCounts && conceptsRead >= 1);
    return {
      number: i + 1,
      label: s.label,
      lectures: lectureIds.length,
      lecturesDone,
      practices: practiceIds.length,
      practicesDone,
      terms: termIds.length,
      termsSaved: termIds.filter((id) => savedTerms.has(id)).length,
      concepts: conceptIds.length,
      conceptsRead,
      lectureMet,
      needsPractice,
      practiceMet,
      conceptCounts,
      complete: saved !== null && lectureMet && practiceMet && (lectureIds.length > 0 || needsPractice),
    };
  });

  const firstOpen = out.findIndex((s) => !s.complete);
  const activeIndex = firstOpen < 0 ? out.length : firstOpen;
  return {
    course,
    courseLabel: COURSE_LABELS[course],
    steps: out,
    activeIndex,
    allDone: out.length > 0 && firstOpen < 0,
    stepsDone: out.filter((s) => s.complete).length,
    lecturesDone: out.reduce((n, s) => n + s.lecturesDone, 0),
    practicesDone: out.reduce((n, s) => n + s.practicesDone, 0),
    conceptsRead: out.reduce((n, s) => n + s.conceptsRead, 0),
  };
}

/**
 * 로드맵 단계 → 여정 입력.
 *  - 실습 카드: 순서로 단계에 놓는다 (`practiceCards`는 과정 카드, 순서대로)
 *  - 3분 이론 개념: n번째 개념 → n단계 (3·4번째 → 3단계, 단계가 모자라면 마지막 단계)
 *  - 용어: 1단계는 '준비' 탭에서 처음 보이는 시작 전 용어, 2단계부터는 그 단계 강의 카드의 핵심 용어
 *    (앞 단계에서 이미 센 용어는 빼서 같은 용어를 두 번 세지 않는다)
 */
export function journeyInputs(
  steps: readonly { label: string; items: readonly { video: { id: string; terms?: readonly string[] } }[] }[],
  practiceCards: readonly { id: string; order: number }[],
  starterTermIds: readonly string[],
  conceptIds: readonly string[] = [],
): JourneyStepInput[] {
  const counted = new Set<string>();
  const n = steps.length;
  return steps.map((st, i) => {
    const lectureIds = st.items.map((it) => it.video.id);
    const raw = i === 0 ? starterTermIds : st.items.flatMap((it) => it.video.terms ?? []);
    const termIds = [...new Set(raw)].filter((id) => !counted.has(id));
    termIds.forEach((id) => counted.add(id));
    const concepts = conceptIds.filter((_, k) => stepIndexForOrder(k + 1, n) === i);
    return {
      label: st.label,
      lectureIds,
      practiceIds: practiceCards.filter((c) => stepIndexForOrder(c.order, n) === i).map((c) => c.id),
      termIds,
      ...(concepts.length > 0 ? { conceptIds: concepts } : {}),
    };
  });
}

/** 단계 상세 한 줄. 예: "강의 1/2 · 실습 0/1 · 용어 4" (개념은 실습을 대신할 수 있을 때만) */
export function stepDetailLine(s: JourneyStep): string {
  const parts = [`강의 ${s.lecturesDone}/${s.lectures}`];
  if (s.practices > 0) parts.push(`실습 ${s.practicesDone}/${s.practices}`);
  if (s.conceptCounts) parts.push(`개념 ${s.conceptsRead}/${s.concepts}`);
  if (s.terms > 0) parts.push(`용어 ${s.terms}`);
  return parts.join(" · ");
}

/** 단계 완료 조건. 예: "강의 1개 + 실습 1개를 마치면 이 단계 완료예요" */
export function stepRuleLine(s: JourneyStep): string {
  if (!s.needsPractice) return "강의 1개를 마치면 이 단계 완료예요";
  if (s.conceptCounts && s.practices > 0) return "강의 1개 + 실습이나 3분 이론 1개를 마치면 이 단계 완료예요";
  if (s.conceptCounts) return "강의 1개 + 3분 이론 1개를 마치면 이 단계 완료예요";
  return "강의 1개 + 실습 1개를 마치면 이 단계 완료예요";
}

/** 단계 안에서 아직 남은 '더 하기(선택)' 개수 (조건을 채운 뒤 남은 강의·실습) */
export function stepExtraCount(s: JourneyStep): number {
  return s.lectures - s.lecturesDone + (s.practices - s.practicesDone);
}

/** 노드의 접근 가능한 이름. 예: "1단계 기초 다지기, 지금 할 단계" */
export function stepAccessibleName(s: JourneyStep, isCurrent: boolean): string {
  const state = s.complete ? "완료" : `강의 ${s.lectureMet ? "완료" : "남음"}${s.needsPractice ? `, 실습 ${s.practiceMet ? "완료" : "남음"}` : ""}`;
  return `${s.number}단계 ${s.label}, ${state}${isCurrent ? ", 지금 할 단계" : ""}`;
}

/** 진단 요약 한 줄 (분야 · 목표 · 공부 방법). 예: "업무 자동화 외 1 · 목표 2개 · 실습 위주" */
export function summaryLine(domainLabels: readonly string[], goalCount: number, studyLabel: string): string {
  const domain =
    domainLabels.length === 0 ? "분야 미정" : domainLabels.length === 1 ? domainLabels[0] : `${domainLabels[0]} 외 ${domainLabels.length - 1}`;
  return `${domain} · 목표 ${goalCount}개 · ${studyLabel}`;
}

/** 단계 구역 앵커 id (강의 쪽) */
export const stepAnchorId = (n: number) => `step-${n}`;
/** 실습 쪽의 단계 구역 앵커 id */
export const practiceStepAnchorId = (n: number) => `practice-group-${n}`;
