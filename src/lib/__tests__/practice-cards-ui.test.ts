import { describe, expect, it } from "vitest";
import cardsJson from "../../../data/practice-cards.json";
import fixtureJson from "../__fixtures__/practice-cards.sample.json";
import videosJson from "../../../data/videos.json";
import {
  APP_LABELS,
  cardMetaLine,
  cardsForCourse,
  cardStepEntries,
  CATEGORY_LABELS,
  categoriesOf,
  CHAT_APPS,
  CODE_APPS,
  defaultCategory,
  filterHubCards,
  hubQuery,
  LIFE_CATEGORIES,
  nextCardOf,
  parseAppPrefs,
  parseHubFilter,
  pickApp,
  pickCategory,
  practiceCardAnchorId,
  rememberApp,
  resolveCard,
  serializeAppPrefs,
} from "../practice-cards-ui";
import { COURSES } from "../course";
import type { PracticeCard } from "../../types";

const cards = cardsJson as unknown as PracticeCard[];
const fixture = fixtureJson as unknown as PracticeCard[];
const videoIds = new Set((videosJson as { id: string }[]).map((v) => v.id));

const card = (over: Partial<PracticeCard> = {}): PracticeCard => ({
  id: "c1",
  course: "user",
  order: 1,
  kind: "setup",
  title: "카드",
  minutes: 5,
  outcome: "얻는 것",
  apps: ["chatgpt", "claude", "gemini"],
  appGuides: {
    chatgpt: { path: "설정 → A", available: false, note: "개인 요금제는 안 돼요", alternative: "프로젝트를 쓰세요" },
    claude: { path: "설정 → B", available: true },
  },
  steps: ["하나", "둘", "셋"],
  examples: { work: { send: "업무 [칸]" }, kids: { send: "아이", check: "아이 확인", success: "아이 성공" } },
  success: "기본 성공",
  cautions: ["주의"],
  help: { chatgpt: "https://help.openai.com/x", claude: "https://support.claude.com/y" },
  relatedLectureIds: [],
  sourcesChecked: [],
  ...over,
});

describe("실습 카드 데이터 (계약: types.ts PracticeCard)", () => {
  // data/practice-cards.json은 병합 전에는 픽스처와 같고, 콘텐츠 담당 파일이 들어오면 그 파일을 검사한다
  for (const [name, list] of [
    ["data/practice-cards.json", cards],
    ["픽스처", fixture],
  ] as const) {
    it(`${name}: id 고유 · 과정별 앱 묶음 · 순서 1~4 · 가는 길·도움말 · 관련 강의는 실제 강의`, () => {
      expect(list.length).toBeGreaterThan(0);
      expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
      for (const c of list) {
        expect(c.id, c.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(COURSES).toContain(c.course);
        expect(c.order).toBeGreaterThanOrEqual(1);
        expect(c.order).toBeLessThanOrEqual(4);
        const family = c.course === "developer" ? CODE_APPS : CHAT_APPS;
        expect(c.apps.length, c.id).toBeGreaterThan(0);
        for (const a of c.apps) {
          expect(family, `${c.id}/${a}`).toContain(a);
          expect(c.appGuides[a]?.path, `${c.id}/${a} 가는 길`).toBeTruthy();
          if (c.appGuides[a]?.available === false) expect(c.appGuides[a]?.note ?? c.appGuides[a]?.alternative, `${c.id}/${a}`).toBeTruthy();
          if (c.help[a]) expect(c.help[a]).toMatch(/^https:\/\//);
        }
        expect(categoriesOf(c).length, `${c.id} 예시`).toBeGreaterThan(0);
        for (const k of Object.keys(c.examples)) expect(LIFE_CATEGORIES).toContain(k);
        expect(c.steps.length).toBeGreaterThanOrEqual(1);
        for (const id of c.relatedLectureIds) expect(videoIds.has(id), `${c.id} → ${id}`).toBe(true);
      }
    });
  }
  it("픽스처: 과정마다 2~3장", () => {
    for (const c of COURSES) {
      const n = fixture.filter((x) => x.course === c).length;
      expect(n, c).toBeGreaterThanOrEqual(2);
      expect(n, c).toBeLessThanOrEqual(3);
    }
  });
});

describe("고르기", () => {
  it("앱: 기억한 앱이 카드에 있으면 그 앱, 아니면 첫 앱. 대화형·코딩 도구는 따로 기억", () => {
    const c = card();
    expect(pickApp(c, null)).toBe("chatgpt");
    expect(pickApp(c, { chatApp: "gemini" })).toBe("gemini");
    expect(pickApp(card({ apps: ["claude_code", "codex"] }), { chatApp: "gemini", codeApp: "codex" })).toBe("codex");
    expect(pickApp(card({ apps: ["claude_code", "codex"] }), { chatApp: "gemini" })).toBe("claude_code");
    expect(rememberApp({ chatApp: "claude" }, "codex")).toEqual({ chatApp: "claude", codeApp: "codex" });
    expect(rememberApp({ codeApp: "codex" }, "gemini")).toEqual({ codeApp: "codex", chatApp: "gemini" });
  });
  it("생활 분야: 예시가 있는 분야만. 기억 → 기본(진단 분야) → 업무 → 첫 분야", () => {
    const c = card();
    expect(categoriesOf(c)).toEqual(["work", "kids"]);
    expect(pickCategory(c, "kids")).toBe("kids");
    expect(pickCategory(c, "travel")).toBe("work"); // 여행 예시는 없어서
    expect(pickCategory(c, undefined, "kids")).toBe("kids");
    expect(pickCategory(card({ examples: { home: { send: "살림" } } }), "kids")).toBe("home");
    expect(pickCategory(card({ examples: {} }), "kids")).toBeNull();
  });
  it("진단 분야 → 기본 생활 분야 (교육 → 자녀교육, 창업 → 커리어, 나머지 업무)", () => {
    expect(defaultCategory([])).toBe("work");
    expect(defaultCategory(["marketing", "education"])).toBe("kids");
    expect(defaultCategory(["startup"])).toBe("career");
    expect(defaultCategory(["coding", "data"])).toBe("work");
  });
  it("카드 채우기: 고른 앱의 가는 길·도움말, 고른 분야의 보낼 말·확인·성공(없으면 공통)", () => {
    const c = card();
    const a = resolveCard(c, "chatgpt", "work");
    expect(a).toMatchObject({ appLabel: "ChatGPT", send: "업무 [칸]", check: "셋", success: "기본 성공", helpUrl: "https://help.openai.com/x" });
    expect(a.guide).toMatchObject({ available: false, alternative: "프로젝트를 쓰세요" });
    const b = resolveCard(c, "claude", "kids");
    expect(b).toMatchObject({ send: "아이", check: "아이 확인", success: "아이 성공", helpUrl: "https://support.claude.com/y" });
    expect(resolveCard(c, "gemini", "work")).toMatchObject({ guide: null, helpUrl: null });
    expect(resolveCard(card({ examples: { money: { send: "돈" } } }), "claude", "money").moneyNote).toBe(true);
  });
  it("과정 카드 순서 · 다음 카드 · 단계 · 메타 줄 · 앵커", () => {
    const list = [card({ id: "b", order: 3 }), card({ id: "a", order: 1 }), card({ id: "z", course: "beginner" }), card({ id: "c", order: 3 })];
    const user = cardsForCourse(list, "user");
    expect(user.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(nextCardOf(list, user[0])?.id).toBe("b");
    expect(nextCardOf(list, user[2])).toBeUndefined();
    expect(cardStepEntries(user, ["기초 다지기", "실전 활용", "한 단계 더"]).map((e) => [e.card.id, e.stepNumber, e.stepLabel])).toEqual([
      ["a", 1, "기초 다지기"],
      ["b", 3, "한 단계 더"],
      ["c", 3, "한 단계 더"],
    ]);
    expect(cardMetaLine(card({ kind: "try", minutes: 7 }), "입문 과정")).toBe("입문 과정 · 써보기 · 약 7분");
    expect(practiceCardAnchorId("first-chat")).toBe("pcard-first-chat");
  });
  it("라벨: 앱 6개 · 생활 분야 7개", () => {
    expect(Object.keys(APP_LABELS)).toHaveLength(6);
    expect(LIFE_CATEGORIES.map((c) => CATEGORY_LABELS[c])).toEqual(["업무", "가족", "살림", "여행", "자녀교육", "재테크", "커리어·자기계발"]);
  });
});

describe("앱·분야 기억 (aig:practice:v1)", () => {
  it("검증: 틀린 값은 버리고, 대화형 칸에 코딩 도구가 오면 버린다", () => {
    expect(parseAppPrefs(serializeAppPrefs({ chatApp: "claude", codeApp: "codex", category: "kids" }))).toEqual({
      chatApp: "claude",
      codeApp: "codex",
      category: "kids",
    });
    expect(parseAppPrefs('{"version":1,"chatApp":"codex","codeApp":"claude","category":"pets"}')).toEqual({});
    expect(parseAppPrefs("{broken")).toEqual({});
    expect(parseAppPrefs({ version: 2, chatApp: "claude" })).toEqual({});
  });
});

describe("/practice 실습 모음 필터", () => {
  const items = [
    { card: card({ id: "a", course: "beginner" }) },
    { card: card({ id: "b", course: "developer", apps: ["claude_code", "codex"], examples: { home: { send: "x" } } }) },
  ];
  it("주소 ↔ 필터 (예전 ?l= 도 과정으로)", () => {
    expect(parseHubFilter({ c: "user", cat: "kids", app: "gemini" })).toEqual({ course: "user", category: "kids", app: "gemini" });
    expect(parseHubFilter({ l: "practitioner" }).course).toBe("practitioner");
    expect(parseHubFilter({ c: "x", cat: "y", app: "z" })).toEqual({ course: "all", category: "all", app: "all" });
    expect(hubQuery({ course: "developer", category: "all", app: "codex" })).toBe("?c=developer&app=codex");
    expect(hubQuery({ course: "all", category: "all", app: "all" })).toBe("");
  });
  it("과정 · 생활 분야(예시가 있는 카드) · 앱", () => {
    expect(filterHubCards(items, { course: "developer", category: "all", app: "all" }).map((i) => i.card.id)).toEqual(["b"]);
    expect(filterHubCards(items, { course: "all", category: "kids", app: "all" }).map((i) => i.card.id)).toEqual(["a"]);
    expect(filterHubCards(items, { course: "all", category: "all", app: "codex" }).map((i) => i.card.id)).toEqual(["b"]);
  });
});
