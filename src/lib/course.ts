/**
 * 과정(course) = 수준(Level). 순수 함수만 있고 I/O는 없다 (SPEC.md §1 "과정").
 *
 *   입문 과정(beginner) → 활용 과정(user) → 실무 과정(practitioner) → 심화 과정(developer)
 *
 *  - 진단은 시작 과정만 정한다(입문 · 활용 · 실무, questions.ts `STARTING_LEVELS`). 심화는 진단으로 나오지 않는다.
 *  - 과정 지도: 네 과정을 모두 늘 열 수 있다(잠금 없음). 같은 분야·목표·공부 방법·언어로 `l=`만 바꾼 결과 주소.
 *    내 학습함의 지금 과정(`course.current`)이 '지금', 지금 과정이 아닌 과정을 열면 그 과정은 '보는 중'(미리 보기),
 *    수료한 과정은 ✓, 지금 과정 바로 다음 과정에는 "지금 과정을 마치면 추천해요"(지금 과정을 마쳤으면 "다음으로 추천해요")만 붙인다.
 *  - 지금 과정이 바뀌는 때 (2026-11-28 오너 결정, `adoptCourse`): ① 방금 진단을 마치고 연 결과(또는 아직 지금 과정이 없을 때)
 *    ② 수료 화면·수료 상자의 '다음 과정 시작하기' ③ 미리 보는 과정의 '이 과정으로 바꾸기'. 과정 지도로 다른 과정을 여는 것만으로는 바뀌지 않는다.
 *  - 실습 카드 순서 → 로드맵 단계: 1 → 1단계, 2 → 2단계, 3·4 → 3단계 (단계가 모자라면 마지막 단계)
 *  - 3분 이론 개념도 같은 규칙으로 단계에 나눈다(1번째 개념 → 1단계 …) — 개념 위주 공부 방법에서 실습 대신 셀 수 있다
 *  - 과정 수료 규칙(느슨함)은 journey.ts `buildJourney`: 단계마다 강의 1개 + 실습 1개, 모든 단계를 마치면 수료
 */
import type { DiagnosisResult, Level } from "../types";
import { diagnosisHref } from "./diagnosis-state";
import { LEVELS } from "./questions";

export const COURSES: readonly Level[] = LEVELS;

export const COURSE_LABELS: Record<Level, string> = {
  beginner: "입문 과정",
  user: "활용 과정",
  practitioner: "실무 과정",
  developer: "심화 과정",
};

/** 과정 지도 노드에 쓰는 짧은 이름 */
export const COURSE_SHORT_LABELS: Record<Level, string> = {
  beginner: "입문",
  user: "활용",
  practitioner: "실무",
  developer: "심화",
};

/** 과정 한 줄 소개 (과정 지도 상세 · 수료 화면) */
export const COURSE_DESCRIPTIONS: Record<Level, string> = {
  beginner: "AI와 첫 대화를 나누고, 답을 확인하는 습관을 들여요.",
  user: "AI를 내 상황에 맞게 설정하고 자주 하는 일을 맡겨요.",
  practitioner: "메일·일정을 연결하고 반복 업무를 AI에게 맡겨요.",
  developer: "API·코딩 에이전트·MCP로 AI를 직접 다뤄요.",
};

export const isCourse = (v: unknown): v is Level => typeof v === "string" && (COURSES as readonly string[]).includes(v);

/** 다음 과정 (심화 다음은 없다) */
export function nextCourse(course: Level): Level | null {
  const i = COURSES.indexOf(course);
  return i >= 0 && i < COURSES.length - 1 ? COURSES[i + 1] : null;
}

/** 같은 진단(분야·목표·공부 방법·언어)으로 과정만 바꾼 결과 주소 */
export function courseHref(diagnosis: DiagnosisResult, course: Level): string {
  return diagnosisHref({ ...diagnosis, level: course });
}

export interface CourseMapNode {
  course: Level;
  label: string;
  short: string;
  href: string;
  /** 지금 과정 (내 학습함 `course.current`) */
  current: boolean;
  /** 이 화면에서 보는 과정 (지금 과정과 같을 수도 있다) */
  viewing: boolean;
  /** 수료함 */
  done: boolean;
  /** 지금 과정 바로 다음 과정 (추천 안내만, 잠그지 않는다) */
  recommended: boolean;
}

/** 과정 지도: 네 과정 모두 (순서대로). `current` = 지금 과정, `viewing` = 보는 과정, `completed` = 수료한 과정 */
export function buildCourseMap(
  current: Level,
  completed: ReadonlySet<Level>,
  hrefFor: (course: Level) => string,
  viewing: Level = current,
): CourseMapNode[] {
  const next = nextCourse(current);
  return COURSES.map((course) => ({
    course,
    label: COURSE_LABELS[course],
    short: COURSE_SHORT_LABELS[course],
    href: hrefFor(course),
    current: course === current,
    viewing: course === viewing,
    done: completed.has(course),
    recommended: course === next,
  }));
}

/** 추천 안내 (과정 지도에서 다음 과정 아래) */
export function recommendHint(currentDone: boolean): string {
  return currentDone ? "다음으로 추천해요" : "지금 과정을 마치면 추천해요";
}

/** 과정 지도 노드의 접근 가능한 이름. 예: "활용 과정, 지금 과정" · "심화 과정, 보는 중" */
export function courseNodeName(n: CourseMapNode, currentDone: boolean): string {
  const parts = [n.label];
  if (n.current) parts.push("지금 과정");
  else if (n.viewing) parts.push("보는 중");
  if (n.done) parts.push("수료");
  if (n.recommended) parts.push(recommendHint(currentDone));
  return parts.join(", ");
}

/** 과정 지도 노드 아래 작은 글씨 */
export function courseNodeTag(n: CourseMapNode): string {
  if (n.current) return "지금";
  if (n.viewing) return "보는 중";
  if (n.done) return "수료";
  return n.recommended ? "추천" : "\u00a0";
}

/**
 * 결과 화면을 열 때 지금 과정을 바꿀지. 바꿀 과정을 돌려주고, 그대로 두면 null.
 *  - 방금 진단을 마치고 연 결과(`fresh`)면 진단이 정한 과정
 *  - 아직 지금 과정이 없으면 보는 과정
 *  - 그 밖(과정 지도로 다른 과정을 연 미리 보기)은 그대로
 */
export function adoptCourse(stored: Level | undefined, viewing: Level, fresh: boolean): Level | null {
  if (!isCourse(viewing)) return null;
  if (stored === viewing) return null;
  return fresh || !stored ? viewing : null;
}

/** 미리 보는 중 안내 한 줄의 앞부분. 예: "지금 과정은 활용 과정이에요" */
export function currentCourseLine(current: Level): string {
  return `지금 과정은 ${COURSE_LABELS[current]}이에요`;
}

/** 실습 카드 순서(1~4) → 로드맵 단계 위치(0부터). 1→0, 2→1, 3·4→2. 단계가 모자라면 마지막 단계 */
export function stepIndexForOrder(order: number, stepCount: number): number {
  if (stepCount <= 0) return 0;
  const n = Number.isFinite(order) ? Math.trunc(order) : 1;
  const raw = n <= 1 ? 0 : n === 2 ? 1 : 2;
  return Math.min(raw, stepCount - 1);
}

/** 수료 카드 날짜 표기. 예: "2026. 11. 28." (이 기기 시간대) */
export function completionDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}

/** 수료 카드 요약 한 줄. 예: "강의 3개 · 실습 2개 · 개념 1개" (0개인 개념은 뺀다) */
export function completionSummaryLine(c: { lectures: number; practices: number; concepts: number }): string {
  const parts = [`강의 ${c.lectures}개`, `실습 ${c.practices}개`];
  if (c.concepts > 0) parts.push(`개념 ${c.concepts}개`);
  return parts.join(" · ");
}

/** 공유 문구 */
export function completionShareText(course: Level): string {
  return `AI 강의 길잡이에서 ${COURSE_LABELS[course]}을 마쳤어요.`;
}

/** 수료 화면 주소 */
export function completionHref(course: Level): string {
  return `/complete?c=${course}`;
}
