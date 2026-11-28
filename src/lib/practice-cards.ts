/**
 * 실습 2.0 카드 (과정별 실습). 순수 함수만 있고 I/O는 없다. 데이터는 `data/practice-cards.json`.
 *
 * - 과정 = Level. 입문(beginner)·활용(user)·실무(practitioner)는 4장, 심화(developer)는 3장 (모두 15장).
 * - order는 과정 안 순서(1~4)이고 로드맵 단계와 맞춘다: order 1 → 1단계, 2 → 2단계, 3·4 → 3단계.
 * - appGuides[app].available
 *     true  = 개인이 쓸 수 있는 기능 (유료 전용이면 note에 적는다)
 *     false = 개인 요금제로는 아예 못 쓰는 기능 (회사용만, 서비스 중단 등). alternative를 꼭 적는다.
 * - 보낼 말(send)에는 사용자가 바꿔 넣을 자리표시자 `[...]`가 최대 1개 있다.
 */
import cardsJson from "../../data/practice-cards.json";
import type { LifeCategory, Level, PracticeApp, PracticeCard } from "../types";

export const PRACTICE_CARDS = cardsJson as unknown as PracticeCard[];

export const LIFE_CATEGORIES: LifeCategory[] = ["work", "family", "home", "travel", "kids", "money", "career"];

export const LIFE_CATEGORY_LABELS: Record<LifeCategory, string> = {
  work: "업무",
  family: "가족",
  home: "살림",
  travel: "여행",
  kids: "자녀교육",
  money: "재테크",
  career: "커리어·자기계발",
};

export const PRACTICE_APP_LABELS: Record<PracticeApp, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  claude_code: "Claude Code",
  codex: "Codex",
  gemini_cli: "Gemini CLI",
};

/** 과정별로 고를 수 있는 앱 */
export const COURSE_APPS: Record<Level, PracticeApp[]> = {
  beginner: ["chatgpt", "claude", "gemini"],
  user: ["chatgpt", "claude", "gemini"],
  practitioner: ["chatgpt", "claude", "gemini"],
  developer: ["claude_code", "codex", "gemini_cli"],
};

/** 재테크 예시에 늘 붙는 문구 */
/**
 * 실습 안내 기준 (오너 결정, 2026-11-28): 유료 요금제 기준으로 안내한다.
 * 무료 요금제 제한은 각 앱 메모(note)에 덧붙여 적는다.
 */
export const PLAN_BASIS = {
  label: "유료 요금제 기준",
  detail:
    "이 실습은 유료 요금제(ChatGPT Plus · Claude Pro · Google AI Pro) 기준으로 안내해요. 무료 요금제에서는 일부 기능이 없거나 횟수·길이가 제한될 수 있어요.",
  advanced:
    "심화 과정은 앱 구독과 별도로 API 사용료가 들 수 있어요. 시작 전에 사용 한도(지출 한도)를 꼭 정해 두세요.",
} as const;

export const MONEY_DISCLAIMER = "투자 판단은 본인 몫이고 AI 답은 꼭 확인하세요";

/** 과정의 카드, order 순 */
export function cardsForCourse(level: Level, cards: PracticeCard[] = PRACTICE_CARDS): PracticeCard[] {
  return cards.filter((c) => c.course === level).sort((a, b) => a.order - b.order);
}

/** 카드 order → 로드맵 단계 번호(1~3) */
export function stepOfOrder(order: number): 1 | 2 | 3 {
  return order <= 1 ? 1 : order === 2 ? 2 : 3;
}

/**
 * 로드맵 단계(stepIndex, 0부터: 0=1단계, 1=2단계, 2=3단계)에 맞는 카드들.
 * 3단계에는 order 3·4 카드가 함께 들어간다. 맞는 카드가 없으면 빈 배열.
 */
export function cardsForStep(level: Level, stepIndex: number, cards: PracticeCard[] = PRACTICE_CARDS): PracticeCard[] {
  return cardsForCourse(level, cards).filter((c) => stepOfOrder(c.order) === stepIndex + 1);
}

/** 로드맵 단계의 대표 카드(가장 앞 order). 없으면 undefined */
export function cardForStep(level: Level, stepIndex: number, cards: PracticeCard[] = PRACTICE_CARDS): PracticeCard | undefined {
  return cardsForStep(level, stepIndex, cards)[0];
}

export function cardById(id: string, cards: PracticeCard[] = PRACTICE_CARDS): PracticeCard | undefined {
  return cards.find((c) => c.id === id);
}

/** 이 카드에 있는 분야, LIFE_CATEGORIES 순 */
export function categoriesOf(card: PracticeCard): LifeCategory[] {
  return LIFE_CATEGORIES.filter((k) => card.examples[k] !== undefined);
}

/**
 * 분야별 예시. 그 분야가 없으면 LIFE_CATEGORIES 순서로 첫 번째 있는 분야로 대신한다.
 * category는 실제로 쓴 분야. 예시가 하나도 없으면 undefined.
 */
export function resolveExample(
  card: PracticeCard,
  category?: LifeCategory,
): { category: LifeCategory; send?: string; check?: string; success: string } | undefined {
  const used = category && card.examples[category] ? category : categoriesOf(card)[0];
  if (!used) return undefined;
  const ex = card.examples[used]!;
  return { category: used, send: ex.send, check: ex.check, success: ex.success ?? card.success };
}

/** 카드의 앱과 가는 길, apps 순. available=false인 앱도 포함(안내·대안을 보여 주기 위해) */
export function appsFor(card: PracticeCard): {
  app: PracticeApp;
  label: string;
  path: string;
  available: boolean;
  note?: string;
  alternative?: string;
  help?: string;
}[] {
  return card.apps.flatMap((app) => {
    const g = card.appGuides[app];
    if (!g) return [];
    return [{ app, label: PRACTICE_APP_LABELS[app], ...g, help: card.help[app] }];
  });
}

/** 자리표시자 `[...]` 목록 */
export function placeholdersOf(text: string): string[] {
  return text.match(/\[[^[\]\n]+\]/g) ?? [];
}
