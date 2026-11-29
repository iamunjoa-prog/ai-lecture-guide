/**
 * 데이터 계약 (Phase 0). 이 파일은 PM만 수정한다.
 * 변경이 필요하면 PM에게 요청 → 반영 후 모든 에이전트가 따른다.
 */

/** AI 활용 수준 */
export type Level = "beginner" | "user" | "practitioner" | "developer";

/** 적용 분야 */
export type Domain =
  | "automation" // 업무 자동화
  | "marketing" // 마케팅·콘텐츠
  | "coding" // 코딩
  | "data" // 데이터 분석
  | "education" // 교육
  | "startup" // 창업·비즈니스
  | "creative"; // 이미지·영상 제작

/** 목표 */
export type Goal =
  | "understand" // 개념 이해
  | "use_tools" // 업무 도구로 쓰기
  | "build_agents" // 나만의 에이전트 만들기
  | "build_products"; // AI 제품 만들기

export type Language = "ko" | "en";

/** 강사 선정 기준 (하나 이상 충족해야 등록 가능) */
export type CredentialType =
  | "founder" // AI 기업 창업자
  | "core_researcher" // 핵심 연구자·기술 창시자
  | "professor" // 대학 정규 강의 교수
  | "official_channel"; // 기업 공식 채널

export interface Instructor {
  id: string; // kebab-case, 예: "andrej-karpathy"
  name: string; // 표시 이름 (한국어 우선, 예: "안드레이 카파시")
  nameEn: string;
  title: string; // 이력 한 줄, 예: "OpenAI 공동창업자 · 전 테슬라 AI 총괄"
  credentials: CredentialType[];
  credentialNote: string; // 선정 근거 설명
  channelUrl: string; // 유튜브 채널 URL
  photoUrl?: string;
}

export interface Video {
  id: string; // 유튜브 videoId (11자) 또는 playlist id
  kind: "video" | "playlist";
  url: string; // 실제 검증된 URL만
  title: string;
  instructorId: string; // Instructor.id 참조
  language: Language;
  hasKoreanSubtitle: boolean;
  durationMin: number; // 플레이리스트는 총합 근사치
  levels: Level[]; // 적합한 수준
  domains: Domain[]; // 관련 분야 (범용이면 전부)
  goals: Goal[]; // 도움이 되는 목표
  summary: string; // 강의 한 줄 소개
  takeaways: [string, string, string]; // 강의로 얻을 수 있는 것 3가지
  verifiedAt: string; // 링크 확인 날짜 ISO (YYYY-MM-DD)
  terms?: string[]; // 이 강의의 핵심 용어 GlossaryTerm.id 2~3개
}

/** 강의 전에 알아두면 좋은 용어 */
export interface GlossaryTerm {
  id: string; // kebab-case, 예: "prompt", "context-window"
  term: string; // 표시 이름 (한국어 우선, 예: "프롬프트")
  termEn?: string; // 영어 원어 (예: "Prompt")
  level: Level; // 이 용어를 처음 알아야 하는 수준
  goals: Goal[]; // 특히 중요한 목표 (범용이면 전부)
  short: string; // 한 줄 정의 (40자 안팎)
  detail: string; // 쉬운 설명 2~3문장, 비유 환영
  example?: string; // 실제 쓰임 예시 한 문장
  related?: string[]; // 관련 용어 id
}

/** 진단 후 보여주는 '3분 이론' 개념 (대중 눈높이 설명) */
export interface TheoryConcept {
  id: string; // kebab-case
  level: Level; // 이 개념을 보여줄 수준
  core: boolean; // 해당 수준의 공통 개념이면 true (수준당 1개)
  goals: Goal[]; // core가 아닐 때 어떤 목표에 보여줄지
  title: string; // 짧은 제목, 예: "AI는 '다음 말'을 예측하는 기계예요"
  summary: string; // 한 줄 요약 (50자 안팎)
  body: string[]; // 쉬운 설명 문단 3~4개
  analogy: string; // 일상 비유 한 문단
  tryIt?: string; // 바로 해볼 수 있는 한 가지 (선택)
  termIds: string[]; // 관련 GlossaryTerm.id (강의 연결에도 사용)
  sources: { title: string; url: string; publisher: string }[]; // 근거 출처 2개 이상
}

/** 선호 공부 방법 */
export type StudyStyle =
  | "lectures" // 강의 먼저 본다
  | "practice" // 실습 위주로 한다
  | "theory" // 이론(개념·용어) 위주로 본다
  | "practice_theory" // 실습 + 이론
  | "all"; // 강의·실습·이론 다 조합

/** 실습 2.0: 앱 선택 */
export type PracticeApp = "chatgpt" | "claude" | "gemini" | "claude_code" | "codex" | "gemini_cli";

/** 실습 2.0: 생활 분야 */
export type LifeCategory =
  | "work" // 업무
  | "family" // 가족
  | "home" // 살림
  | "travel" // 여행
  | "kids" // 자녀교육
  | "money" // 재테크 (정리·공부·비교만, 투자 조언 금지)
  | "career"; // 커리어·자기계발

/** 실습 2.0 카드 (강의와 분리된 과정별 실습). 과정 = Level, 심화 과정 = "developer" */
export interface PracticeCard {
  id: string; // kebab-case
  course: Level; // 이 실습이 속한 과정
  order: number; // 과정 안 순서 1~4 (로드맵 단계와 맞춤: 1→기초, 2→실전, 3·4→한 단계 더)
  kind: "try" | "safety" | "setup" | "build" | "connect" | "automate" | "research";
  title: string;
  minutes: number; // 예상 소요 시간
  outcome: string; // 이 실습으로 얻는 것 (한 문장)
  apps: PracticeApp[]; // 고를 수 있는 앱 (입문~응용: chatgpt/claude/gemini, 심화: claude_code/codex/gemini_cli)
  appGuides: Partial<
    Record<
      PracticeApp,
      {
        path: string;
        available: boolean;
        note?: string;
        alternative?: string;
        /** 이 앱에서 이 실습의 이용 조건. 확인하지 못했으면 비워 둔다(단정 금지). */
        conditions?: PracticeCondition[];
      }
    >
  >; // ① 가는 길
  steps: string[]; // 공통 진행 순서 3~5개 (①②③ 설명)
  examples: Partial<Record<LifeCategory, { send?: string; check?: string; success?: string; result?: string }>>; // 분야별 ② 보낼 말 · ③ 확인 · ✅ 성공 · 실습을 마치면(선택)
  success: string; // 기본 성공 기준
  cautions: string[]; // ⚠️ 주의
  help: Partial<Record<PracticeApp, string>>; // 공식 도움말 URL
  relatedLectureIds: string[]; // 더 알고 싶다면 (선택)
  sourcesChecked: { claim: string; url: string; checked: "원문 확인" | "검색 확인" }[];
  // ---- 실습 페이지 개선 (2026-11-29 요청서) — 모두 선택 필드, 없으면 기존 필드로 대체 ----
  summary?: string; // 제목 바로 아래 설명 (사용 목적·활용 결과 중심)
  result?: string; // "실습을 마치면" 결과물 (짧게)
  learn?: string; // 1. 무엇을 배우나요?
  prerequisites?: string[]; // 2. 시작하기 전에 무엇이 필요한가요?
  troubleshooting?: { problem: string; fix: string }[]; // 막히기 쉬운 곳과 해결 방법
  otherUses?: string[]; // 6. 다른 상황에도 활용해 보세요
  termIds?: string[]; // 연결할 용어집 GlossaryTerm.id
}

/** 실습 이용 조건 배지 */
export type PracticeCondition =
  | "free" // 무료 이용 가능
  | "paid" // 유료 요금제 필요
  | "partly_paid" // 일부 유료 기능 포함
  | "pc" // PC 환경 권장
  | "setup" // 추가 설정 필요
  | "api_cost"; // 별도 API 이용료 발생 가능

/** 진단 결과 */
export interface DiagnosisResult {
  level: Level;
  domains: Domain[]; // 0~3개 (비어 있으면 분야 미정)
  goals: Goal[]; // 1~4개, 중복 없음. 첫 번째가 가장 우선 ('잘 모르겠어요' → ["understand"])
  preferKorean: boolean;
  studyStyle: StudyStyle; // 없던 예전 링크는 "all"로 해석
}

/** 추천 결과 한 건 */
export interface Recommendation {
  video: Video;
  instructor: Instructor;
  score: number;
  reason: string; // 진단 결과와 연결된 추천 사유
}

/** 로드맵: 단계별 추천 */
export interface Roadmap {
  diagnosis: DiagnosisResult;
  steps: { label: string; items: Recommendation[] }[];
}
