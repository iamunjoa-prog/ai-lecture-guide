import { describe, expect, it } from "vitest";
import realVideos from "../../../data/videos.json";
import realGlossary from "../../../data/glossary.json";
import {
  appsFor,
  cardForStep,
  cardsForCourse,
  cardsForStep,
  categoriesOf,
  COURSE_APPS,
  LIFE_CATEGORIES,
  LIFE_CATEGORY_LABELS,
  MONEY_DISCLAIMER,
  placeholdersOf,
  PRACTICE_APP_LABELS,
  PRACTICE_CARDS,
  resolveExample,
} from "../practice-cards";
import type { GlossaryTerm, Level, PracticeApp, PracticeCard, PracticeCondition, Video } from "../../types";

const cards = PRACTICE_CARDS;
const videoIds = new Set((realVideos as Video[]).map((v) => v.id));
const LEVELS: Level[] = ["beginner", "user", "practitioner", "developer"];
const KINDS = ["try", "safety", "setup", "build", "connect", "automate", "research"];
const len = (s: string) => [...s].length;

const allTexts = (c: PracticeCard): string[] => [
  c.title,
  c.outcome,
  c.success,
  ...c.steps,
  ...c.cautions,
  ...Object.values(c.appGuides).flatMap((g) => [g!.path, g!.note ?? "", g!.alternative ?? ""]),
  ...Object.values(c.examples).flatMap((e) => [e!.send ?? "", e!.check ?? "", e!.success ?? "", e!.result ?? ""]),
  c.summary ?? "",
  c.result ?? "",
  c.learn ?? "",
  ...(c.prerequisites ?? []),
  ...(c.otherUses ?? []),
  ...(c.troubleshooting ?? []).flatMap((t) => [t.problem, t.fix]),
];

describe("practice-cards.json", () => {
  // 오너 목록: 기존 12장 + 새 3장 = 15장 (입문 4 · 활용 4 · 응용 4 · 심화 3)
  it("15장, 과정별 4/4/4/3장, order는 과정 안에서 1부터 빈틈없이", () => {
    expect(cards).toHaveLength(15);
    const expected: Record<Level, number> = { beginner: 4, user: 4, practitioner: 4, developer: 3 };
    for (const lv of LEVELS) {
      const orders = cardsForCourse(lv).map((c) => c.order);
      expect(orders, lv).toEqual(Array.from({ length: expected[lv] }, (_, i) => i + 1));
    }
  });

  it("id는 kebab-case이고 중복이 없다", () => {
    const ids = cards.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("kind·course 값이 맞다", () => {
    for (const c of cards) {
      expect(KINDS, c.id).toContain(c.kind);
      expect(LEVELS, c.id).toContain(c.course);
    }
  });

  it("과정별 앱: 입문~응용는 ChatGPT·Claude·Gemini 셋 다, 심화는 Claude Code·Codex(+Gemini CLI)", () => {
    for (const c of cards) {
      if (c.course === "developer") {
        expect(c.apps, c.id).toEqual(expect.arrayContaining(["claude_code", "codex"]));
        for (const a of c.apps) expect(COURSE_APPS.developer, c.id).toContain(a);
      } else {
        expect([...c.apps].sort(), c.id).toEqual(["chatgpt", "claude", "gemini"]);
      }
      expect(new Set(c.apps).size).toBe(c.apps.length);
    }
  });

  it("고를 수 있는 앱마다 가는 길과 https 도움말이 있고, 못 쓰는 앱은 대안이 있다", () => {
    for (const c of cards) {
      for (const a of c.apps) {
        const g = c.appGuides[a];
        expect(g, `${c.id}:${a}`).toBeDefined();
        expect(g!.path.trim().length, `${c.id}:${a}`).toBeGreaterThan(0);
        if (!g!.available) expect(g!.alternative?.trim().length ?? 0, `${c.id}:${a} 대안`).toBeGreaterThan(0);
        expect(c.help[a], `${c.id}:${a} 도움말`).toMatch(/^https:\/\//);
      }
      for (const k of Object.keys(c.appGuides)) expect(c.apps, `${c.id} 남는 appGuide`).toContain(k as PracticeApp);
      for (const u of Object.values(c.help)) expect(u).toMatch(/^https:\/\//);
    }
  });

  it("출처 확인 기록이 1개 이상, https, checked 값이 맞다", () => {
    for (const c of cards) {
      expect(c.sourcesChecked.length, c.id).toBeGreaterThanOrEqual(1);
      for (const s of c.sourcesChecked) {
        expect(s.url, c.id).toMatch(/^https:\/\//);
        expect(["원문 확인", "검색 확인"]).toContain(s.checked);
        expect(s.claim.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("관련 강의는 1~2개이고 실제 있는 강의다", () => {
    for (const c of cards) {
      expect(c.relatedLectureIds.length, c.id).toBeGreaterThanOrEqual(1);
      expect(c.relatedLectureIds.length, c.id).toBeLessThanOrEqual(2);
      for (const id of c.relatedLectureIds) expect(videoIds.has(id), `${c.id}:${id}`).toBe(true);
    }
  });

  it("분야 키가 맞고, 입문~응용는 7개 분야 모두, 심화·안전 카드는 4개 이상", () => {
    for (const c of cards) {
      for (const k of Object.keys(c.examples)) expect(LIFE_CATEGORIES, c.id).toContain(k);
      const n = categoriesOf(c).length;
      if (c.course === "developer" || c.kind === "safety") expect(n, c.id).toBeGreaterThanOrEqual(4);
      else expect(n, c.id).toBe(7);
      for (const e of Object.values(c.examples)) expect(Boolean(e!.send || e!.check || e!.success), c.id).toBe(true);
    }
  });

  it("재테크 예시에는 투자 판단 문구가 있다", () => {
    for (const c of cards) {
      const m = c.examples.money;
      if (!m) continue;
      const text = [m.send, m.check, m.success, c.success, ...c.cautions].join(" ");
      expect(text, c.id).toContain(MONEY_DISCLAIMER);
    }
  });

  it("‘프롬프트’라는 말을 쓰지 않는다 (‘AI에게 보낼 말’로)", () => {
    for (const c of cards) for (const t of allTexts(c)) expect(t, c.id).not.toMatch(/프롬프트/);
  });

  it("보낼 말의 자리표시자 [...]는 최대 1개", () => {
    for (const c of cards)
      for (const [k, e] of Object.entries(c.examples))
        if (e!.send) expect(placeholdersOf(e!.send).length, `${c.id}:${k}`).toBeLessThanOrEqual(1);
  });

  it("길이가 적당하다", () => {
    for (const c of cards) {
      expect(len(c.title), c.id).toBeLessThanOrEqual(30);
      expect(len(c.outcome), c.id).toBeLessThanOrEqual(90);
      expect(len(c.success), c.id).toBeLessThanOrEqual(90);
      expect(c.minutes).toBeGreaterThan(0);
      expect(c.minutes).toBeLessThanOrEqual(60);
      expect(c.steps.length, c.id).toBeGreaterThanOrEqual(3);
      expect(c.steps.length, c.id).toBeLessThanOrEqual(6);
      for (const s of c.steps) expect(len(s), c.id).toBeLessThanOrEqual(160);
      expect(c.cautions.length, c.id).toBeGreaterThanOrEqual(1);
      for (const s of c.cautions) expect(len(s), c.id).toBeLessThanOrEqual(120);
      for (const g of Object.values(c.appGuides)) {
        expect(len(g!.path), c.id).toBeLessThanOrEqual(260);
        expect(len(g!.note ?? ""), c.id).toBeLessThanOrEqual(260);
        expect(len(g!.alternative ?? ""), c.id).toBeLessThanOrEqual(120);
      }
      for (const e of Object.values(c.examples)) {
        expect(len(e!.send ?? ""), c.id).toBeLessThanOrEqual(160);
        expect(len(e!.check ?? ""), c.id).toBeLessThanOrEqual(120);
        expect(len(e!.success ?? ""), c.id).toBeLessThanOrEqual(80);
      }
    }
  });
});

describe("practice-cards helpers", () => {
  it("cardsForCourse는 order 순", () => {
    expect(cardsForCourse("beginner").map((c) => c.order)).toEqual([1, 2, 3, 4]);
    expect(cardsForCourse("developer")[0].id).toBe("api-key-first-call");
  });

  it("cardForStep: order 1→1단계, 2→2단계, 3·4→3단계", () => {
    expect(cardForStep("user", 0)?.order).toBe(1);
    expect(cardForStep("user", 1)?.order).toBe(2);
    expect(cardForStep("user", 2)?.order).toBe(3);
    expect(cardsForStep("user", 2).map((c) => c.order)).toEqual([3, 4]);
    expect(cardsForStep("developer", 2).map((c) => c.order)).toEqual([3]);
    expect(cardForStep("user", 3)).toBeUndefined();
  });

  it("resolveExample: 있으면 그 분야, 없으면 첫 분야로 대신", () => {
    const c = cardsForCourse("beginner")[0];
    expect(resolveExample(c, "career")?.category).toBe("career");
    const fake: PracticeCard = { ...c, examples: { travel: { send: "여행" } } };
    const r = resolveExample(fake, "money");
    expect(r?.category).toBe("travel");
    expect(r?.success).toBe(c.success); // 분야 success가 없으면 카드 기본값
    expect(resolveExample({ ...c, examples: {} }, "work")).toBeUndefined();
    expect(resolveExample(c)?.category).toBe("work");
  });

  it("appsFor는 apps 순서로 이름·가는 길·도움말을 준다", () => {
    const c = cardsForCourse("developer")[1];
    const list = appsFor(c);
    expect(list.map((x) => x.app)).toEqual(c.apps);
    expect(list[0].label).toBe(PRACTICE_APP_LABELS[c.apps[0]]);
    expect(list.every((x) => x.help?.startsWith("https://"))).toBe(true);
  });

  it("라벨이 모두 있다", () => {
    for (const k of LIFE_CATEGORIES) expect(LIFE_CATEGORY_LABELS[k].length).toBeGreaterThan(0);
    expect(LIFE_CATEGORY_LABELS.career).toBe("커리어·자기계발");
    expect(Object.keys(PRACTICE_APP_LABELS)).toHaveLength(6);
  });
});

import { PLAN_BASIS } from "../practice-cards";
describe("안내 기준", () => {
  it("요금제 안내는 요청서 §2 문구이고, '유료 요금제 기준'으로 단정하지 않는다", () => {
    expect(PLAN_BASIS.detail).toBe(
      "무료 AI 서비스로도 시작할 수 있어요. 일부 실습은 유료 요금제나 추가 설정이 필요하며, 필요한 조건은 실습별로 안내해 드려요.",
    );
    expect(PLAN_BASIS.advanced).toContain("API 이용료는 별개");
    expect(PLAN_BASIS.label).not.toContain("유료 요금제 기준");
  });
});

// ---------------------------------------------------------------------------
// 실습 페이지 개선 (오너 요청서 2026-11-29). §5 제목·설명, §6 결과물은 원문 그대로여야 한다.
// ---------------------------------------------------------------------------
const SPEC: Record<string, { title: string; summary: string; result: string }> = {
  "first-chat-today": {
    title: "AI에게 첫 질문 해보기",
    summary: "오늘 저녁 메뉴, 여행 준비물, 평소 궁금했던 것 등 일상 속 질문을 하고 원하는 답을 받아 보세요.",
    result: "AI에게 원하는 답변을 얻는 나만의 질문",
  },
  "ask-with-photos-files": {
    title: "사진과 문서로 질문하기",
    summary: "사진, 안내문, PDF 등을 올리고 내용을 설명하거나 정리해 달라고 요청해 보세요. 내용을 직접 옮겨 적지 않아도 돼요.",
    result: "사진이나 문서의 내용을 정리한 요약본",
  },
  "check-answers-protect-info": {
    title: "AI를 안전하게 사용하는 법",
    summary: "내 대화와 개인정보를 보호하는 설정을 알아보고, AI가 알려 준 답이 맞는지 확인하는 방법을 배워요.",
    result: "개인정보 보호 설정과 AI 답변 확인 방법",
  },
  "summarize-recordings-notes": {
    title: "녹음과 메모를 깔끔하게 정리하기",
    summary: "회의, 강의, 일상 메모에서 중요한 내용을 뽑고 요약하거나 할 일 목록으로 정리해 보세요.",
    result: "녹음이나 메모를 정리한 요약본과 할 일 목록",
  },
  "tell-ai-about-me": {
    title: "AI가 나를 기억하게 만들기",
    summary: "나의 관심사, 취향, 선호하는 답변 방식을 알려 주세요. 메모리 기능을 활용하면 매번 같은 설명을 하지 않아도 나에게 맞는 답변을 받을 수 있어요.",
    result: "나의 취향과 답변 방식이 반영된 AI",
  },
  "project-assistant": {
    title: "프로젝트로 나만의 AI 비서 만들기",
    summary: "여행 계획, 자녀교육, 업무 등 주제별로 전용 공간을 만들어 보세요. 관련 자료와 요청사항을 한곳에 모아 두고 계속 활용할 수 있어요.",
    result: "특정 주제를 위한 나만의 AI 작업 공간",
  },
  "save-skills": {
    title: "자주 하는 요청을 스킬로 저장하기",
    summary: "보고서 정리, 영어 번역처럼 AI에게 자주 부탁하는 일의 처리 방법을 저장해 보세요. 필요할 때마다 처음부터 다시 설명하지 않고 활용할 수 있어요.",
    result: "반복해서 사용할 수 있는 나만의 업무 처리 방법",
  },
  "polish-resume-reports": {
    title: "AI와 함께 글쓰기",
    summary: "이메일, 안내문, 자기소개서, 업무 보고서 등 필요한 글을 작성하거나 내가 쓴 글을 더 자연스럽고 읽기 쉽게 다듬어 보세요.",
    result: "바로 활용할 수 있는 이메일, 안내문 또는 보고서",
  },
  "connect-mail-calendar": {
    title: "AI에게 메일과 일정 관리 맡기기",
    summary: "메일과 캘린더를 AI에 연결해 보세요. 중요한 메일을 찾거나 오늘의 일정을 한 번에 정리할 수 있어요.",
    result: "AI를 활용한 메일 및 일정 정리",
  },
  "automate-routine": {
    title: "반복되는 일을 AI로 자동화하기",
    summary: "매일 아침 뉴스 확인하기, 일정 정리하기처럼 반복되는 일을 AI가 정해진 시간에 수행하도록 설정해 보세요.",
    result: "정해진 시간에 실행되는 나만의 AI 알림",
  },
  "delegate-research": {
    title: "AI에게 정보 검색과 비교 맡기기",
    summary: "여행지 비교, 제품 구매, 시장 조사 등 여러 곳의 정보를 AI가 대신 찾아보고 출처와 함께 정리하도록 요청해 보세요.",
    result: "출처와 비교 정보가 포함된 조사 결과",
  },
  "build-small-tool": {
    title: "코딩 없이 나만의 도구 만들기",
    summary: "필요한 기능을 말로 설명하고 계산기, 체크리스트, 학습 퀴즈처럼 직접 사용할 수 있는 작은 도구를 만들어 보세요.",
    result: "직접 사용할 수 있는 계산기, 체크리스트 또는 퀴즈",
  },
  "api-key-first-call": {
    title: "API로 내 프로그램에 AI 연결하기",
    summary: "내가 만든 프로그램에서도 AI를 사용할 수 있도록 API 키를 발급받고 AI에게 첫 요청을 보내 보세요. API 키는 서비스를 이용할 수 있는 권한을 확인하는 비밀 열쇠와 같아요.",
    result: "API를 통해 AI의 답변을 받아오는 첫 프로그램",
  },
  "coding-agent-small-app": {
    title: "코딩 에이전트로 나만의 앱 만들기",
    summary: "코드를 대신 작성하고 수정해 주는 AI를 활용해 나만의 웹사이트나 작은 앱을 만들어 보세요.",
    result: "내가 원하는 기능을 담은 웹사이트 또는 앱",
  },
  "mcp-connect-tools": {
    title: "MCP로 AI와 외부 도구 연결하기",
    summary: "AI가 다른 프로그램이나 내 컴퓨터의 자료를 활용할 수 있도록 연결해 보세요. MCP는 AI와 외부 도구를 연결하기 위한 공통 규칙이에요.",
    result: "외부 자료나 도구를 활용할 수 있는 AI 환경",
  },
};

/** 요청서 번호(01~15) 순서 = 과정 순 → order 순 */
const SPEC_ORDER = Object.keys(SPEC);
const CONDITIONS: PracticeCondition[] = ["free", "paid", "partly_paid", "pc", "setup", "api_cost"];
const glossaryIds = new Set((realGlossary as GlossaryTerm[]).map((t) => t.id));
const MIDDLE_DOT = /[·・]/;

describe("실습 페이지 개선 (2026-11-29 요청서)", () => {
  it("15장 id와 순서가 요청서 번호와 맞다 (입문→활용→실무→심화, order 순)", () => {
    const ordered = LEVELS.flatMap((lv) => cardsForCourse(lv).map((c) => c.id));
    expect(ordered).toEqual(SPEC_ORDER);
  });

  it("제목·설명(summary)·결과물(result)이 요청서 원문과 같다", () => {
    for (const c of cards) {
      const s = SPEC[c.id];
      expect(s, c.id).toBeDefined();
      expect(c.title, c.id).toBe(s.title);
      expect(c.summary, c.id).toBe(s.summary);
      expect(c.result, c.id).toBe(s.result);
    }
  });

  it("모든 카드에 learn·prerequisites·otherUses가 있다", () => {
    for (const c of cards) {
      expect(c.learn?.trim().length ?? 0, c.id).toBeGreaterThan(0);
      expect(len(c.learn ?? ""), c.id).toBeLessThanOrEqual(160);
      expect(c.prerequisites?.length ?? 0, c.id).toBeGreaterThanOrEqual(1);
      expect(c.prerequisites!.length, c.id).toBeLessThanOrEqual(5);
      for (const p of c.prerequisites!) expect(len(p), c.id).toBeLessThanOrEqual(80);
      expect(c.otherUses?.length ?? 0, c.id).toBeGreaterThanOrEqual(2);
      expect(c.otherUses!.length, c.id).toBeLessThanOrEqual(3);
      for (const u of c.otherUses!) expect(len(u), c.id).toBeLessThanOrEqual(80);
    }
  });

  it("막히기 쉬운 곳은 1~3개, problem·fix가 있다", () => {
    for (const c of cards) {
      const ts = c.troubleshooting ?? [];
      expect(ts.length, c.id).toBeGreaterThanOrEqual(1);
      expect(ts.length, c.id).toBeLessThanOrEqual(3);
      for (const t of ts) {
        expect(t.problem.trim().length, c.id).toBeGreaterThan(0);
        expect(t.fix.trim().length, c.id).toBeGreaterThan(0);
        expect(len(t.problem), c.id).toBeLessThanOrEqual(40);
        expect(len(t.fix), c.id).toBeLessThanOrEqual(120);
      }
    }
  });

  it("summary·result·learn·steps에는 가운데점(·)을 쓰지 않는다", () => {
    for (const c of cards)
      for (const t of [c.summary ?? "", c.result ?? "", c.learn ?? "", ...c.steps]) expect(t, c.id).not.toMatch(MIDDLE_DOT);
  });

  it("단계는 ‘~해 보세요’ 같은 행동 안내로 끝난다", () => {
    for (const c of cards) for (const s of c.steps) expect(s, c.id).toMatch(/(보세요|두세요)(\([^)]*\))?\.$/);
  });

  it("termIds는 1~4개이고 모두 용어집에 있다", () => {
    for (const c of cards) {
      expect(c.termIds?.length ?? 0, c.id).toBeGreaterThanOrEqual(1);
      expect(c.termIds!.length, c.id).toBeLessThanOrEqual(4);
      expect(new Set(c.termIds).size, c.id).toBe(c.termIds!.length);
      for (const t of c.termIds!) expect(glossaryIds.has(t), `${c.id}:${t}`).toBe(true);
    }
  });

  it("요청서 §10 우선 용어 10개가 용어집에 있고 실습에 연결돼 있다", () => {
    const priority = ["prompt", "memory", "project-knowledge", "skills", "automation", "api", "api-key", "coding-agent", "cli", "mcp"];
    const linked = new Set(cards.flatMap((c) => c.termIds ?? []));
    for (const id of priority) {
      expect(glossaryIds.has(id), id).toBe(true);
      expect(linked.has(id), id).toBe(true);
    }
  });

  it("이용 조건(conditions)은 정해진 값만, 중복 없이, 무료·유료·일부 유료는 하나만", () => {
    for (const c of cards)
      for (const [a, g] of Object.entries(c.appGuides)) {
        const cs = g!.conditions;
        if (cs === undefined) continue; // 확인 못 함 → 비워 둔다
        expect(cs.length, `${c.id}:${a}`).toBeGreaterThan(0);
        expect(new Set(cs).size, `${c.id}:${a}`).toBe(cs.length);
        for (const x of cs) expect(CONDITIONS, `${c.id}:${a}`).toContain(x);
        expect(cs.filter((x) => x === "free" || x === "paid" || x === "partly_paid").length, `${c.id}:${a}`).toBeLessThanOrEqual(1);
        if (!g!.available) expect(cs, `${c.id}:${a} 못 쓰는 앱에 무료 표시`).not.toContain("free");
      }
  });

  it("api_cost는 심화 과정에만 쓰고, 심화 카드는 api_cost나 ‘API 이용료’ 주의가 있다", () => {
    for (const c of cards) {
      const hasCost = Object.values(c.appGuides).some((g) => g!.conditions?.includes("api_cost"));
      if (c.course !== "developer") expect(hasCost, c.id).toBe(false);
      else expect(hasCost || c.cautions.some((t) => t.includes("API 이용료")), c.id).toBe(true);
    }
    const api = cards.find((c) => c.id === "api-key-first-call")!;
    expect(api.cautions.join(" ")).toContain("유료 AI 구독료와 API 이용료는 별개일 수 있어요");
  });

  it("분야별 result를 쓰면 짧다", () => {
    for (const c of cards) for (const e of Object.values(c.examples)) expect(len(e!.result ?? ""), c.id).toBeLessThanOrEqual(40);
  });
});
