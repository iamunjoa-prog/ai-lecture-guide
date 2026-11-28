/**
 * 실습 2.0 카드 화면 도우미 (순수 함수). 카드 데이터는 `data/practice-cards.json`(계약: types.ts `PracticeCard`).
 * 데이터 읽기는 components/catalog.ts가 하고, 여기서는 고르기·채우기만 한다.
 *
 *  - 앱 고르기: 카드의 apps 안에서. 기억한 앱(대화형 앱 · 코딩 도구 따로)이 카드에 있으면 그 앱, 없으면 카드의 첫 앱
 *    (이 앱에서 안 되는 실습이면 화면이 그 사실과 대안을 그대로 보여 준다: `available: false` · note · alternative)
 *  - 생활 분야 고르기: 카드에 예시가 있는 분야만 칩으로 보여 준다(없는 예시를 지어내지 않는다).
 *    기억한 분야 → 진단 분야에서 고른 기본 분야 → 업무 → 카드의 첫 분야 순으로 고른다
 *  - ② 보낼 말 · ③ 확인 · ✅ 성공: 고른 분야의 예시, 확인·성공이 없으면 카드 공통 문구(steps 마지막 · success)
 */
import type { Domain, Level, LifeCategory, PracticeApp, PracticeCard } from "../types";
import { isCourse, stepIndexForOrder } from "./course";

export const PRACTICE_APPS: readonly PracticeApp[] = ["chatgpt", "claude", "gemini", "claude_code", "codex", "gemini_cli"];
export const CHAT_APPS: readonly PracticeApp[] = ["chatgpt", "claude", "gemini"];
export const CODE_APPS: readonly PracticeApp[] = ["claude_code", "codex", "gemini_cli"];

export const APP_LABELS: Record<PracticeApp, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  claude_code: "Claude Code",
  codex: "Codex",
  gemini_cli: "Gemini CLI",
};

export const LIFE_CATEGORIES: readonly LifeCategory[] = ["work", "family", "home", "travel", "kids", "money", "career"];

export const CATEGORY_LABELS: Record<LifeCategory, string> = {
  work: "업무",
  family: "가족",
  home: "살림",
  travel: "여행",
  kids: "자녀교육",
  money: "재테크",
  career: "커리어·자기계발",
};

export const KIND_LABELS: Record<PracticeCard["kind"], string> = {
  try: "써보기",
  safety: "안전",
  setup: "세팅하기",
  build: "만들기",
  connect: "연결하기",
  automate: "자동화",
  research: "조사",
};

/** 재테크 예시에 늘 붙이는 안내 (투자 조언이 아니다) */
export const MONEY_NOTE = "투자 판단은 본인 몫이고, AI 답은 꼭 확인하세요.";

export const isPracticeApp = (v: unknown): v is PracticeApp =>
  typeof v === "string" && (PRACTICE_APPS as readonly string[]).includes(v);
export const isLifeCategory = (v: unknown): v is LifeCategory =>
  typeof v === "string" && (LIFE_CATEGORIES as readonly string[]).includes(v);
export const isCodeApp = (app: PracticeApp) => (CODE_APPS as readonly string[]).includes(app);

/** 실습 카드 앵커 id (#pcard-<id>) */
export const practiceCardAnchorId = (id: string) => `pcard-${id}`;

/** 과정의 카드 (순서 → id 순) */
export function cardsForCourse(cards: readonly PracticeCard[], course: Level): PracticeCard[] {
  return cards
    .filter((c) => c.course === course)
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** 같은 과정에서 다음 카드 (없으면 undefined) */
export function nextCardOf(cards: readonly PracticeCard[], card: PracticeCard): PracticeCard | undefined {
  const list = cardsForCourse(cards, card.course);
  const i = list.findIndex((c) => c.id === card.id);
  return i >= 0 ? list[i + 1] : undefined;
}

/** 진단 분야 → 기본 생활 분야 (어울리는 것만, 나머지는 업무) */
export const DOMAIN_TO_CATEGORY: Partial<Record<Domain, LifeCategory>> = {
  education: "kids",
  startup: "career",
};

export function defaultCategory(domains: readonly Domain[]): LifeCategory {
  for (const d of domains) {
    const c = DOMAIN_TO_CATEGORY[d];
    if (c) return c;
  }
  return "work";
}

/** 기억한 앱 (대화형 앱 · 코딩 도구는 따로 기억한다) */
export interface AppPrefs {
  chatApp?: PracticeApp;
  codeApp?: PracticeApp;
  category?: LifeCategory;
}

/** 카드에서 보여 줄 앱 */
export function pickApp(card: Pick<PracticeCard, "apps">, prefs: AppPrefs | null): PracticeApp {
  const remembered = [prefs?.chatApp, prefs?.codeApp].filter((a): a is PracticeApp => Boolean(a));
  for (const a of remembered) if (card.apps.includes(a)) return a;
  return card.apps[0];
}

/** 고른 앱을 기억할 때 바뀌는 칸 */
export function rememberApp(prefs: AppPrefs, app: PracticeApp): AppPrefs {
  return isCodeApp(app) ? { ...prefs, codeApp: app } : { ...prefs, chatApp: app };
}

/** 카드에 예시가 있는 생활 분야 (LIFE_CATEGORIES 순서) */
export function categoriesOf(card: Pick<PracticeCard, "examples">): LifeCategory[] {
  return LIFE_CATEGORIES.filter((c) => Boolean(card.examples[c]?.send));
}

/** 카드에서 보여 줄 생활 분야. 예시가 하나도 없으면 null */
export function pickCategory(
  card: Pick<PracticeCard, "examples">,
  preferred: LifeCategory | undefined,
  fallback: LifeCategory = "work",
): LifeCategory | null {
  const list = categoriesOf(card);
  if (list.length === 0) return null;
  if (preferred && list.includes(preferred)) return preferred;
  if (list.includes(fallback)) return fallback;
  if (list.includes("work")) return "work";
  return list[0];
}

export interface ResolvedPracticeCard {
  app: PracticeApp;
  appLabel: string;
  guide: { path: string; available: boolean; note?: string; alternative?: string } | null;
  category: LifeCategory | null;
  /** ② 보낼 말 */
  send: string | null;
  /** ③ 확인 */
  check: string;
  /** ✅ 성공 */
  success: string;
  /** 공식 도움말 (고른 앱) */
  helpUrl: string | null;
  /** 재테크 예시면 안내 */
  moneyNote: boolean;
}

/** 고른 앱·분야로 카드 내용을 채운다 */
export function resolveCard(card: PracticeCard, app: PracticeApp, category: LifeCategory | null): ResolvedPracticeCard {
  const ex = category ? card.examples[category] : undefined;
  return {
    app,
    appLabel: APP_LABELS[app],
    guide: card.appGuides[app] ?? null,
    category,
    send: ex?.send ?? null,
    check: ex?.check ?? card.steps[card.steps.length - 1] ?? "",
    success: ex?.success ?? card.success,
    helpUrl: card.help[app] ?? null,
    moneyNote: category === "money",
  };
}

/** "입문 과정 · 써보기 · 약 5분" */
export function cardMetaLine(card: Pick<PracticeCard, "kind" | "minutes">, courseLabel: string): string {
  return `${courseLabel} · ${KIND_LABELS[card.kind]} · 약 ${card.minutes}분`;
}

/** 카드 → 로드맵 단계 묶음 (덱 · 목록). 순서는 cardsForCourse */
export interface CardStepEntry {
  card: PracticeCard;
  /** 1부터 */
  stepNumber: number;
  stepLabel: string;
}

/** 과정 카드(이미 순서대로)를 로드맵 단계에 놓는다 (course.ts `stepIndexForOrder`) */
export function cardStepEntries(cards: readonly PracticeCard[], stepLabels: readonly string[]): CardStepEntry[] {
  return cards.map((card) => {
    const i = stepIndexForOrder(card.order, stepLabels.length);
    return { card, stepNumber: i + 1, stepLabel: stepLabels[i] ?? "" };
  });
}

// ---------------------------------------------------------------------------
// 앱·분야 기억 (localStorage `aig:practice:v1`, 내 학습함과 따로 — 화면 편의 정보)
// ---------------------------------------------------------------------------

export const PRACTICE_PREFS_KEY = "aig:practice:v1";

export function parseAppPrefs(input: unknown): AppPrefs {
  let raw = input;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return {};
  const out: AppPrefs = {};
  if (isPracticeApp(r.chatApp) && !isCodeApp(r.chatApp)) out.chatApp = r.chatApp;
  if (isPracticeApp(r.codeApp) && isCodeApp(r.codeApp)) out.codeApp = r.codeApp;
  if (isLifeCategory(r.category)) out.category = r.category;
  return out;
}

export function serializeAppPrefs(p: AppPrefs): string {
  return JSON.stringify({ version: 1, ...p });
}

// ---------------------------------------------------------------------------
// /practice 실습 모음 필터
// ---------------------------------------------------------------------------

/** /practice 실습 모음 필터 (주소 `?c=&cat=&app=`) */
export interface HubFilter {
  course: Level | "all";
  category: LifeCategory | "all";
  app: PracticeApp | "all";
}

export const DEFAULT_HUB_FILTER: HubFilter = { course: "all", category: "all", app: "all" };

type Param = string | string[] | undefined;
const first = (v: Param) => (Array.isArray(v) ? v[0] : v);

/** 주소 쿼리 → 필터 (`?c=&cat=&app=`, 예전 링크 `?l=`도 과정으로 읽는다. 모르는 값은 전체) */
export function parseHubFilter(params: Record<string, Param>): HubFilter {
  const c = first(params.c) ?? first(params.l);
  const cat = first(params.cat);
  const app = first(params.app);
  return {
    course: isCourse(c) ? c : "all",
    category: isLifeCategory(cat) ? cat : "all",
    app: isPracticeApp(app) ? app : "all",
  };
}

export function hubQuery(f: HubFilter): string {
  const q = new URLSearchParams();
  if (f.course !== "all") q.set("c", f.course);
  if (f.category !== "all") q.set("cat", f.category);
  if (f.app !== "all") q.set("app", f.app);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function filterHubCards<T extends { card: PracticeCard }>(items: readonly T[], f: HubFilter): T[] {
  return items.filter(
    ({ card }) =>
      (f.course === "all" || card.course === f.course) &&
      (f.category === "all" || categoriesOf(card).includes(f.category)) &&
      (f.app === "all" || card.apps.includes(f.app)),
  );
}


// ---------------------------------------------------------------------------
// 요금제 기준 (오너 결정: 실습은 유료 요금제 기준으로 안내한다)
// 콘텐츠 브랜치의 src/lib/practice-cards.ts `PLAN_BASIS`와 이름·내용이 같다. 병합 뒤에는 그쪽을 다시 내보내도 된다.
// ---------------------------------------------------------------------------

export const PLAN_BASIS = {
  label: "유료 요금제 기준",
  detail:
    "이 실습은 유료 요금제(ChatGPT Plus · Claude Pro · Google AI Pro) 기준으로 안내해요. 무료 요금제에서는 일부 기능이 없거나 횟수·길이가 제한될 수 있어요.",
  advanced: "심화 과정은 앱 구독과 별도로 API 사용료가 들 수 있어요. 시작 전에 사용 한도(지출 한도)를 꼭 정해 두세요.",
} as const;
