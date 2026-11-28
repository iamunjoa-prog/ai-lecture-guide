import { describe, expect, it } from "vitest";
import realVideos from "../../../data/videos.json";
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
import type { Level, PracticeApp, PracticeCard, Video } from "../../types";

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
  ...Object.values(c.examples).flatMap((e) => [e!.send ?? "", e!.check ?? "", e!.success ?? ""]),
];

describe("practice-cards.json", () => {
  // 오너 목록: 기존 12장 + 새 3장 = 15장 (입문 4 · 활용 4 · 실무 4 · 심화 3)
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

  it("과정별 앱: 입문~실무는 ChatGPT·Claude·Gemini 셋 다, 심화는 Claude Code·Codex(+Gemini CLI)", () => {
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

  it("분야 키가 맞고, 입문~실무는 7개 분야 모두, 심화·안전 카드는 4개 이상", () => {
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
      expect(c.steps.length, c.id).toBeLessThanOrEqual(5);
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
  it("유료 요금제 기준 문구가 있다", () => {
    expect(PLAN_BASIS.label).toBe("유료 요금제 기준");
    expect(PLAN_BASIS.detail).toContain("ChatGPT Plus");
    expect(PLAN_BASIS.detail).toContain("Claude Pro");
    expect(PLAN_BASIS.detail).toContain("Google AI Pro");
  });
});
