/**
 * 선호 공부 방법(StudyStyle)에 따라 달라지는 것을 모은 순수 함수 (SPEC.md §1 "진단 뒤 학습 흐름").
 *
 * 단계 순서(용어 → 강의 → 실습 → 스킬)는 공부 방법과 상관없이 늘 같다. 공부 방법이 바꾸는 것:
 *  - 결과 화면의 시작 버튼 (lib/step-flow.ts `startPlan`)
 *  - 과정 수료 규칙: 단계 완료 = 강의 1 + 실습 1. 개념이 주인공인 방법(theory · practice_theory)은 3분 이론 '읽었어요' 1개가 실습을 대신할 수 있다 (journey.ts)
 *  - 추천 조정: practice 계열은 동점이면 이 과정 실습 카드의 관련 강의 먼저, theory는 기초에 개념 이해 강의 우선·3분 이론 4개
 *  - ① 단계 카드 순서: 개념이 주인공이면 개념 → 용어 (card-deck.ts `prepDeckOrder`)
 */
import type { StudyStyle } from "../types";

/** 개념이 주인공인 공부 방법 (3분 이론이 용어보다 먼저, '이번 주 개념') */
export function isTheoryStyle(style: StudyStyle): boolean {
  return style === "theory" || style === "practice_theory";
}

/** 실습이 주인공인 공부 방법 (이번 주 실습 미션을 크게, 여정 진행은 실습 기준) */
export function isPracticeStyle(style: StudyStyle): boolean {
  return style === "practice" || style === "practice_theory";
}

/** '3분 이론' 개념 수 (개념 위주면 하나 더) */
export function theoryCountFor(style: StudyStyle): number {
  return style === "theory" ? 4 : 3;
}

/**
 * 과정 수료 규칙(journey.ts)에서 3분 이론 '읽었어요'가 실습을 대신할 수 있는가.
 * 개념이 주인공인 공부 방법(개념 위주 · 실습+개념)만 그렇다. 나머지는 단계마다 강의 1개 + 실습 1개.
 */
export function conceptSubstitutes(style: StudyStyle): boolean {
  return isTheoryStyle(style);
}

/** 아직 아무것도 마치지 않았을 때 여정 아래 안내 (무엇을 누르면 진행되는지) */
export const PROGRESS_HINTS: Record<StudyStyle, string> = {
  lectures: "단계마다 강의 1개는 ‘다 봤어요’, 실습 1개는 ‘실습 완료’를 누르면 그 단계를 마쳐요.",
  practice: "단계마다 실습 1개는 ‘실습 완료’, 강의 1개는 ‘다 봤어요’를 누르면 그 단계를 마쳐요.",
  theory: "단계마다 강의 1개를 보고, 실습이나 3분 이론 1개를 마치면 그 단계를 마쳐요.",
  practice_theory: "단계마다 실습(또는 3분 이론) 1개와 강의 1개를 마치면 그 단계를 마쳐요.",
  all: "단계마다 강의 1개는 ‘다 봤어요’, 실습 1개는 ‘실습 완료’를 누르면 그 단계를 마쳐요.",
};

/** 여정 노드 상세의 '이 단계 … 보기' 대상: 실습 위주면 실습 쪽의 그 단계 */
export function journeyTarget(style: StudyStyle): "lectures" | "practice" {
  return isPracticeStyle(style) ? "practice" : "lectures";
}
