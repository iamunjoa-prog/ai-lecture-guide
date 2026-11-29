/**
 * 진단 뒤 학습 흐름 (순수 함수, I/O 없음). SPEC.md §1 "진단 뒤 학습 흐름".
 *
 *   /result (진단 결과) → ① /learn/terms → ② /learn/lectures → ③ /learn/practice → ④ /learn/skills → /learn/summary (정리)
 *
 *  - 순서는 늘 같다. 입문 과정에는 ④ 스킬이 없다(3단계). 잠금 없이 어느 단계로든 바로 갈 수 있다.
 *  - 공부 방법은 '시작 버튼'만 바꾼다 (`startPlan`).
 *  - 예전 `/result#lectures` 같은 해시 링크는 `legacyRedirect`가 새 주소로 옮긴다.
 *  - 단계마다 마지막에 [← 이전] [다음: … →] (`stepNav`). 문구는 오너가 정한 그대로.
 */
import type { Level, StudyStyle } from "../types";

export type StepKey = "terms" | "lectures" | "practice" | "skills";
export type LearnPage = StepKey | "summary";

export const STEP_ORDER: readonly StepKey[] = ["terms", "lectures", "practice", "skills"];

/** 이 과정의 단계 (입문 과정은 스킬 없이 3단계) */
export function stepsFor(course: Level): StepKey[] {
  return course === "beginner" ? STEP_ORDER.filter((s) => s !== "skills") : [...STEP_ORDER];
}

export const isStepKey = (v: unknown): v is StepKey => typeof v === "string" && (STEP_ORDER as readonly string[]).includes(v);

/** 이 과정에서 이 단계를 보여 줘도 되는가 (입문 과정에는 스킬이 없다) */
export const stepAvailable = (step: StepKey, course: Level): boolean => step !== "skills" || course !== "beginner";

/** 단계 표시줄의 짧은 이름 */
export const STEP_SHORT_LABELS: Record<StepKey, string> = { terms: "용어", lectures: "강의", practice: "실습", skills: "스킬" };
export const SUMMARY_SHORT_LABEL = "정리";

/** 쪽 제목 (브라우저 탭 · 접근 가능한 이름). 사이트 이름은 템플릿이 붙인다 */
export const PAGE_TITLES: Record<LearnPage, string> = {
  terms: "기본 용어 익히기",
  lectures: "강의 보기",
  practice: "실습하기",
  skills: "스킬 알아보기",
  summary: "학습 정리",
};

export const learnPath = (page: LearnPage): string => `/learn/${page}`;

/** 같은 진단(쿼리)으로 단계 쪽 주소 만들기. `hash`는 "#"를 포함하거나 비워 둔다 */
export function learnHref(page: LearnPage, query: string, hash = ""): string {
  return `${learnPath(page)}?${query}${hash}`;
}

/** 진단 결과 요약 쪽 주소 */
export const resultPath = (query: string): string => `/result?${query}`;

// ---------------------------------------------------------------------------
// 단계별 문구 (오너 확정, 그대로 쓴다)
// ---------------------------------------------------------------------------

export interface StepCopy {
  heading: string;
  sub: string;
}

export const STEP_COPY: Record<LearnPage, StepCopy> = {
  terms: {
    heading: "강의를 보기 전에, 기본 용어부터 익혀 봐요.",
    sub: "자주 나오는 말을 미리 알아 두면 강의가 훨씬 쉽게 들려요.",
  },
  lectures: {
    heading: "익힌 용어를 떠올리며 강의를 들어 봐요.",
    sub: "AI 전문가의 강의를 수준에 맞는 순서로 골랐어요. 한 단계씩 차근차근 보세요.",
  },
  practice: {
    heading: "배운 내용을 내 AI로 직접 해 봐요.",
    sub: "따라 하기만 하면 돼요. 내가 쓰는 AI와 관심 분야에 맞춰 안내해 드려요.",
  },
  skills: {
    heading: "익숙해졌다면, 한 단계 더 나아가 봐요.",
    sub: "요즘 많이 쓰는 AI 활용법을 내 수준에 맞게 골랐어요.",
  },
  summary: {
    heading: "여기까지 오셨어요.",
    sub: "",
  },
};

export const PREV_LABEL = "← 이전";

export interface StepLink {
  page: LearnPage | "result";
  label: string;
}

export interface StepNav {
  /** 이전 쪽 (첫 단계의 이전은 진단 결과) */
  prev: StepLink;
  /** 다음 쪽 + 버튼 아래 안내 */
  next: StepLink & { helper: string };
}

const SUMMARY_NEXT = { page: "summary" as const, label: "학습 정리 보기 →", helper: "지금까지 한 것을 한눈에 확인해 보세요." };

/** 단계 아래 [← 이전] [다음: … →]. 입문 과정은 실습 다음이 바로 학습 정리 */
export function stepNav(step: StepKey, course: Level): StepNav {
  switch (step) {
    case "terms":
      return {
        prev: { page: "result", label: PREV_LABEL },
        next: { page: "lectures", label: "다음: 강의 보기 →", helper: "용어를 익혔다면, 이제 강의로 배워 봐요." },
      };
    case "lectures":
      return {
        prev: { page: "terms", label: PREV_LABEL },
        next: { page: "practice", label: "다음: 실습하기 →", helper: "강의에서 본 내용을 직접 해 볼 차례예요." },
      };
    case "practice":
      return {
        prev: { page: "lectures", label: PREV_LABEL },
        next:
          course === "beginner"
            ? SUMMARY_NEXT
            : { page: "skills", label: "다음: 스킬 알아보기 →", helper: "기본기가 생겼다면, 요즘 주목받는 활용법도 알아봐요." },
      };
    case "skills":
      return { prev: { page: "practice", label: PREV_LABEL }, next: SUMMARY_NEXT };
  }
}

// ---------------------------------------------------------------------------
// 시작 버튼 (공부 방법은 이것만 바꾼다)
// ---------------------------------------------------------------------------

export interface StartPlan {
  primary: { label: string; page: StepKey };
  /** 작은 글자 링크 (없을 수 있다) */
  secondary?: { label: string; page: StepKey };
  /** 버튼 아래 안내 */
  helper: string;
}

export const START_HELPER = "기본 용어부터 강의, 실습, 스킬까지 순서대로 안내해 드려요.";
export const START_HELPER_BEGINNER = "기본 용어부터 강의, 실습까지 순서대로 안내해 드려요.";
export const RESUME_LABEL = "이어서 하기 →";
export const RESTART_LABEL = "처음부터 시작하기";

/**
 * 공부 방법별 시작 버튼
 *  - lectures: [학습 시작하기 →](용어)  · 작은 링크 '강의부터 보기'
 *  - all(예전 링크): [학습 시작하기 →](용어)
 *  - practice · practice_theory: [실습부터 시작하기 →](실습) · 작은 링크 '기본 용어부터 보기'
 *  - theory: [기본 용어부터 시작하기 →](용어)
 */
export function startPlan(style: StudyStyle, course: Level): StartPlan {
  const helper = course === "beginner" ? START_HELPER_BEGINNER : START_HELPER;
  switch (style) {
    case "practice":
    case "practice_theory":
      return {
        primary: { label: "실습부터 시작하기 →", page: "practice" },
        secondary: { label: "기본 용어부터 보기", page: "terms" },
        helper,
      };
    case "theory":
      return { primary: { label: "기본 용어부터 시작하기 →", page: "terms" }, helper };
    case "lectures":
      return {
        primary: { label: "학습 시작하기 →", page: "terms" },
        secondary: { label: "강의부터 보기", page: "lectures" },
        helper,
      };
    default:
      return { primary: { label: "학습 시작하기 →", page: "terms" }, helper };
  }
}

// ---------------------------------------------------------------------------
// 예전 결과 화면 해시 링크 → 새 주소
// ---------------------------------------------------------------------------

export interface LegacyTarget {
  page: LearnPage;
  /** "#…" 또는 "" */
  hash: string;
}

const EXACT: Record<string, StepKey> = {
  lectures: "lectures",
  roadmap: "lectures",
  practice: "practice",
  prep: "terms",
  skills: "skills",
};

/** 이 앞말로 시작하는 해시는 그 앵커를 그대로 갖고 해당 단계로 간다 */
const PREFIXES: readonly (readonly [string, StepKey])[] = [
  ["lecture-", "lectures"],
  ["step-", "lectures"],
  ["mission-", "practice"],
  ["pcard-", "practice"],
  ["practice-group-", "practice"],
  ["theory-", "terms"],
  ["term-", "terms"],
];

/**
 * 예전 `/result?…#practice` 같은 해시를 새 단계 주소로. 모르는 해시·빈 해시는 null (그대로 둔다).
 * 입문 과정의 #skills는 실습으로 보낸다 (입문 과정에는 스킬이 없다).
 */
export function legacyRedirect(rawHash: string, course: Level): LegacyTarget | null {
  let id = rawHash.startsWith("#") ? rawHash.slice(1) : rawHash;
  try {
    id = decodeURIComponent(id);
  } catch {
    /* 잘못된 인코딩은 그대로 */
  }
  if (!id) return null;
  if (Object.prototype.hasOwnProperty.call(EXACT, id)) {
    const step = EXACT[id];
    return { page: stepAvailable(step, course) ? step : "practice", hash: "" };
  }
  for (const [prefix, step] of PREFIXES) {
    if (id.startsWith(prefix) && id.length > prefix.length) return { page: step, hash: `#${encodeURIComponent(id)}` };
  }
  return null;
}

// ---------------------------------------------------------------------------
// 마지막으로 본 단계 기억 (이어서 하기)
// ---------------------------------------------------------------------------

/** localStorage 키 */
export const LAST_STEP_KEY = "aig:step:v1";
const MAX_REMEMBERED = 10;

interface LastStepMemory {
  version: 1;
  /** 최근 순 */
  items: { key: string; step: StepKey }[];
}

function parseMemory(raw: string | null): LastStepMemory {
  const empty: LastStepMemory = { version: 1, items: [] };
  if (!raw) return empty;
  try {
    const v = JSON.parse(raw) as unknown;
    if (typeof v !== "object" || v === null || (v as { version?: unknown }).version !== 1) return empty;
    const items = (v as { items?: unknown }).items;
    if (!Array.isArray(items)) return empty;
    return {
      version: 1,
      items: items
        .filter((it): it is { key: string; step: StepKey } => typeof it?.key === "string" && it.key.length <= 400 && isStepKey(it?.step))
        .slice(0, MAX_REMEMBERED),
    };
  } catch {
    return empty;
  }
}

/** 이 진단(`key`)에서 마지막으로 본 단계를 기억한 새 저장 문자열 */
export function rememberLastStep(raw: string | null, key: string, step: StepKey): string {
  const mem = parseMemory(raw);
  const items = [{ key, step }, ...mem.items.filter((it) => it.key !== key)].slice(0, MAX_REMEMBERED);
  return JSON.stringify({ version: 1, items } satisfies LastStepMemory);
}

/** 이 진단에서 마지막으로 본 단계 (없거나 이 과정에 없는 단계면 null) */
export function lastStepFor(raw: string | null, key: string, course: Level): StepKey | null {
  const hit = parseMemory(raw).items.find((it) => it.key === key);
  return hit && stepAvailable(hit.step, course) ? hit.step : null;
}

// ---------------------------------------------------------------------------
// 학습 정리
// ---------------------------------------------------------------------------

export interface SummaryCounts {
  lectures: number;
  practices: number;
  terms: number;
}

export const SUMMARY_EMPTY_SUB = "아직 시작 전이에요. 기본 용어부터 천천히 시작해 보세요.";

/** 학습 정리 머리말 아래 한 줄. 모두 0이면 부드러운 안내 */
export function summarySub({ lectures, practices, terms }: SummaryCounts): string {
  if (lectures + practices + terms === 0) return SUMMARY_EMPTY_SUB;
  return `강의 ${lectures}개, 실습 ${practices}개, 용어 ${terms}개를 익혔어요. 준비가 되면 다음 과정으로 넘어가 보세요.`;
}

/** 이 목록에서 저장한(또는 읽은) 것의 개수 */
export function countIn(ids: readonly string[], have: ReadonlySet<string>): number {
  return new Set(ids.filter((id) => have.has(id))).size;
}
