import { describe, expect, it } from "vitest";
import realGlossary from "../../../data/glossary.json";
import {
  buildDiagnosis,
  DIAGNOSIS_MINUTES,
  DIAGNOSIS_QUESTIONS,
  DOMAIN_LABELS,
  DOMAIN_OPTIONS,
  DOMAINS,
  GOAL_LABELS,
  GOAL_OPTIONS,
  GOAL_QUESTION,
  GOALS,
  HINT_MAX_CHARS,
  isDomain,
  LEVEL_LABELS,
  LEVEL_MAX_SCORE,
  LEVEL_QUESTIONS,
  LEVEL_THRESHOLDS,
  LEVELS,
  levelScore,
  MAX_GOALS,
  parseGoals,
  QUESTION_COUNT,
  scoreToLevel,
  UNSURE_ID,
} from "../questions";
import {
  COPY_LIMITS,
  KOREAN_TOGGLE,
  OPTION_HINT_MAX_CHARS,
  QUESTION_COUNT_TEXT,
  STARTING_LEVELS,
  STUDY_OPTIONS,
  STUDY_QUESTION,
  STUDY_STYLE_LABELS,
  STUDY_STYLES,
  visibleQuestions,
} from "../questions";
import type { GlossaryTerm, Level } from "../../types";

const glossaryIds = new Set((realGlossary as GlossaryTerm[]).map((t) => t.id));
const len = (s: string) => [...s].length;

/** 수준 질문 4개의 답을 순서대로 받는다 (빈도, 요청, 활용 깊이, AI로 도구 만들기) */
const A = (freq: string, prompt: string, work: string, build: string) => ({
  lv_frequency: freq,
  lv_prompt: prompt,
  lv_work: work,
  lv_build: build,
});
const base = A("never", "simple", "none", "none");

describe("질문지 구조", () => {
  it("수준 질문은 4개, 질문당 선택지 5개 이하(한 화면), 옵션 id는 질문 안에서 고유", () => {
    expect(LEVEL_QUESTIONS.length).toBe(4);
    for (const q of LEVEL_QUESTIONS) {
      expect(q.options.length, q.id).toBeLessThanOrEqual(5);
      const ids = q.options.map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it("수준 선택지는 위에서 아래로 점수가 커진다 (순서가 분명함), 첫 선택지는 0점", () => {
    for (const q of LEVEL_QUESTIONS) {
      const pts = q.options.map((o) => o.points);
      expect(pts[0], q.id).toBe(0);
      for (let i = 1; i < pts.length; i++) expect(pts[i], `${q.id}/${q.options[i].id}`).toBeGreaterThan(pts[i - 1]);
    }
  });
  it("수준 질문 순서: 빈도 → 요청 → 활용 깊이 → AI로 도구 만들기 (코딩·API 질문은 하나로 합쳤다)", () => {
    expect(LEVEL_QUESTIONS.map((q) => q.id)).toEqual(["lv_frequency", "lv_prompt", "lv_work", "lv_build"]);
    expect(LEVEL_QUESTIONS.at(-1)?.title).toBe("AI로 간단한 도구를 만들어 봤나요?");
    expect(LEVEL_MAX_SCORE).toBe(15);
  });
  it("비전문가 대상: API·배포·SDK 같은 개발 용어를 선택지에 쓰지 않는다", () => {
    for (const q of LEVEL_QUESTIONS) for (const o of q.options) expect(`${o.label} ${o.description ?? ""}`).not.toMatch(/API|배포|SDK|Copilot|Cursor/);
  });
  it("선택지는 자기 평가가 아니라 행동 문장이다 ('잘해요'·'능숙' 같은 말을 쓰지 않는다)", () => {
    for (const q of LEVEL_QUESTIONS) for (const o of q.options) expect(o.label).not.toMatch(/잘해요|능숙|전문가 수준|고수/);
  });
  it("분야 7개 · 이미지·영상 제작(creative)은 마케팅·콘텐츠 바로 뒤", () => {
    expect(DOMAINS).toHaveLength(7);
    expect(DOMAIN_OPTIONS.map((o) => o.id)).toEqual(["automation", "marketing", "creative", "coding", "data", "education", "startup", UNSURE_ID]);
    expect(DOMAIN_LABELS.creative).toBe("이미지·영상 제작");
    expect(DOMAIN_OPTIONS.find((o) => o.id === "creative")?.description).toMatch(/그림|썸네일|영상/);
    expect(isDomain("creative")).toBe(true);
  });
  it("분야 7개·목표 4개 + 각각 '잘 모르겠어요' 하나, 모두 라벨/설명이 있다", () => {
    expect(DOMAIN_OPTIONS.map((o) => o.id).sort()).toEqual([...DOMAINS, UNSURE_ID].sort());
    expect(GOAL_OPTIONS.map((o) => o.id).sort()).toEqual([...GOALS, UNSURE_ID].sort());
    for (const o of [...DOMAIN_OPTIONS, ...GOAL_OPTIONS]) {
      expect(o.label && o.description).toBeTruthy();
    }
  });
  it("'잘 모르겠어요'는 마지막 선택지이고, 분야·목표 모두 배타(exclusive)다", () => {
    expect(DOMAIN_OPTIONS.at(-1)).toMatchObject({ id: UNSURE_ID, exclusive: true });
    expect(DOMAIN_OPTIONS.filter((o) => o.exclusive)).toHaveLength(1);
    expect(GOAL_OPTIONS.at(-1)).toMatchObject({ id: UNSURE_ID, exclusive: true });
    expect(GOAL_OPTIONS.filter((o) => o.exclusive)).toHaveLength(1);
    // 목표의 두 선택지(개념 이해 / 아직 잘 모르겠어요)는 서로 다른 문구
    const u = GOAL_OPTIONS.find((o) => o.id === "understand")!;
    const s = GOAL_OPTIONS.find((o) => o.id === UNSURE_ID)!;
    expect(u.label).not.toBe(s.label);
    expect(u.description).not.toBe(s.description);
  });
  it("목표는 최대 4개 다중 선택, 고른 순서가 우선순위", () => {
    expect(GOAL_QUESTION).toMatchObject({ type: "multi", maxSelect: MAX_GOALS, ordered: true });
    expect(MAX_GOALS).toBe(4);
  });
  it("라벨 맵이 모든 값을 덮는다", () => {
    LEVELS.forEach((l) => expect(LEVEL_LABELS[l]).toBeTruthy());
    DOMAINS.forEach((d) => expect(DOMAIN_LABELS[d]).toBeTruthy());
    GOALS.forEach((g) => expect(GOAL_LABELS[g]).toBeTruthy());
  });
  it("질문 id가 전체에서 고유하다", () => {
    const ids = DIAGNOSIS_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("질문 수·예상 시간은 데이터에서 계산한다 (1~2분)", () => {
    expect(QUESTION_COUNT).toBe(DIAGNOSIS_QUESTIONS.length);
    expect(DIAGNOSIS_MINUTES).toBeGreaterThanOrEqual(1);
    expect(DIAGNOSIS_MINUTES).toBeLessThanOrEqual(2);
  });
});

describe("한 화면 규칙 (진단 v3)", () => {
  it(`제목 ≤ ${COPY_LIMITS.title}자, 보조 설명 ≤ ${COPY_LIMITS.subtitle}자, 라벨 ≤ ${COPY_LIMITS.label}자, 설명 ≤ ${COPY_LIMITS.description}자`, () => {
    for (const q of DIAGNOSIS_QUESTIONS) {
      expect(len(q.title), q.title).toBeLessThanOrEqual(COPY_LIMITS.title);
      if (q.subtitle) expect(len(q.subtitle), q.subtitle).toBeLessThanOrEqual(COPY_LIMITS.subtitle);
      for (const o of q.options) {
        expect(len(o.label), o.label).toBeLessThanOrEqual(COPY_LIMITS.label);
        if (o.description) expect(len(o.description), o.description).toBeLessThanOrEqual(COPY_LIMITS.description);
      }
    }
  });
  it("단일 선택 질문은 선택지 5개 이하, 다중 선택(분야 8 · 목표 5)", () => {
    for (const q of DIAGNOSIS_QUESTIONS) if (q.type === "single") expect(q.options.length, q.id).toBeLessThanOrEqual(5);
    expect(DOMAIN_OPTIONS).toHaveLength(8);
    expect(GOAL_OPTIONS).toHaveLength(5);
  });
  it("질문 순서: 수준 4 → 분야 → 목표 → 공부 방법 = 7개 (언어는 공부 방법 화면의 체크로 합쳤다)", () => {
    expect(DIAGNOSIS_QUESTIONS.map((q) => q.step)).toEqual(["level", "level", "level", "level", "domain", "goal", "study"]);
    expect(DIAGNOSIS_QUESTIONS.at(-1)).toBe(STUDY_QUESTION);
    expect(QUESTION_COUNT).toBe(7);
    expect(QUESTION_COUNT_TEXT).toBe("7");
    expect(KOREAN_TOGGLE).toMatchObject({ id: "preferKorean", defaultOn: true });
  });
  it("건너뛰는 질문이 없다 (visibleQuestions는 늘 전체)", () => {
    expect(visibleQuestions({}).map((q) => q.id)).toEqual(DIAGNOSIS_QUESTIONS.map((q) => q.id));
    expect(visibleQuestions({ lv_build: ["none"] })).toHaveLength(QUESTION_COUNT);
  });
  it("공부 방법: 5개 · URL 값과 같은 id · 짧은 이름", () => {
    expect(STUDY_OPTIONS.map((o) => o.id)).toEqual([...STUDY_STYLES]);
    expect(STUDY_OPTIONS.map((o) => o.label)).toEqual(["강의부터 볼래요", "직접 해보며 배울래요", "개념부터 알고 싶어요", "실습하며 개념도 챙길래요", "골고루 다 할래요"]);
    for (const st of STUDY_STYLES) expect(STUDY_STYLE_LABELS[st]).toBeTruthy();
    expect(STUDY_STYLE_LABELS.practice).toBe("실습 위주");
  });
});

describe("용어 한 입", () => {
  it("수준 질문마다 1~2개", () => {
    for (const q of LEVEL_QUESTIONS) {
      expect(q.hints?.length ?? 0, q.id).toBeGreaterThanOrEqual(1);
      expect(q.hints!.length, q.id).toBeLessThanOrEqual(2);
    }
  });
  it(`설명은 ${HINT_MAX_CHARS}자 이내, 용어·설명이 비어 있지 않고 질문 안에서 용어가 겹치지 않는다`, () => {
    for (const q of DIAGNOSIS_QUESTIONS) {
      const terms = (q.hints ?? []).map((h) => h.term);
      expect(new Set(terms).size, q.id).toBe(terms.length);
      for (const h of q.hints ?? []) {
        expect(h.term.trim(), q.id).not.toBe("");
        expect(len(h.text), `${q.id}/${h.term}: ${h.text}`).toBeLessThanOrEqual(HINT_MAX_CHARS);
        expect(h.text).toMatch(/[.요]$|[A-Za-z]$/);
      }
      for (const o of q.options) if (o.hint) expect(len(o.hint), `${q.id}/${o.id}`).toBeLessThanOrEqual(OPTION_HINT_MAX_CHARS);
    }
  });
  it("4번째 수준 질문(AI로 도구 만들기)의 용어는 '코딩 에이전트 (AI로 만드는 도구)' → 용어집 coding-agent", () => {
    const q = LEVEL_QUESTIONS.find((x) => x.id === "lv_build")!;
    expect(q.hints![0]).toMatchObject({ term: "코딩 에이전트 (AI로 만드는 도구)", glossaryId: "coding-agent" });
  });
  it("glossaryId는 모두 data/glossary.json에 있다", () => {
    let linked = 0;
    for (const q of DIAGNOSIS_QUESTIONS) {
      for (const h of q.hints ?? []) {
        if (h.glossaryId === undefined) continue;
        linked++;
        expect(glossaryIds.has(h.glossaryId), `${q.id}/${h.term} → ${h.glossaryId}`).toBe(true);
      }
    }
    expect(linked).toBeGreaterThanOrEqual(6);
  });
  it("이모지를 쓰지 않는다", () => {
    const emoji = /\p{Extended_Pictographic}/u;
    for (const q of DIAGNOSIS_QUESTIONS) {
      for (const t of [q.title, q.subtitle ?? "", ...(q.hints ?? []).flatMap((h) => [h.term, h.text]), ...q.options.flatMap((o) => [o.label, o.description ?? "", o.hint ?? ""])]) {
        expect(emoji.test(t), t).toBe(false);
      }
    }
  });
});

describe("scoreToLevel — 시작 과정 (입문 · 활용 · 응용만)", () => {
  it("전부 최저 → beginner (0점)", () => {
    expect(levelScore(base)).toBe(0);
    expect(scoreToLevel(base)).toBe("beginner");
  });
  it("빈 답/모르는 옵션은 0점, 예전 질문 id(lv_coding 등)는 무시", () => {
    expect(scoreToLevel({})).toBe("beginner");
    expect(levelScore({ lv_frequency: "???" })).toBe(0);
    expect(scoreToLevel({ lv_coding: "ship", lv_connect: "api", lv_ai_coding: "agent" })).toBe("beginner");
  });
  it("2점 beginner, 3점 user", () => {
    const two = { ...base, lv_frequency: "weekly" };
    expect(levelScore(two)).toBe(2);
    expect(scoreToLevel(two)).toBe("beginner");
    const three = { ...base, lv_frequency: "daily" };
    expect(levelScore(three)).toBe(LEVEL_THRESHOLDS.user);
    expect(scoreToLevel(three)).toBe("user");
  });
  it("대화형 사용만으로는(최대 9점, 코드를 돌려 본 것까지 10점) 응용에 닿지 않는다", () => {
    const nine = A("daily", "saved", "multi", "none");
    expect(levelScore(nine)).toBe(9);
    expect(scoreToLevel(nine)).toBe("user");
    const ten = A("daily", "saved", "multi", "ran");
    expect(levelScore(ten)).toBe(10);
    expect(scoreToLevel(ten)).toBe("user");
  });
  it("'AI에게 통째로 맡김'(delegate) + 8점 이상이면 응용, 7점이면 활용", () => {
    const seven = A("sometimes", "detailed", "agent", "none");
    expect(levelScore(seven)).toBe(7);
    expect(scoreToLevel(seven)).toBe("user");
    const eight = A("weekly", "detailed", "agent", "none");
    expect(levelScore(eight)).toBe(LEVEL_THRESHOLDS.practitioner);
    expect(scoreToLevel(eight)).toBe("practitioner");
  });
  it("AI와 도구를 만들어 봤거나 직접 코딩하면(build) 점수와 무관하게 응용", () => {
    expect(scoreToLevel({ ...base, lv_build: "tool" })).toBe("practitioner");
    expect(scoreToLevel({ ...base, lv_build: "code" })).toBe("practitioner");
    expect(scoreToLevel({ ...base, lv_build: "ran" })).toBe("beginner");
  });
  it("가능한 모든 답 조합에서 심화(developer)는 나오지 않는다", () => {
    const [q1, q2, q3, q4] = LEVEL_QUESTIONS;
    const seen = new Set<Level>();
    for (const a of q1.options)
      for (const b of q2.options)
        for (const c of q3.options)
          for (const d of q4.options) seen.add(scoreToLevel(A(a.id, b.id, c.id, d.id)));
    expect([...seen].sort()).toEqual([...STARTING_LEVELS].sort());
    expect(seen.has("developer")).toBe(false);
    expect(scoreToLevel(A("daily", "saved", "agent", "code"))).toBe("practitioner"); // 최고점 15
  });
  it("배열 형태 답도 받는다", () => {
    expect(scoreToLevel({ lv_build: ["code"] })).toBe("practitioner");
  });
});

/**
 * 페르소나 표: 대상(20대 후반~50대 초반 비전문가)이 맞는 시작 과정에 도착하는지.
 * 개발자 페르소나는 이제 응용 과정에서 시작한다(심화는 과정 지도에서 연다). SPEC.md §1 "시작 과정 판정"과 같은 표.
 */
const PERSONAS: { name: string; answers: ReturnType<typeof A>; score: number; level: Level }[] = [
  { name: "처음 써 보는 사회초년생", answers: A("never", "simple", "none", "none"), score: 0, level: "beginner" },
  { name: "가끔 궁금한 것만 물어보는 대학생", answers: A("sometimes", "simple", "basic", "none"), score: 2, level: "beginner" },
  { name: "아이 숙제·가계부에 가끔 쓰는 주부", answers: A("sometimes", "detailed", "files", "none"), score: 4, level: "user" },
  { name: "주 몇 번 요약·번역에 쓰는 사무직", answers: A("weekly", "detailed", "basic", "none"), score: 4, level: "user" },
  { name: "매일 챗봇으로 문서 쓰는 마케터", answers: A("daily", "structured", "files", "none"), score: 7, level: "user" },
  { name: "요청 양식·여러 앱을 쓰지만 맡겨 본 적은 없는 파워 유저", answers: A("daily", "saved", "multi", "none"), score: 9, level: "user" },
  { name: "에이전트를 한 번 써 본 가끔 사용자", answers: A("sometimes", "simple", "agent", "none"), score: 6, level: "user" },
  { name: "AI가 짜 준 코드를 돌려 본 비개발자", answers: A("weekly", "detailed", "files", "ran"), score: 6, level: "user" },
  { name: "워크플로 자동화를 만든 기획자 (코딩 없음)", answers: A("weekly", "detailed", "agent", "none"), score: 8, level: "practitioner" },
  { name: "에이전트에게 조사·보고서를 맡기는 컨설턴트", answers: A("daily", "structured", "agent", "none"), score: 10, level: "practitioner" },
  { name: "AI와 작은 도구를 만들어 본 비개발자", answers: A("weekly", "structured", "files", "tool"), score: 9, level: "practitioner" },
  { name: "AI를 거의 안 쓰는 현업 개발자", answers: A("sometimes", "simple", "basic", "code"), score: 6, level: "practitioner" },
  { name: "코딩 에이전트를 쓰는 현업 개발자", answers: A("daily", "structured", "agent", "code"), score: 14, level: "practitioner" },
];

describe("페르소나 표", () => {
  it(`페르소나 ${PERSONAS.length}명, 시작 과정 세 개가 모두 나오고 심화는 없다`, () => {
    expect(PERSONAS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(PERSONAS.map((p) => p.level))).toEqual(new Set(STARTING_LEVELS));
  });
  it.each(PERSONAS.map((p) => [p.name, p] as const))("%s", (_name, p) => {
    expect(levelScore(p.answers)).toBe(p.score);
    expect(scoreToLevel(p.answers)).toBe(p.level);
  });
});

describe("parseGoals", () => {
  it("순서를 지키고 중복은 처음 것만", () => {
    expect(parseGoals(["build_agents", "use_tools"])).toEqual(["build_agents", "use_tools"]);
    expect(parseGoals(["use_tools", "use_tools", "understand"])).toEqual(["use_tools", "understand"]);
    expect(parseGoals([...GOALS])).toEqual([...GOALS]);
  });
  it("'아직 잘 모르겠어요' 단독 → ['understand']", () => {
    expect(parseGoals([UNSURE_ID])).toEqual(["understand"]);
  });
  it("비었거나, unsure를 섞거나, 모르는 값 → null", () => {
    expect(parseGoals(undefined)).toBeNull();
    expect(parseGoals([])).toBeNull();
    expect(parseGoals([UNSURE_ID, "use_tools"])).toBeNull();
    expect(parseGoals(["get_rich"])).toBeNull();
  });
});

describe("buildDiagnosis", () => {
  it("정상 답 → DiagnosisResult (목표 여러 개, 고른 순서 유지)", () => {
    expect(
      buildDiagnosis({ lv_frequency: ["daily"], domains: ["marketing", "data"], goal: ["build_agents", "use_tools"], preferKorean: ["yes"], study: ["all"] }),
    ).toEqual({ level: "user", domains: ["marketing", "data"], goals: ["build_agents", "use_tools"], preferKorean: true, studyStyle: "all" });
  });
  it("분야 이미지·영상 제작을 다른 분야와 함께 고를 수 있다", () => {
    const ok = { goal: ["use_tools"], preferKorean: ["no"], study: ["all"] };
    expect(buildDiagnosis({ ...ok, domains: ["creative"] })?.domains).toEqual(["creative"]);
    expect(buildDiagnosis({ ...ok, domains: ["marketing", "creative", "education"] })?.domains).toEqual(["marketing", "creative", "education"]);
    expect(buildDiagnosis({ ...ok, domains: ["creative", UNSURE_ID] })).toBeNull();
  });
  it("분야 '잘 모르겠어요' → domains []", () => {
    expect(buildDiagnosis({ domains: ["unsure"], goal: ["use_tools"], preferKorean: ["no"], study: ["all"] })).toEqual({
      level: "beginner", domains: [], goals: ["use_tools"], preferKorean: false, studyStyle: "all",
    });
  });
  it("분야 '잘 모르겠어요'를 다른 분야와 섞거나, 아예 안 고르면 null", () => {
    const ok = { goal: ["use_tools"], preferKorean: ["no"], study: ["all"] };
    expect(buildDiagnosis({ ...ok, domains: ["unsure", "coding"] })).toBeNull();
    expect(buildDiagnosis({ ...ok, domains: undefined })).toBeNull();
  });
  it("목표 '아직 잘 모르겠어요' → ['understand']", () => {
    expect(buildDiagnosis({ domains: ["coding"], goal: ["unsure"], preferKorean: ["yes"], study: ["all"] })).toEqual({
      level: "beginner", domains: ["coding"], goals: ["understand"], preferKorean: true, studyStyle: "all",
    });
    expect(buildDiagnosis({ domains: ["unsure"], goal: ["unsure"], preferKorean: ["yes"], study: ["all"] })).toMatchObject({
      domains: [], goals: ["understand"],
    });
  });
  it("공부 방법: 답대로 들어가고, 없거나 모르는 값이면 null", () => {
    const ok = { domains: ["marketing"], goal: ["understand"], preferKorean: ["yes"] };
    expect(buildDiagnosis({ ...ok, study: ["practice"] })?.studyStyle).toBe("practice");
    expect(buildDiagnosis({ ...ok, study: ["practice_theory"] })?.studyStyle).toBe("practice_theory");
    expect(buildDiagnosis(ok)).toBeNull();
    expect(buildDiagnosis({ ...ok, study: ["video"] })).toBeNull();
  });
  it("분야 0개/4개/모르는 값, 목표 누락·섞임, 한국어 누락 → null", () => {
    const ok = { domains: ["marketing"], goal: ["understand"], preferKorean: ["no"], study: ["all"] };
    expect(buildDiagnosis(ok)).not.toBeNull();
    expect(buildDiagnosis({ ...ok, domains: [] })).toBeNull();
    expect(buildDiagnosis({ ...ok, domains: ["marketing", "data", "coding", "startup"] })).toBeNull();
    expect(buildDiagnosis({ ...ok, domains: ["cooking"] })).toBeNull();
    expect(buildDiagnosis({ ...ok, goal: undefined })).toBeNull();
    expect(buildDiagnosis({ ...ok, goal: [] })).toBeNull();
    expect(buildDiagnosis({ ...ok, goal: ["unsure", "use_tools"] })).toBeNull();
    expect(buildDiagnosis({ ...ok, preferKorean: ["maybe"], study: ["all"] })).toBeNull();
  });
  it("수준은 4개 질문 답으로 정한다 (개발자도 응용 과정에서 시작)", () => {
    const answers = Object.fromEntries(Object.entries(A("daily", "structured", "multi", "code")).map(([k, v]) => [k, [v]]));
    expect(buildDiagnosis({ ...answers, domains: ["coding"], goal: ["build_agents"], preferKorean: ["no"], study: ["all"] })?.level).toBe("practitioner");
  });
});
