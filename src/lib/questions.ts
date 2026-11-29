/**
 * 진단 질문지 (B 담당).
 *
 * UI는 `DIAGNOSIS_QUESTIONS`를 순서대로 한 화면에 하나씩 그리면 된다.
 * 모든 질문은 같은 모양(`Question`)이라 범용 컴포넌트 하나로 렌더링할 수 있다.
 * 답은 `DiagnosisAnswers`(질문 id → 선택한 옵션 id 배열)로 모아서
 * `buildDiagnosis(answers)`에 넘기면 `DiagnosisResult`가 나온다.
 *
 * 진단 v4 (2026-11-28, 과정 = 수준)
 *  - 질문 7개: 수준 4개(사용 빈도 → 요청 방식 → 활용 깊이 → AI로 도구 만들기) · 분야 · 목표 · 공부 방법.
 *    수준 답은 시작할 과정(입문 · 활용 · 실무)만 정한다. 심화 과정은 실무 다음 과정으로, 과정 지도에서 연다.
 *    선택지는 "~해 봤어요" 같은 구체적인 행동이고, 위에서 아래로 갈수록 더 깊은 경험이다.
 *  - 질문마다 '용어 한 입'(hints) 1~2개: 진단하면서 용어를 하나씩 배운다.
 *  - 목표는 최대 4개 다중 선택, 고른 순서 = 우선순위. "아직 잘 모르겠어요"는 단독 선택.
 *  - 마지막: 공부 방법(단일 선택) + 그 아래 '한국어 강의 먼저' 체크(예전 언어 질문을 합침).
 */
import type { DiagnosisResult, Domain, Goal, Level, StudyStyle } from "../types";

// ---------------------------------------------------------------------------
// 순서가 있는 상수 목록
// ---------------------------------------------------------------------------

/** 낮은 수준 → 높은 수준 순서. 로드맵 단계 계산에 쓰인다. */
export const LEVELS: readonly Level[] = ["beginner", "user", "practitioner", "developer"];
export const DOMAINS: readonly Domain[] = [
  "automation",
  "marketing",
  "creative",
  "coding",
  "data",
  "education",
  "startup",
];
export const GOALS: readonly Goal[] = ["understand", "use_tools", "build_agents", "build_products"];
/** 공부 방법 (질문 화면 순서). 없던 예전 링크는 "all" */
export const STUDY_STYLES: readonly StudyStyle[] = ["lectures", "practice", "theory", "practice_theory", "all"];
export const DEFAULT_STUDY_STYLE: StudyStyle = "all";

/** 분야는 최대 3개까지 고를 수 있다. ("잘 모르겠어요"를 고르면 0개 = 분야 미정) */
export const MAX_DOMAINS = 3;
/** 목표는 최대 4개(전부)까지 고를 수 있다. 고른 순서가 우선순위다. */
export const MAX_GOALS = 4;

/** "잘 모르겠어요" 선택지 id (분야·목표 질문 공통) */
export const UNSURE_ID = "unsure";

export const isLevel = (v: unknown): v is Level =>
  typeof v === "string" && (LEVELS as readonly string[]).includes(v);
export const isDomain = (v: unknown): v is Domain =>
  typeof v === "string" && (DOMAINS as readonly string[]).includes(v);
export const isGoal = (v: unknown): v is Goal =>
  typeof v === "string" && (GOALS as readonly string[]).includes(v);
export const isStudyStyle = (v: unknown): v is StudyStyle =>
  typeof v === "string" && (STUDY_STYLES as readonly string[]).includes(v);

// ---------------------------------------------------------------------------
// 표시용 라벨 (UI에서 재사용)
// ---------------------------------------------------------------------------

/** 수준 = 과정 이름 (course.ts `COURSE_LABELS`와 같다). 화면에는 사람 이름(입문자·활용자 등) 대신 과정 이름만 쓴다 */
export const LEVEL_LABELS: Record<Level, string> = {
  beginner: "입문 과정",
  user: "활용 과정",
  practitioner: "실무 과정",
  developer: "심화 과정",
};

export const LEVEL_DESCRIPTIONS: Record<Level, string> = {
  beginner: "AI를 이제 막 알아가는 단계예요.",
  user: "AI를 가끔 쓰면서 감을 잡아가는 단계예요.",
  practitioner: "AI를 업무에 꾸준히 활용하는 단계예요.",
  developer: "코드와 API로 AI를 직접 다루는 단계예요.",
};

export const DOMAIN_LABELS: Record<Domain, string> = {
  automation: "업무 자동화",
  marketing: "마케팅·콘텐츠",
  creative: "이미지·영상 제작",
  coding: "코딩",
  data: "데이터 분석",
  education: "교육",
  startup: "창업·비즈니스",
};

export const GOAL_LABELS: Record<Goal, string> = {
  understand: "개념 이해",
  use_tools: "업무 도구로 쓰기",
  build_agents: "나만의 에이전트 만들기",
  build_products: "AI 제품 만들기",
};

/** 한 번에 모아 쓰고 싶을 때 */
export const LABELS = {
  level: LEVEL_LABELS,
  domain: DOMAIN_LABELS,
  goal: GOAL_LABELS,
} as const;

// ---------------------------------------------------------------------------
// 질문/옵션 타입
// ---------------------------------------------------------------------------

/** 진단 4단계. 진행 바 구간 표시에 쓸 수 있다. */
export type QuestionStep = "level" | "domain" | "goal" | "study";

/** '용어 한 입': 질문 아래에 보여 주는 짧은 용어 설명 (60자 이내) */
export interface TermHint {
  /** 굵게 보여 줄 용어. 예: "API" */
  term: string;
  /** 한 줄 설명. 예: "프로그램끼리 정보와 기능을 주고받는 약속된 통로예요." */
  text: string;
  /** data/glossary.json의 id. 있으면 "더 알아보기"(새 탭)로 용어집에 연결한다 */
  glossaryId?: string;
}

/** 용어 한 입 설명의 최대 길이(글자 수) */
export const HINT_MAX_CHARS = 40;
/** 선택지 안 용어 설명(option.hint)의 최대 길이 */
export const OPTION_HINT_MAX_CHARS = 60;
/** 한 화면 규칙: 제목·선택지 라벨·설명 최대 길이(글자 수) */
export const COPY_LIMITS = { title: 20, subtitle: 22, label: 18, description: 22 } as const;

export interface QuestionOption<V extends string = string> {
  id: V;
  label: string;
  description?: string;
  /** 선택지 안의 낯선 용어를 풀어 주는 한 줄 (60자 이내). 선택지 카드 안에 작게 보인다 */
  hint?: string;
  /** true면 다른 선택지와 함께 고를 수 없다(다중 선택에서 "잘 모르겠어요" 등) */
  exclusive?: boolean;
}

/**
 * 시작 과정 판정 신호
 *  - delegate : AI에게 여러 단계 일을 통째로 맡겨 봤다 (에이전트·자동화)
 *  - build    : AI와 작은 도구를 만들어 봤거나 직접 코딩한다
 */
export type LevelSignal = "delegate" | "build";

/** 수준 질문 옵션: 점수와(선택) 신호 태그를 가진다. */
export interface LevelOption extends QuestionOption {
  points: number;
  signals?: LevelSignal[];
}

interface BaseQuestion<O extends QuestionOption> {
  id: string;
  step: QuestionStep;
  /** single: 하나만, multi: 여러 개(maxSelect까지) */
  type: "single" | "multi";
  title: string;
  subtitle?: string;
  /** '용어 한 입' 1~2개 (처음엔 첫 번째만 보이고 나머지는 '용어 더 보기') */
  hints?: TermHint[];
  /** multi일 때 최대 선택 수 */
  maxSelect?: number;
  /** multi일 때 고른 순서를 우선순위로 쓰는지 (선택지에 1·2·3 순번을 보여 준다) */
  ordered?: boolean;
  options: O[];
}

export interface LevelQuestion extends BaseQuestion<LevelOption> {
  step: "level";
  type: "single";
}
export interface DomainQuestion extends BaseQuestion<QuestionOption<Domain | typeof UNSURE_ID>> {
  step: "domain";
  type: "multi";
  maxSelect: number;
}
export interface GoalQuestion extends BaseQuestion<QuestionOption<Goal | typeof UNSURE_ID>> {
  step: "goal";
  type: "multi";
  maxSelect: number;
}
export interface StudyQuestion extends BaseQuestion<QuestionOption<StudyStyle>> {
  step: "study";
  type: "single";
}

export type Question = LevelQuestion | DomainQuestion | GoalQuestion | StudyQuestion;

/** 질문 id → 선택한 옵션 id 목록 (single이면 길이 1) */
export type DiagnosisAnswers = Record<string, string[] | undefined>;

// ---------------------------------------------------------------------------
// ① 수준 질문 4개 → 시작할 과정 (입문 · 활용 · 실무. 심화는 진단으로 정하지 않는다)
// ---------------------------------------------------------------------------

/**
 * 경험 깊이를 묻는 질문 공통 안내 (한 줄).
 * 위로 갈수록 가벼운 경험, 아래로 갈수록 깊은 경험이다.
 */
const PICK_DEEPEST = "여러 개면 가장 아래 것을 골라 주세요.";

/**
 * 진단 v4 (2026-11-28, 과정 = 수준). 대상은 20대 후반~50대 초반의 비전문가(사회초년생~주부)다.
 * 코딩·API를 묻던 질문 3개(연결·API, 코딩, AI 코딩)는 없애고 "AI로 도구를 만들어 봤나요" 하나로 합쳤다.
 * 화면 한 장 규칙(SPEC.md §1 "한 화면 규칙")은 그대로:
 *  - 제목 ≤ 20자, 보조 설명은 한 줄이거나 없음, 선택지 라벨 ≤ 18자, 설명 ≤ 22자
 *  - 용어 한 입: 처음엔 1개만 보이고 나머지는 '용어 더 보기', 설명 ≤ 40자
 *  - 선택지는 질문당 5개 이하
 */
export const LEVEL_QUESTIONS: LevelQuestion[] = [
  {
    id: "lv_frequency",
    step: "level",
    type: "single",
    title: "AI 챗봇, 얼마나 자주 쓰세요?",
    subtitle: "정답은 없어요. 편하게 골라 주세요.",
    hints: [
      { term: "챗봇", text: "대화하듯 묻고 답을 받는 AI예요. 예: ChatGPT, Claude", glossaryId: "chatbot" },
    ],
    options: [
      { id: "never", label: "아직 거의 안 써 봤어요", points: 0 },
      { id: "sometimes", label: "가끔 궁금할 때 써요", points: 1 },
      { id: "weekly", label: "일주일에 몇 번 써요", points: 2 },
      { id: "daily", label: "거의 매일 써요", points: 3 },
    ],
  },
  {
    id: "lv_prompt",
    step: "level",
    type: "single",
    title: "AI에게 부탁할 때 어떻게 말하세요?",
    hints: [
      { term: "프롬프트", text: "AI에게 건네는 질문이나 지시문이에요.", glossaryId: "prompt" },
      { term: "역할 지정", text: "AI에게 전문가 역할을 맡겨 답하게 하는 방법이에요.", glossaryId: "role-prompting" },
    ],
    options: [
      { id: "simple", label: "궁금한 걸 바로 물어봐요", points: 0 },
      { id: "detailed", label: "상황과 조건을 덧붙여요", description: "예: 누구에게, 얼마나 길게", points: 1 },
      { id: "structured", label: "역할·예시·형식을 정해 줘요", description: "예: \"표로 정리해 줘\"", points: 2 },
      { id: "saved", label: "잘 되는 요청을 저장해 써요", description: "나만의 AI 비서를 만든 것도 포함", points: 3 },
    ],
  },
  {
    id: "lv_work",
    step: "level",
    type: "single",
    title: "AI를 어디까지 써 봤나요?",
    subtitle: PICK_DEEPEST,
    hints: [
      { term: "AI 에이전트", text: "목표를 주면 스스로 계획하고 도구를 써서 일을 끝내는 AI예요.", glossaryId: "ai-agent" },
      { term: "워크플로 자동화", text: "정해 둔 작업이 저절로 이어지게 묶어 두는 거예요.", glossaryId: "workflow-automation" },
    ],
    options: [
      { id: "none", label: "아직 안 써 봤어요", points: 0 },
      { id: "basic", label: "요약·번역·글 다듬기", points: 1 },
      { id: "files", label: "내 자료를 올려 정리시켜요", description: "예: PDF 요약, 엑셀 정리", points: 2 },
      // 예전 '여러 도구'(3)와 '앱 연결'(연결 질문 1점)을 합쳤다: 둘 다 대화를 넘어 여러 앱과 함께 쓰는 단계
      { id: "multi", label: "여러 앱과 함께 써요", description: "예: 메일·캘린더 연결", points: 3 },
      // 예전 '에이전트·자동화'(4)와 '노코드 자동화'(연결 질문 3점)를 합쳤다
      { id: "agent", label: "AI에게 일을 통째로 맡겨요", description: "에이전트·자동화로 여러 단계 일까지", points: 5, signals: ["delegate"] },
    ],
  },
  {
    id: "lv_build",
    step: "level",
    type: "single",
    title: "AI로 간단한 도구를 만들어 봤나요?",
    subtitle: "코드를 돌려 본 것도 괜찮아요.",
    hints: [
      { term: "코딩 에이전트 (AI로 만드는 도구)", text: "코드를 읽고 고치고 실행까지 하는 AI예요. 예: Claude Code", glossaryId: "coding-agent" },
    ],
    options: [
      { id: "none", label: "아직 없어요", points: 0 },
      { id: "ran", label: "AI가 짜 준 코드를 돌려 봤어요", points: 1 },
      { id: "tool", label: "AI와 작은 도구를 만들어 봤어요", description: "예: 계산기, 정리용 시트", points: 3, signals: ["build"] },
      { id: "code", label: "직접 코딩하거나 개발이 직업", description: "AI 없이도 프로그램을 만들어요", points: 4, signals: ["build"] },
    ],
  },
];

/**
 * 시작 과정 판정 (SPEC.md §1 "시작 과정 판정"). 총점 최대 15점.
 * 진단은 입문 · 활용 · 실무 중 하나만 정한다. 심화 과정(developer)은 실무 다음 과정이고,
 * 과정 지도에서 언제든 열 수 있다(진단 결과로는 나오지 않는다).
 *
 *  1. practitioner : `build` 신호(AI와 도구를 만들어 봤거나 직접 코딩) 또는 `delegate` 신호 + 총점 ≥ 8
 *                    → 대화만으로는(빈도·요청·활용 최대 3+3+3 = 9점, 그리고 delegate 없음) 실무에 닿지 않는다
 *  2. user         : 총점 ≥ 3
 *  3. beginner     : 그 외
 */
export const LEVEL_THRESHOLDS = {
  /** delegate 신호와 함께 이 점수 이상이면 실무 */
  practitioner: 8,
  user: 3,
} as const;

/** 진단이 정할 수 있는 시작 과정 (심화는 없다) */
export const STARTING_LEVELS: readonly Level[] = ["beginner", "user", "practitioner"];

/** 수준 질문 답을 질문 id → 옵션 id(단일 문자열)로 받는다. 배열 형태(DiagnosisAnswers)도 허용. */
export type LevelAnswers = Record<string, string | string[] | undefined>;

function pickLevelOptions(answers: LevelAnswers): LevelOption[] {
  const picked: LevelOption[] = [];
  for (const q of LEVEL_QUESTIONS) {
    const raw = answers[q.id];
    const optionId = Array.isArray(raw) ? raw[0] : raw;
    const opt = q.options.find((o) => o.id === optionId);
    if (opt) picked.push(opt);
  }
  return picked;
}

/** 수준 질문 총점. 모르는 질문/옵션은 0점으로 처리한다. */
export function levelScore(answers: LevelAnswers): number {
  return pickLevelOptions(answers).reduce((sum, o) => sum + o.points, 0);
}

/** 고른 선택지의 신호 모음 */
export function levelSignals(answers: LevelAnswers): Set<LevelSignal> {
  return new Set(pickLevelOptions(answers).flatMap((o) => o.signals ?? []));
}

/** 시작 과정. 늘 STARTING_LEVELS 안의 값(developer는 나오지 않는다) */
export function scoreToLevel(answers: LevelAnswers): Level {
  const total = levelScore(answers);
  const signals = levelSignals(answers);
  const T = LEVEL_THRESHOLDS;
  if (signals.has("build") || (signals.has("delegate") && total >= T.practitioner)) return "practitioner";
  if (total >= T.user) return "user";
  return "beginner";
}

/** 수준 질문 최대 총점 */
export const LEVEL_MAX_SCORE = LEVEL_QUESTIONS.reduce((n, q) => n + Math.max(...q.options.map((o) => o.points)), 0);

// ---------------------------------------------------------------------------
// ② 분야 / ③ 목표 / ④ 공부 방법 (+ 한국어 강의 우선 체크)
// ---------------------------------------------------------------------------

export const DOMAIN_OPTIONS: QuestionOption<Domain | typeof UNSURE_ID>[] = [
  { id: "automation", label: DOMAIN_LABELS.automation, description: "반복 업무를 AI에게 맡기기" },
  { id: "marketing", label: DOMAIN_LABELS.marketing, description: "글·광고 문구를 더 빨리" },
  { id: "creative", label: DOMAIN_LABELS.creative, description: "그림·썸네일·짧은 영상" },
  { id: "coding", label: DOMAIN_LABELS.coding, description: "AI와 함께 코드 짜기" },
  { id: "data", label: DOMAIN_LABELS.data, description: "엑셀·리포트를 쉽게" },
  { id: "education", label: DOMAIN_LABELS.education, description: "가르치거나 배우는 데" },
  { id: "startup", label: DOMAIN_LABELS.startup, description: "AI로 사업 기회 찾기" },
  { id: UNSURE_ID, label: "잘 모르겠어요", description: "폭넓게 추천받을게요", exclusive: true },
];

export const GOAL_OPTIONS: QuestionOption<Goal | typeof UNSURE_ID>[] = [
  { id: "understand", label: GOAL_LABELS.understand, description: "AI 원리를 제대로 알고 싶어요" },
  { id: "use_tools", label: GOAL_LABELS.use_tools, description: "당장 일에 써먹고 싶어요" },
  { id: "build_agents", label: GOAL_LABELS.build_agents, description: "내 일을 돕는 AI 비서 만들기" },
  { id: "build_products", label: GOAL_LABELS.build_products, description: "AI로 서비스나 앱 만들기" },
  { id: UNSURE_ID, label: "아직 잘 모르겠어요", description: "AI가 뭔지부터 천천히", exclusive: true },
];

export const DOMAIN_QUESTION: DomainQuestion = {
  id: "domains",
  step: "domain",
  type: "multi",
  maxSelect: MAX_DOMAINS,
  title: "어디에 AI를 쓰고 싶으세요?",
  options: DOMAIN_OPTIONS,
};

export const GOAL_QUESTION: GoalQuestion = {
  id: "goal",
  step: "goal",
  type: "multi",
  maxSelect: MAX_GOALS,
  ordered: true,
  title: "AI로 무엇을 하고 싶으세요?",
  hints: [
    { term: "에이전트", text: "알아서 계획하고 도구를 써서 일을 끝내는 AI예요.", glossaryId: "ai-agent" },
  ],
  options: GOAL_OPTIONS,
};

/** 공부 방법 표시용 짧은 이름 (결과 요약 칩 "공부 방법: 실습 위주") */
export const STUDY_STYLE_LABELS: Record<StudyStyle, string> = {
  lectures: "강의 먼저",
  practice: "실습 위주",
  theory: "개념 위주",
  practice_theory: "실습 + 개념",
  all: "골고루",
};

export const STUDY_OPTIONS: QuestionOption<StudyStyle>[] = [
  { id: "lectures", label: "강의부터 볼래요", description: "추천 강의를 순서대로 볼래요" },
  { id: "practice", label: "직접 해보며 배울래요", description: "따라 하는 실습이 제일 좋아요" },
  { id: "theory", label: "개념부터 알고 싶어요", description: "용어와 원리를 먼저 알래요" },
  { id: "practice_theory", label: "실습하며 개념도 챙길래요", description: "해 보고, 원리도 짧게 읽어요" },
  { id: "all", label: "골고루 다 할래요", description: "강의·실습·개념을 섞어서" },
];

/** 한국어 강의 우선 (공부 방법 화면 아래 체크 하나. 예전 '강의 언어' 질문을 합쳤다) */
export const PREFER_KOREAN_ID = "preferKorean";
export const KOREAN_TOGGLE = {
  id: PREFER_KOREAN_ID,
  label: "한국어 강의를 먼저 보여 주세요",
  description: "한국어 자막이 있는 강의도 포함해요",
  /** 처음 화면에 들어오면 켜진 상태 (한국어 서비스의 대부분 사용자가 원한다) */
  defaultOn: true,
} as const;

export const STUDY_QUESTION: StudyQuestion = {
  id: "study",
  step: "study",
  type: "single",
  title: "어떻게 배우는 게 편하세요?",
  options: STUDY_OPTIONS,
};

/** 화면 순서대로 정렬된 전체 질문 목록 (7개: 수준 4 · 분야 · 목표 · 공부 방법) */
export const DIAGNOSIS_QUESTIONS: Question[] = [...LEVEL_QUESTIONS, DOMAIN_QUESTION, GOAL_QUESTION, STUDY_QUESTION];

/** 지금 답 기준으로 보여 줄 질문 목록. 진단 v4부터는 건너뛰는 질문이 없어 늘 전체 목록이다 (예전 호출 호환) */
export function visibleQuestions(_answers: DiagnosisAnswers = {}): Question[] {
  void _answers;
  return DIAGNOSIS_QUESTIONS;
}

/** 전체 질문 수 */
export const QUESTION_COUNT = DIAGNOSIS_QUESTIONS.length;
/** 랜딩 "질문 7개" */
export const QUESTION_COUNT_TEXT = `${QUESTION_COUNT}`;
/** 질문 하나에 드는 시간 어림값(초). 선택지 읽기 + 용어 한 입 */
export const SECONDS_PER_QUESTION = 10;
/** 예상 소요 시간(분, 반올림, 최소 1). 랜딩 "약 N분"·"N분 진단" */
export const DIAGNOSIS_MINUTES = Math.max(1, Math.round((QUESTION_COUNT * SECONDS_PER_QUESTION) / 60));

/**
 * 목표 답 → `Goal[]` (우선순위 순). 잘못되면 null.
 *  - "아직 잘 모르겠어요"(unsure) 단독 → ["understand"]
 *  - unsure를 다른 목표와 섞거나, 모르는 값, 0개 → null
 *  - 중복은 처음 나온 것만 남긴다 (순서 유지)
 */
export function parseGoals(raw: readonly string[] | undefined): Goal[] | null {
  const uniq = [...new Set(raw ?? [])];
  if (uniq.length === 1 && uniq[0] === UNSURE_ID) return ["understand"];
  if (uniq.length < 1 || uniq.length > MAX_GOALS || !uniq.every(isGoal)) return null;
  return uniq as Goal[];
}

/**
 * 모든 답을 `DiagnosisResult`로 변환한다.
 * 수준 질문은 빠져도 0점으로 계산하지만(코딩을 안 하면 AI 코딩 질문은 묻지 않는다),
 * 분야·목표·공부 방법·한국어 선호가 없거나 잘못되면 null을 돌려준다.
 *  - 분야: 1~3개, 또는 "잘 모르겠어요"(unsure) 단독 → `domains: []` (분야 미정).
 *    아무것도 고르지 않은 것(빈 배열·없음)은 "아직 답하지 않음"이라 null.
 *    "잘 모르겠어요"와 다른 분야를 함께 보내면 잘못된 입력으로 보고 null.
 *  - 목표: 1~4개(고른 순서 = 우선순위). "잘 모르겠어요" 단독 → ["understand"].
 *  - 공부 방법: StudyStyle 하나. 한국어 선호: "yes" | "no" (화면에서는 체크, 처음엔 켜짐)
 */
export function buildDiagnosis(answers: DiagnosisAnswers): DiagnosisResult | null {
  const rawDomains = [...new Set(answers[DOMAIN_QUESTION.id] ?? [])];
  let domains: Domain[];
  if (rawDomains.length === 1 && rawDomains[0] === UNSURE_ID) {
    domains = [];
  } else {
    if (rawDomains.length < 1 || rawDomains.length > MAX_DOMAINS || !rawDomains.every(isDomain)) return null;
    domains = rawDomains as Domain[];
  }

  const goals = parseGoals(answers[GOAL_QUESTION.id]);
  if (!goals) return null;

  const studyStyle = answers[STUDY_QUESTION.id]?.[0];
  if (!isStudyStyle(studyStyle)) return null;

  const ko = answers[PREFER_KOREAN_ID]?.[0];
  if (ko !== "yes" && ko !== "no") return null;

  return {
    level: scoreToLevel(answers),
    domains,
    goals,
    preferKorean: ko === "yes",
    studyStyle,
  };
}
