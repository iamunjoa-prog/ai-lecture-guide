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
import type { Domain, Level, LifeCategory, PracticeApp, PracticeCard, PracticeCondition } from "../types";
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

/** /practice 필터의 AI 서비스 묶음 (오너 요청서 §7): 일반 AI 서비스 · 개발 및 코딩 도구 */
export const APP_GROUPS: readonly { id: "general" | "dev"; label: string; apps: readonly PracticeApp[]; hasAll: boolean }[] = [
  { id: "general", label: "일반 AI 서비스", apps: CHAT_APPS, hasAll: true },
  { id: "dev", label: "개발 및 코딩 도구 (심화 학습용)", apps: CODE_APPS, hasAll: false },
];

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
  try: "직접 써보기",
  safety: "안전",
  setup: "설정하기",
  build: "만들기",
  connect: "연결하기",
  automate: "자동화",
  research: "정보 찾기",
};

/** 학습 단계(과정) 제목과 한 줄 설명 (오너 요청서 §4) */
export const STEP_INFO: Record<Level, { title: string; description: string }> = {
  beginner: { title: "입문 과정", description: "AI를 처음 사용하는 분을 위한 실습이에요." },
  user: { title: "활용 과정", description: "AI를 나에게 맞게 설정하고 일상생활에서 활용하는 방법을 배워요." },
  practitioner: { title: "응용 과정", description: "AI에게 일을 맡기고 시간과 노력을 줄이는 방법을 배워요." },
  developer: { title: "심화 과정", description: "AI를 활용해 프로그램을 만들고 다른 도구와 연결하는 방법을 배워요." },
};

/** "STEP 01. 입문 과정" (순서는 COURSES 기준 1부터) */
export function stepHeading(course: Level, index: number): string {
  return `STEP ${String(index + 1).padStart(2, "0")}. ${STEP_INFO[course].title}`;
}

/** /practice 맨 위 문구 (오너 요청서 §2) */
export const PRACTICE_PAGE_COPY = {
  title: "따라 하면서 배우는 AI",
  description: [
    "AI에게 처음 질문하는 것부터 나만의 도구를 만드는 것까지, 하나씩 직접 따라 해 보세요.",
    "내가 사용하는 AI와 관심 분야를 선택하면 나에게 맞는 실습 방법을 확인할 수 있어요.",
  ],
  planNotice: "무료 AI 서비스로도 시작할 수 있어요. 일부 실습은 유료 요금제나 추가 설정이 필요하며, 필요한 조건은 실습별로 안내해 드려요.",
} as const;

/** 이용 조건 배지 (오너 요청서 §9). 데이터에 있는 것만 보여 준다(단정 금지) */
export const CONDITION_LABELS: Record<PracticeCondition, string> = {
  free: "무료 이용 가능",
  paid: "유료 요금제 필요",
  partly_paid: "일부 유료 기능 포함",
  pc: "PC 환경 권장",
  setup: "추가 설정 필요",
  api_cost: "별도 API 이용료 발생 가능",
};
const CONDITION_ORDER: readonly PracticeCondition[] = ["free", "partly_paid", "paid", "pc", "setup", "api_cost"];

/** 심화 과정 카드에 늘 붙는 안내 */
export const ADVANCED_COST_NOTE = "유료 AI 구독료와 API 이용료는 별개일 수 있어요.";

/** 고른 앱의 이용 조건 (정해진 순서, 중복·모르는 값 제외). 없으면 빈 배열 */
export function conditionsOf(card: Pick<PracticeCard, "appGuides">, app: PracticeApp): PracticeCondition[] {
  const raw = card.appGuides[app]?.conditions;
  if (!Array.isArray(raw)) return [];
  return CONDITION_ORDER.filter((c) => raw.includes(c));
}

/** 제목 아래 설명 (없으면 얻는 것) */
export const summaryOf = (card: Pick<PracticeCard, "summary" | "outcome">): string => card.summary?.trim() || card.outcome;

/** "실습을 마치면" 결과물: 고른 분야의 result → 카드 result → 성공 기준 */
export function resultOf(card: Pick<PracticeCard, "result" | "examples" | "success">, category: LifeCategory | null): string {
  return (category ? card.examples[category]?.result?.trim() : undefined) || card.result?.trim() || card.success;
}

/** 메모리 · 프로젝트 · 스킬 비교 (오너 요청서 §8, 문구 그대로) */
export const CONCEPT_COMPARE: readonly { key: "memory" | "project" | "skill"; title: string; what: string; example: string }[] = [
  { key: "memory", title: "메모리", what: "나에 대해 기억하는 것", example: "나의 취향, 관심사, 선호하는 답변 방식" },
  { key: "project", title: "프로젝트", what: "특정 주제를 위한 전용 작업 공간", example: "가족여행 계획방, 자녀교육 관리방" },
  { key: "skill", title: "스킬", what: "반복해서 사용할 수 있는 일하는 방법", example: "주간 보고서 작성법, 영어 번역 규칙" },
];
/** 용어집 id 후보 (앞에서부터 처음 있는 것). 용어집에 없으면 링크 없이 보여 준다 */
export const CONCEPT_TERM_CANDIDATES: Record<"memory" | "project" | "skill", readonly string[]> = {
  memory: ["memory"],
  project: ["project", "project-knowledge"],
  skill: ["skills", "skill"],
};
export function conceptTermIds(glossaryIds: ReadonlySet<string>): Partial<Record<"memory" | "project" | "skill", string>> {
  const out: Partial<Record<"memory" | "project" | "skill", string>> = {};
  for (const k of Object.keys(CONCEPT_TERM_CANDIDATES) as (keyof typeof CONCEPT_TERM_CANDIDATES)[]) {
    const id = CONCEPT_TERM_CANDIDATES[k].find((c) => glossaryIds.has(c));
    if (id) out[k] = id;
  }
  return out;
}

/** 용어집 링크 (해시로 용어 탭이 열린다) */
export const glossaryTermHref = (id: string) => `/glossary#${id}`;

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


// 예전 "유료 요금제 기준" 문구(PLAN_BASIS)는 더 이상 화면에 쓰지 않는다. 실습별 이용 조건은 appGuides[app].conditions.
export { PLAN_BASIS } from "./practice-cards";
