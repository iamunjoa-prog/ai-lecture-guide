import type { Page } from "@playwright/test";
import { expect, journeyReady, learn, LEVEL_TITLES, openSummary, RESULT_QUERY, stepReady, test } from "./fixtures";
import { axeCheck, expectNoOverflow } from "./helpers-saved";

/**
 * 진단 뒤 학습 흐름: /result(요약) → /learn/terms → /learn/lectures → /learn/practice → /learn/skills → /learn/summary
 * 순서는 늘 같고, 공부 방법은 시작 버튼만 바꾼다. 입문 과정은 3단계(스킬 없음).
 */
const BEGINNER = "l=beginner&d=automation&g=understand&ko=1";
const PRACTITIONER = "l=practitioner&d=automation&g=use_tools,build_agents&ko=1";
const BY_LEVEL = {
  beginner: { q: BEGINNER, course: "입문 과정" },
  user: { q: "l=user&d=marketing&g=use_tools&ko=1", course: "활용 과정" },
  practitioner: { q: PRACTITIONER, course: "응용 과정" },
  developer: { q: "l=developer&d=coding&g=build_agents&ko=0", course: "심화 과정" },
} as const;

const indicator = (page: Page) => page.getByRole("navigation", { name: "학습 쪽 이동" });
const footer = (page: Page) => page.getByRole("navigation", { name: "단계 이동" });
const nodeNames = (page: Page) => indicator(page).getByRole("link").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")?.replace(", 다음 단계", "")));

test.describe("진단 결과 요약 (/result)", () => {
  test("짧은 요약만: 제목 · 결론 · 요약 한 줄 · 과정 지도 · 시작 버튼. 강의 목록은 없다", async ({ page, consoleErrors }) => {
    await page.goto(`/result?${PRACTITIONER}`);
    await expect(page).toHaveTitle("진단 결과 | AIGU");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("응용 과정에서 시작해요.");
    await expect(page.getByRole("region", { name: "진단 결론" })).toBeVisible();
    await expect(page.getByTestId("course-map")).toBeVisible();
    // 강의·실습·용어 목록은 이 화면에 없다
    await expect(page.locator("article")).toHaveCount(0);
    await expect(page.getByTestId("roadmap-steps")).toHaveCount(0);
    await expect(page.getByTestId("journey")).toHaveCount(0);
    await expect(page.getByTestId("coverage-note")).toHaveCount(0);
    await expect(page.getByRole("tablist")).toHaveCount(0);
    await expect(page.getByTestId("card-deck")).toHaveCount(0);
    await expect(page.getByTestId("step-indicator")).toHaveCount(0);
    // 화면 아래에 붙은 요소가 없다
    const stickyBottom = await page.evaluate(
      () => [...document.querySelectorAll("body *")].filter((el) => {
        const s = getComputedStyle(el);
        return (s.position === "sticky" || s.position === "fixed") && s.bottom !== "auto" && el.getBoundingClientRect().height > 0;
      }).length,
    );
    expect(stickyBottom).toBe(0);
    // 시작 버튼이 첫 화면(390×844)에 보인다
    await expect(page.getByTestId("start-primary")).toBeInViewport({ ratio: 1 });
    expect(consoleErrors).toEqual([]);
  });

  test("요약 한 줄(분야 · 목표 · 공부 방법)을 펼치면 칩, 공유 · 다시 진단", async ({ page }) => {
    await page.goto(`/result?${PRACTITIONER}`);
    const toggle = page.getByTestId("summary-toggle");
    await expect(toggle).toHaveText(/^진단 요약: 업무 자동화 · 목표 2개 · 골고루$/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("diagnosis-summary")).toBeHidden();
    const summary = await openSummary(page);
    for (const name of ["과정", "분야", "목표", "공부 방법", "언어"]) await expect(summary.getByRole("list", { name })).toBeVisible();
    await expect(summary.getByRole("list", { name: "목표" }).getByRole("listitem").first()).toContainText("1순위");
    await expect(summary).toContainText("한국어 우선");
    await toggle.click();
    await expect(page.getByTestId("diagnosis-summary")).toBeHidden();
    await expect(page.getByRole("button", { name: /^공유/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "다시 진단", exact: true })).toBeVisible();
  });

  test("다시 진단: 진단 기록을 지우고 첫 질문으로", async ({ page }) => {
    await page.goto(`/result?${BEGINNER}`);
    await page.evaluate(() => sessionStorage.setItem("ai-lecture-guide:progress", JSON.stringify({ index: 3, answers: {} })));
    await page.getByRole("button", { name: "다시 진단", exact: true }).click();
    await expect(page).toHaveURL(/\/diagnosis$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(LEVEL_TITLES.frequency);
  });

  test.describe("공유", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });
    test("공유는 지금 주소를 복사한다", async ({ page }) => {
      await page.goto(`/result?${PRACTITIONER}`);
      await page.getByRole("button", { name: /^공유/ }).click();
      await expect(page.getByTestId("toast")).toHaveText("링크를 복사했어요");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
    });
  });

  for (const [level, { q, course }] of Object.entries(BY_LEVEL)) {
    test(`${level}: 제목은 '${course}에서 시작해요.'`, async ({ page }) => {
      await page.goto(`/result?${q}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${course}에서 시작해요.`);
    });
  }
});

test.describe("시작 버튼: 공부 방법은 이것만 바꾼다", () => {
  const CASES = [
    { s: "all", primary: "학습 시작하기 →", to: "terms", secondary: null },
    { s: "lectures", primary: "학습 시작하기 →", to: "terms", secondary: { label: "강의부터 보기", to: "lectures" } },
    { s: "practice", primary: "실습부터 시작하기 →", to: "practice", secondary: { label: "기본 용어부터 보기", to: "terms" } },
    { s: "practice_theory", primary: "실습부터 시작하기 →", to: "practice", secondary: { label: "기본 용어부터 보기", to: "terms" } },
    { s: "theory", primary: "기본 용어부터 시작하기 →", to: "terms", secondary: null },
  ] as const;
  for (const c of CASES) {
    test(`${c.s}: ${c.primary}`, async ({ page }) => {
      const q = `l=user&d=marketing&g=use_tools&ko=1&s=${c.s}`;
      await page.goto(`/result?${q}`);
      const primary = page.getByTestId("start-primary");
      await expect(primary).toHaveText(c.primary);
      await expect(primary).toHaveAttribute("href", learn(c.to, q));
      await expect(page.getByTestId("start-helper")).toHaveText("기본 용어부터 강의, 실습, 스킬까지 순서대로 안내해 드려요.");
      if (c.secondary) {
        await expect(page.getByTestId("start-secondary")).toHaveText(c.secondary.label);
        await expect(page.getByTestId("start-secondary")).toHaveAttribute("href", learn(c.secondary.to, q));
      } else {
        await expect(page.getByTestId("start-secondary")).toHaveCount(0);
      }
      // 단계 순서·표시줄은 공부 방법과 상관없이 같다
      await primary.click();
      await expect(page).toHaveURL(new RegExp(`/learn/${c.to}\\?`));
      expect(await nodeNames(page)).toEqual(["기본 용어 익히기", "강의 보기", "실습하기", "스킬 알아보기", "학습 정리"]);
    });
  }

  test("입문 과정은 안내 문구에 스킬이 없다", async ({ page }) => {
    await page.goto(`/result?${BEGINNER}`);
    await expect(page.getByTestId("start-helper")).toHaveText("기본 용어부터 강의, 실습까지 순서대로 안내해 드려요.");
  });

  test("이어서 하기: 단계를 보기 시작하면 시작 버튼이 '이어서 하기 →'로 바뀐다 (처음부터 시작하기 링크)", async ({ page }) => {
    const q = "l=user&d=marketing&g=use_tools&ko=1&s=practice";
    await page.goto(`/result?${q}`);
    await expect(page.getByTestId("start-primary")).toHaveText("실습부터 시작하기 →");
    await page.getByTestId("start-primary").click();
    await stepReady(page);
    await page.getByRole("link", { name: "강의 보기" }).click();
    await expect(page).toHaveURL(/\/learn\/lectures\?/);
    await stepReady(page);
    await page.getByRole("link", { name: "결과로 돌아가기" }).click();
    await expect(page).toHaveURL(/\/result\?/);
    await expect(page.getByTestId("start-primary")).toHaveText("이어서 하기 →");
    await expect(page.getByTestId("start-primary")).toHaveAttribute("href", learn("lectures", q));
    await expect(page.getByTestId("start-secondary")).toHaveText("처음부터 시작하기");
    await expect(page.getByTestId("start-secondary")).toHaveAttribute("href", learn("practice", q));
    // 다른 진단은 따로 기억한다
    await page.goto(`/result?l=user&d=marketing&g=use_tools&ko=1&s=lectures`);
    await expect(page.getByTestId("start-primary")).toHaveText("학습 시작하기 →");
  });

  test("저장소가 막혀 있어도 기본 시작 버튼으로 동작한다", async ({ page, consoleErrors }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("blocked");
        },
      });
    });
    await page.goto(`/result?${BEGINNER}`);
    await expect(page.getByTestId("start-primary")).toHaveText("학습 시작하기 →");
    await page.getByTestId("start-primary").click();
    await expect(page).toHaveURL(/\/learn\/terms\?/);
    expect(consoleErrors.filter((e) => !/blocked/.test(e))).toEqual([]);
  });
});

test.describe("단계 표시줄", () => {
  test("응용 과정: 용어 · 강의 · 실습 · 스킬 · 정리, 지금 단계는 aria-current=step, 누르면 바로 이동 (잠금 없음)", async ({ page }) => {
    await page.goto(learn("terms", PRACTITIONER));
    await expect(indicator(page).getByTestId("step-label")).toHaveText(["용어", "강의", "실습", "스킬", "정리"]);
    await expect(indicator(page).locator('[aria-current="page"]')).toHaveCount(1);
    await expect(indicator(page).getByRole("link", { name: "기본 용어 익히기" })).toHaveAttribute("aria-current", "page");
    for (const node of [
      { name: "실습하기", url: /\/learn\/practice\?/, h1: "배운 내용을 내 AI로 직접 해 봐요." },
      { name: "스킬 알아보기", url: /\/learn\/skills\?/, h1: "익숙해졌다면, 한 단계 더 나아가 봐요." },
      { name: "강의 보기", url: /\/learn\/lectures\?/, h1: "익힌 용어를 떠올리며 강의를 들어 봐요." },
      { name: "학습 정리", url: /\/learn\/summary\?/, h1: "여기까지 오셨어요." },
      { name: "기본 용어 익히기", url: /\/learn\/terms\?/, h1: "강의를 보기 전에, 기본 용어부터 익혀 봐요." },
    ]) {
      await indicator(page).getByRole("link", { name: node.name }).click();
      await expect(page).toHaveURL(node.url);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(node.h1);
      await expect(indicator(page).getByRole("link", { name: node.name })).toHaveAttribute("aria-current", "page");
      await expect(indicator(page).locator('[aria-current="page"]')).toHaveCount(1);
    }
  });

  test("쪽 이동 탭에는 숫자가 없고 aria-current=page는 정확히 하나, 진도 블록의 '지금 여기'와 모양이 다르다", async ({ page }) => {
    await page.goto(learn("lectures", PRACTITIONER));
    await expect(indicator(page)).not.toContainText(/\d/);
    await expect(indicator(page).locator('[aria-current="page"]')).toHaveCount(1);
    await expect(indicator(page).locator('[aria-current="step"]')).toHaveCount(0);
    await journeyReady(page);
    await expect(page.getByTestId("journey")).toContainText("내 진도");
    await expect(page.getByTestId("journey")).not.toContainText("학습 여정");
  });

  test("'다음' 꼬리표는 지금 바로 다음 탭에만 하나, 정리 쪽에는 없다", async ({ page }) => {
    const caption = indicator(page).getByTestId("step-next-caption");
    await page.goto(learn("lectures", PRACTITIONER));
    await expect(caption).toHaveCount(1);
    await expect(indicator(page).locator('[data-step="practice"]').getByTestId("step-next-caption")).toHaveText("다음");
    await expect(indicator(page).locator('[data-step="practice"] a')).toHaveAttribute("aria-label", "실습하기, 다음 단계");
    await expect(indicator(page).locator('[data-step="terms"]')).not.toContainText("다음");
    await page.goto(learn("summary", PRACTITIONER));
    await expect(caption).toHaveCount(0);
    await page.goto(learn("terms", BEGINNER));
    await expect(indicator(page).locator('[data-step="lectures"]').getByTestId("step-next-caption")).toHaveCount(1);
  });

  test("입문 과정: 3단계 + 정리, 스킬 노드가 없다", async ({ page }) => {
    await page.goto(learn("practice", BEGINNER));
    expect(await nodeNames(page)).toEqual(["기본 용어 익히기", "강의 보기", "실습하기", "학습 정리"]);
    await expect(indicator(page).getByTestId("step-label")).toHaveText(["용어", "강의", "실습", "정리"]);
  });

  test("쿼리(과정·분야·목표·한국어·공부 방법)를 그대로 가져간다", async ({ page }) => {
    const q = "l=user&d=marketing,coding&g=use_tools,build_agents&ko=0&s=theory";
    await page.goto(learn("terms", q));
    for (const a of await indicator(page).getByRole("link").all()) {
      const u = new URL((await a.getAttribute("href"))!, "http://x");
      expect(u.pathname).toMatch(/^\/learn\/(terms|lectures|practice|skills|summary)$/);
      expect(Object.fromEntries(u.searchParams)).toEqual({ l: "user", d: "marketing,coding", g: "use_tools,build_agents", ko: "0", s: "theory" });
    }
  });

  test("스크롤해도 위에 붙어 있다 (탭 크기 44px 이상, 높이 64px 이하)", async ({ page }) => {
    await page.goto(learn("lectures", PRACTITIONER));
    const nav = page.getByTestId("step-indicator");
    expect((await nav.boundingBox())!.height).toBeLessThanOrEqual(64);
    for (const a of await indicator(page).getByRole("link").all()) expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.mouse.wheel(0, 2500);
    await expect.poll(async () => (await nav.boundingBox())!.y).toBeLessThanOrEqual(1);
  });

  test("머리줄: 과정 이름 + '결과로 돌아가기'는 같은 진단의 결과로", async ({ page }) => {
    await page.goto(learn("terms", PRACTITIONER));
    await expect(page.getByTestId("step-course")).toHaveText("응용 과정");
    const back = page.getByRole("link", { name: "결과로 돌아가기" });
    const href = (await back.getAttribute("href"))!;
    expect(href).toMatch(/^\/result\?/);
    expect(new URL(href, "http://x").searchParams.get("l")).toBe("practitioner");
    await back.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("응용 과정에서 시작해요.");
  });
});

test.describe("이전 · 다음 버튼 (오너 확정 문구)", () => {
  const FLOW = [
    {
      page: "terms",
      next: ["다음: 강의 보기 →", "용어를 익혔다면, 이제 강의로 배워 봐요.", "lectures"],
      prev: ["← 이전", "result"],
      sub: "자주 나오는 말을 미리 알아 두면 강의가 훨씬 쉽게 들려요.",
    },
    {
      page: "lectures",
      next: ["다음: 실습하기 →", "강의에서 본 내용을 직접 해 볼 차례예요.", "practice"],
      prev: ["← 이전", "terms"],
      sub: "AI 전문가의 강의를 수준에 맞는 순서로 골랐어요. 한 단계씩 차근차근 보세요.",
    },
    {
      page: "practice",
      next: ["다음: 스킬 알아보기 →", "기본기가 생겼다면, 요즘 주목받는 활용법도 알아봐요.", "skills"],
      prev: ["← 이전", "lectures"],
      sub: "따라 하기만 하면 돼요. 내가 쓰는 AI와 관심 분야에 맞춰 안내해 드려요.",
    },
    {
      page: "skills",
      next: ["학습 정리 보기 →", "지금까지 한 것을 한눈에 확인해 보세요.", "summary"],
      prev: ["← 이전", "practice"],
      sub: "요즘 많이 쓰는 AI 활용법을 내 수준에 맞게 골랐어요.",
    },
  ] as const;

  for (const f of FLOW) {
    test(`응용 과정 ${f.page}: 머리말 부제 · [${f.prev[0]}] [${f.next[0]}] · 안내`, async ({ page }) => {
      await page.goto(learn(f.page, PRACTITIONER));
      await expect(page.getByTestId("step-sub")).toHaveText(f.sub);
      const next = footer(page).getByRole("link", { name: f.next[0], exact: true });
      const nextHref = new URL((await next.getAttribute("href"))!, "http://x");
      expect(nextHref.pathname).toBe(`/learn/${f.next[2]}`);
      expect(nextHref.searchParams.get("l")).toBe("practitioner");
      await expect(page.getByTestId("step-helper")).toHaveText(f.next[1]);
      const prev = footer(page).getByRole("link", { name: f.prev[0], exact: true });
      const prevHref = (await prev.getAttribute("href"))!;
      expect(prevHref.startsWith(f.prev[1] === "result" ? "/result?" : `/learn/${f.prev[1]}?`)).toBe(true);
      // 따라다니지 않는 보통 줄: 스크롤해도 화면 아래에 붙은 요소가 없다
      const sticky = await page.evaluate(
        () => [...document.querySelectorAll('[data-testid="step-footer"], [data-testid="step-footer"] *')].filter((el) => ["sticky", "fixed"].includes(getComputedStyle(el).position)).length,
      );
      expect(sticky).toBe(0);
      await next.click();
      await expect(page).toHaveURL(new RegExp(`/learn/${f.next[2]}\\?`));
    });
  }

  test("입문 과정: 실습 다음은 '학습 정리 보기 →' (스킬을 거치지 않는다)", async ({ page }) => {
    await page.goto(learn("practice", BEGINNER));
    await expect(footer(page).getByRole("link", { name: "학습 정리 보기 →", exact: true })).toBeVisible();
    await expect(footer(page).getByRole("link", { name: /스킬/ })).toHaveCount(0);
    await expect(page.getByTestId("step-helper")).toHaveText("지금까지 한 것을 한눈에 확인해 보세요.");
    await footer(page).getByRole("link", { name: "학습 정리 보기 →" }).click();
    await expect(page).toHaveURL(/\/learn\/summary\?/);
    await expect(footer(page).getByRole("link", { name: "← 이전", exact: true })).toHaveAttribute("href", /\/learn\/practice\?/);
  });

  test("학습 정리의 [← 이전]은 마지막 단계(응용: 스킬)로", async ({ page }) => {
    await page.goto(learn("summary", PRACTITIONER));
    await expect(footer(page).getByRole("link", { name: "← 이전", exact: true })).toHaveAttribute("href", /\/learn\/skills\?/);
  });

  test("[→ 이전]과 다음으로 처음부터 끝까지 한 줄로 이어진다", async ({ page }) => {
    await page.goto(`/result?${PRACTITIONER}`);
    await page.getByTestId("start-primary").click();
    for (const step of ["terms", "lectures", "practice", "skills", "summary"]) {
      await expect(page).toHaveURL(new RegExp(`/learn/${step}\\?`));
      await stepReady(page);
      if (step !== "summary") await footer(page).getByTestId("step-next").click();
    }
    for (const step of ["skills", "practice", "lectures", "terms"]) {
      await footer(page).getByTestId("step-prev").click();
      await expect(page).toHaveURL(new RegExp(`/learn/${step}\\?`));
    }
    await footer(page).getByTestId("step-prev").click();
    await expect(page).toHaveURL(/\/result\?/);
  });
});

test.describe("입문 과정에는 스킬이 어디에도 없다", () => {
  test("/learn/skills 직접 접속은 실습으로 보낸다 (쿼리 유지)", async ({ page }) => {
    await page.goto(learn("skills", BEGINNER));
    await expect(page).toHaveURL(new RegExp(`/learn/practice\\?${BEGINNER.replace(/[?.*+^${}()|[\]\\]/g, "\\$&").replace(/&/g, "&")}`));
    await expect(page.getByTestId("skills-section")).toHaveCount(0);
  });

  test("결과·용어·강의·실습·정리 어디에도 스킬 화면·링크·단계가 없다", async ({ page }) => {
    for (const p of [`/result?${BEGINNER}`, learn("terms", BEGINNER), learn("lectures", BEGINNER), learn("practice", BEGINNER), learn("summary", BEGINNER)]) {
      await page.goto(p);
      await page.waitForLoadState("networkidle");
      await expect(page.getByTestId("skills-section"), p).toHaveCount(0);
      await expect(page.locator('a[href^="/skills"], a[href^="/learn/skills"]'), p).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "내 메뉴" }).getByRole("link", { name: "AI 스킬" }), p).toHaveCount(0);
      const text = (await page.locator("body").textContent()) ?? "";
      for (const phrase of ["다음 스킬", "AI 스킬", "주목받는", "다음 단계 스킬", "스킬 알아보기", "스킬까지"]) expect(text, `${p} ${phrase}`).not.toContain(phrase);
    }
  });

  test("예전 #skills 링크도 입문 과정에서는 실습으로", async ({ page }) => {
    await page.goto(`/result?${BEGINNER}`);
    await expect(page.locator('[data-testid="legacy-redirect"][data-ready]')).toHaveCount(1);
    await page.goto(`/result?${BEGINNER}#skills`);
    await expect(page).toHaveURL(/\/learn\/practice\?/);
  });
});

test.describe("예전 /result#… 링크는 새 단계 쪽으로 (쿼리·앵커 유지)", () => {
  /** 결과 화면이 하이드레이션된 뒤에만 해시가 처리되므로 표시를 기다린 다음 해시만 바꿔 다시 연다 */
  async function openLegacy(page: Page, query: string, hash: string) {
    await page.goto(`/result?${query}`);
    await expect(page.locator('[data-testid="legacy-redirect"][data-ready]')).toHaveCount(1);
    await page.goto(`/result?${query}${hash}`);
  }

  for (const [hash, step] of [
    ["#lectures", "lectures"],
    ["#roadmap", "lectures"],
    ["#practice", "practice"],
    ["#prep", "terms"],
    ["#skills", "skills"],
  ] as const) {
    test(`${hash} → /learn/${step}`, async ({ page }) => {
      await openLegacy(page, PRACTITIONER, hash);
      await expect(page).toHaveURL(new RegExp(`/learn/${step}\\?`));
      expect(new URL(page.url()).searchParams.get("l")).toBe("practitioner");
      expect(new URL(page.url()).searchParams.get("g")).toBe("use_tools,build_agents");
      expect(new URL(page.url()).hash).toBe("");
      await expect(indicator(page).locator('[aria-current="page"]')).toBeVisible();
    });
  }

  test("#lecture-<id> → 강의 쪽의 그 카드가 보인다", async ({ page }) => {
    await page.goto(learn("lectures", PRACTITIONER));
    const ids = await page.locator('[id^="lecture-"]').evaluateAll((els) => els.map((e) => e.id));
    const last = ids[ids.length - 1];
    await openLegacy(page, PRACTITIONER, `#${last}`);
    await expect(page).toHaveURL(new RegExp(`/learn/lectures\\?.*#${last}$`));
    await expect(page.locator(`[id="${last}"] article`)).toBeInViewport();
  });

  test("#step-2 → 강의 쪽 2단계", async ({ page }) => {
    await openLegacy(page, PRACTITIONER, "#step-2");
    await expect(page).toHaveURL(/\/learn\/lectures\?.*#step-2$/);
    await expect(page.getByRole("heading", { level: 2, name: /^2단계 · / })).toBeInViewport();
  });

  test("#pcard-<id> → 실습 쪽의 그 카드가 열린다", async ({ page }) => {
    const q = "l=beginner&d=marketing&g=use_tools&ko=1";
    await page.goto(learn("practice", q));
    const ids = await page.getByTestId("deck-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")!));
    const target = ids[2];
    await openLegacy(page, q, `#pcard-${target}`);
    await expect(page).toHaveURL(new RegExp(`/learn/practice\\?.*#pcard-${target}$`));
    await expect(page.getByTestId("deck-card").and(page.locator(":not([hidden])"))).toHaveAttribute("data-id", target);
    await expect(page.locator(`[id="pcard-${target}"]`)).toBeInViewport();
  });

  test("#mission-<id> → 실습 쪽", async ({ page }) => {
    await openLegacy(page, PRACTITIONER, "#mission-abc");
    await expect(page).toHaveURL(/\/learn\/practice\?.*#mission-abc$/);
  });

  test("#theory-<id> → 용어 쪽의 그 개념 카드", async ({ page }) => {
    const q = "l=user&d=marketing&g=use_tools&ko=1&s=theory";
    await page.goto(learn("terms", q));
    const ids = await page
      .getByTestId("deck-card")
      .evaluateAll((els) => els.filter((e) => e.querySelector("[data-testid=concept-card]")).map((e) => e.id));
    expect(ids[2]).toMatch(/^theory-/);
    await openLegacy(page, q, `#${ids[2]}`);
    await expect(page).toHaveURL(new RegExp(`/learn/terms\\?.*#${ids[2]}$`));
    await expect(page.locator(`[id="${ids[2]}"]`)).toBeInViewport();
  });

  test("모르는 해시나 해시 없음은 결과 화면 그대로 (콘솔 에러 없음)", async ({ page, consoleErrors }) => {
    await openLegacy(page, PRACTITIONER, "#foo");
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/result\?.*#foo$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("응용 과정에서 시작해요.");
    await page.goto(`/result?${PRACTITIONER}`);
    await page.waitForLoadState("networkidle");
    expect(consoleErrors).toEqual([]);
  });

  test("해시로 열어도 하이드레이션 경고가 없다 (결과는 그동안 그대로 보인다)", async ({ page, consoleErrors }) => {
    for (const h of ["#practice", "#prep", "#skills", "#roadmap", "#lecture-x", ""]) {
      await page.goto(`/result?${RESULT_QUERY}${h}`);
      await page.waitForLoadState("networkidle");
    }
    expect(consoleErrors).toEqual([]);
  });
});

test.describe("강의 쪽 (②)", () => {
  test("여정 · 단계별 강의 · 선별 기준. 큰 로드맵 머리와 과정 지도는 없다", async ({ page }) => {
    await page.goto(learn("lectures", PRACTITIONER));
    await expect(page).toHaveTitle("강의 보기 | AIGU");
    await expect(page.getByTestId("journey")).toBeVisible();
    await expect(page.getByTestId("course-map")).toHaveCount(0);
    expect(await page.getByTestId("roadmap-step").count()).toBeGreaterThanOrEqual(2);
    await expect(page.getByText("여기서 먼저 시작하세요")).toHaveCount(1);
    await expect(page.getByText("Selection", { exact: true })).toBeVisible();
  });

  test("강의 카드의 '실습하기'는 실습 쪽으로 가서 그 실습 카드를 열고, 카드의 관련 강의 링크는 강의 카드로 돌아온다", async ({ page }) => {
    await page.goto(learn("lectures", BEGINNER));
    await stepReady(page);
    const link = page.getByTestId("lecture-practice-link").first();
    await expect(link).toHaveCount(1);
    const href = (await link.getAttribute("href"))!;
    expect(href).toMatch(/^\/learn\/practice\?.*#pcard-/);
    const lectureId = (await link.evaluate((el) => el.closest('[id^="lecture-"]')!.id)).replace(/^lecture-/, "");
    await link.click();
    await expect(page).toHaveURL(/\/learn\/practice\?/);
    const cardId = href.split("#")[1];
    const card = page.locator(`[id="${cardId}"]`);
    await expect(card).toBeVisible();
    await expect(card).toBeInViewport();
    await expect(page.getByTestId("deck-card").and(page.locator(":not([hidden])"))).toHaveCount(1);
    await expect(card.getByTestId("practice-success")).toBeVisible();
    const back = card.locator(`a[data-testid="practice-lecture-link"][href$="#lecture-${lectureId}"]`);
    await back.click();
    await expect(page).toHaveURL(new RegExp(`/learn/lectures\\?.*#lecture-${lectureId}$`));
    await expect(page.locator(`[id="lecture-${lectureId}"] article`)).toBeInViewport();
  });

  test("스킬 쪽의 '내 로드맵에 있어요' 강의 링크는 강의 쪽의 카드로", async ({ page }) => {
    await page.goto(learn("skills", PRACTITIONER));
    const cards = page.getByTestId("skills-section").getByTestId("skill-card");
    let link = null;
    for (const card of await cards.all()) {
      const internal = card.locator('[data-testid="skill-lectures"] a[href^="/learn/lectures"]');
      if ((await internal.count()) > 0) {
        await card.getByTestId("skill-more").click();
        link = internal.first();
        break;
      }
    }
    test.skip(!link, "로드맵과 겹치는 스킬 강의가 없다");
    const href = (await link!.getAttribute("href"))!;
    await link!.click();
    await expect(page).toHaveURL(/\/learn\/lectures\?/);
    await expect(page.locator(`[id="${href.split("#")[1]}"] article`)).toBeInViewport();
  });

  test("단계 노드를 누르면 상세가 바뀌고, '이 단계 강의 보기'가 그 단계로 스크롤한다 (키보드 포함)", async ({ page }) => {
    await page.goto(learn("lectures", PRACTITIONER));
    await journeyReady(page);
    const nodes = page.getByTestId("journey-step");
    const n = await nodes.count();
    const last = nodes.nth(n - 1);
    await last.focus();
    await page.keyboard.press("Enter");
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await expect(nodes.first()).toHaveAttribute("aria-pressed", "false");
    const title = (await page.getByTestId("roadmap-step").nth(n - 1).locator("h2").innerText()).trim();
    await expect(page.getByTestId("journey-detail")).toContainText(title);
    await page.getByTestId("journey-goto").click();
    await expect(page).toHaveURL(new RegExp(`#step-${n}$`));
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeInViewport();
  });
});

test.describe("내 학습 여정 (지금 과정의 단계)", () => {
  for (const [level, { q, course }] of Object.entries(BY_LEVEL)) {
    test(`${level}: ${course} 단계 노드 = 로드맵 단계, 완료 조건(강의 1 + 실습 1) 안내`, async ({ page }) => {
      await page.goto(learn("lectures", q));
      const steps = page.getByTestId("journey-steps");
      await expect(steps).toHaveJSProperty("tagName", "OL");
      await expect(page.getByTestId("journey")).toContainText(`내 진도 · ${course}`);
      const stepTitles = await page.getByTestId("roadmap-step").locator("h2").allInnerTexts();
      expect(stepTitles.length).toBeGreaterThanOrEqual(2);
      await expect(steps.locator(":scope > li")).toHaveCount(stepTitles.length);
      const nodes = page.getByTestId("journey-step");
      for (let i = 0; i < stepTitles.length; i++) {
        await expect(nodes.nth(i)).toContainText(`${i + 1}단계`);
        await expect(nodes.nth(i)).toContainText(stepTitles[i].replace(/^\d단계 · /, ""));
      }
      await expect(steps.locator(':scope > li[aria-current="step"]')).toContainText("1단계");
      await expect(page.getByTestId("journey-detail-line")).toHaveText(/^강의 0\/\d+( · 실습 0\/\d+)?( · 용어 \d+)?$/);
      await expect(page.getByTestId("journey-rule")).toContainText("강의 1개");
      await expect(page.getByTestId("journey-total")).toHaveText(`단계 0/${stepTitles.length}`);
      await expect(page.getByTestId("journey-hint")).toBeVisible();
    });
  }

  test("'지금 여기'는 처음 안 끝난 단계에 하나만 있고, 1단계를 끝내면 2단계로 옮겨 간다", async ({ page }) => {
    await page.goto(learn("lectures", BEGINNER));
    await journeyReady(page);
    const steps = page.getByTestId("journey-steps");
    await expect(steps.getByText("지금 여기")).toHaveCount(1);
    await expect(steps.locator(':scope > li[aria-current="step"]')).toHaveCount(1);
    await expect(steps.locator(':scope > li').first().getByText("지금 여기")).toHaveCount(1);
    await page.getByTestId("roadmap-step").first().getByTestId("lecture-done").first().click();
    await footer(page).getByTestId("step-next").click();
    await stepReady(page);
    await page.getByTestId("deck-complete").click();
    await footer(page).getByTestId("step-prev").click();
    await journeyReady(page);
    await expect(steps.getByText("지금 여기")).toHaveCount(1);
    await expect(steps.locator(':scope > li').nth(1).getByText("지금 여기")).toHaveCount(1);
    await expect(steps.locator(':scope > li').first().getByText("지금 여기")).toHaveCount(0);
  });

  test("강의 '다 봤어요' + 실습 '완료'가 단계 조건을 바로 채운다 (쪽을 옮겨도·새로고침에도 유지, 되돌리기)", async ({ page, consoleErrors }) => {
    await page.goto(learn("lectures", BEGINNER));
    await journeyReady(page);
    const firstStep = page.getByTestId("roadmap-step").first();
    const met = page.getByTestId("journey-rule").locator("[data-met]");
    await expect(met).toHaveCount(0);
    await firstStep.getByTestId("lecture-done").first().click();
    await expect(page.getByTestId("toast")).toHaveText("다 본 강의로 기록했어요");
    await expect(met).toHaveCount(1);
    await expect(page.getByTestId("journey-hint")).toHaveCount(0);

    // 실습 쪽 첫 카드(1단계) 완료 → 1단계 완료, 2단계가 지금 할 단계
    await footer(page).getByTestId("step-next").click();
    await expect(page).toHaveURL(/\/learn\/practice\?/);
    await stepReady(page);
    await page.getByTestId("deck-complete").click();
    await expect(page.getByTestId("toast")).toHaveText("실습 완료! 내 학습함에 기록했어요");
    await footer(page).getByTestId("step-prev").click();
    await journeyReady(page);
    const steps = page.getByTestId("journey-steps");
    await expect(steps.locator(':scope > li[data-node="step"]').first()).toHaveAttribute("data-complete", "");
    await expect(steps.locator(':scope > li[aria-current="step"]')).toContainText("2단계");
    await expect(page.getByTestId("journey-total")).toHaveText(/^단계 1\//);

    await page.reload();
    await journeyReady(page);
    await expect(page.getByTestId("journey-total")).toHaveText(/^단계 1\//);
    await page.getByTestId("roadmap-step").first().getByTestId("lecture-done").first().click();
    await expect(page.getByTestId("journey-total")).toHaveText(/^단계 0\//);
    expect(consoleErrors).toEqual([]);
  });
});

test.describe("학습 정리 (/learn/summary)", () => {
  test("아무것도 안 했으면 부드러운 안내, 단계별 진행 0, 과정 지도·다음 과정·다시 진단", async ({ page }) => {
    await page.goto(learn("summary", PRACTITIONER));
    await expect(page).toHaveTitle("학습 정리 | AIGU");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("여기까지 오셨어요.");
    await expect(page.getByTestId("summary-sub")).toHaveText("아직 시작 전이에요. 기본 용어부터 천천히 시작해 보세요.");
    const rows = page.getByTestId("summary-step");
    await expect(rows).toHaveCount(4);
    await expect(page.getByTestId("summary-step-detail")).toHaveText([/^용어 0\/\d+개 저장(, 개념 0\/\d+개 읽음)?$/, /^강의 0\/\d+개 다 봤어요$/, /^실습 0\/\d+개 완료$/, /^요즘 주목받는 활용법 \d+가지를 골랐어요$/]);
    for (const [i, step] of ["terms", "lectures", "practice", "skills"].entries()) await expect(rows.nth(i)).toHaveAttribute("href", new RegExp(`/learn/${step}\\?`));
    await expect(page.getByTestId("summary-stage-count")).toHaveText(/^응용 과정 단계 0\/\d+ 완료$/);
    await expect(page.getByTestId("summary-done")).toHaveCount(0);
    await expect(page.getByTestId("course-map")).toBeVisible();
    await expect(page.getByTestId("summary-next-course")).toHaveText("다음 과정 시작하기 · 심화 과정");
    await expect(page.getByTestId("summary-restart")).toBeVisible();
  });

  test("입문 과정: 단계 3개, 다음 과정은 활용 과정", async ({ page }) => {
    await page.goto(learn("summary", BEGINNER));
    await expect(page.getByTestId("summary-step")).toHaveCount(3);
    await expect(page.getByTestId("summary-next-course")).toHaveText("다음 과정 시작하기 · 활용 과정");
  });

  test("저장·완료·읽음이 다른 쪽에서 해도 정리에 숫자로 나타난다", async ({ page }) => {
    const q = "l=beginner&d=marketing&g=use_tools&ko=1&s=theory";
    await page.goto(learn("lectures", q));
    await journeyReady(page);
    await page.getByTestId("lecture-done").first().click(); // 강의 1개
    // 용어 쪽: 용어 저장 1개 + 개념 읽음 1개
    await footer(page).getByTestId("step-prev").click();
    await expect(page).toHaveURL(/\/learn\/terms\?/);
    await stepReady(page);
    const deck = page.getByTestId("card-deck");
    await deck.getByTestId("deck-complete").click(); // 개념 위주: 첫 카드는 개념 → 읽었어요
    await expect(page.getByTestId("toast")).toHaveText("읽은 개념으로 기록했어요");
    // 용어 카드를 찾아 저장
    for (let i = 0; i < 10; i++) {
      const card = deck.locator('[data-testid="deck-card"]:not([hidden])');
      if (await card.getByTestId("term-card").count()) {
        await card.getByRole("button", { name: /^용어 저장/ }).click();
        break;
      }
      await deck.getByTestId("deck-next").click();
    }
    // 실습 쪽: 1개 완료
    await indicator(page).getByRole("link", { name: "실습하기" }).click();
    await expect(page).toHaveURL(/\/learn\/practice\?/);
    await stepReady(page);
    await page.getByTestId("deck-complete").click();
    await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem("aig:saved:v1") ?? "{}"))).practiceDone?.length).toBe(1);
    await indicator(page).getByRole("link", { name: "학습 정리" }).click();
    await expect(page).toHaveURL(/\/learn\/summary\?/);
    await expect(page.locator('[data-testid="summary-steps"][data-ready]')).toHaveCount(1);
    await expect(page.getByTestId("summary-sub")).toHaveText("강의 1개, 실습 1개, 용어 1개를 익혔어요. 준비가 되면 다음 과정으로 넘어가 보세요.");
    const detail = page.getByTestId("summary-step-detail");
    await expect(detail.nth(0)).toHaveText(/^용어 1\/\d+개 저장, 개념 1\/\d+개 읽음$/);
    await expect(detail.nth(1)).toHaveText(/^강의 1\/\d+개 다 봤어요$/);
    await expect(detail.nth(2)).toHaveText(/^실습 1\/\d+개 완료$/);
    await expect(page.getByTestId("summary-stage-count")).toHaveText(/^입문 과정 단계 \d\/\d 완료$/);
    // 새로고침에도 유지
    await page.reload();
    await expect(page.getByTestId("summary-sub")).toContainText("강의 1개, 실습 1개, 용어 1개");
  });

  test("과정을 모두 마치면 수료 상자와 수료 카드 링크가 나오고 수료가 기록된다 (마지막 쪽이 정리가 아니어도)", async ({ page }) => {
    const q = "l=beginner&d=automation&g=understand&ko=1";
    // 이 과정의 모든 단계 조건을 채우도록 내 학습함에 직접 쓴다
    await page.goto(learn("lectures", q));
    await journeyReady(page);
    const data = await page.evaluate(() => {
      const steps = [...document.querySelectorAll('[data-testid="roadmap-step"]')].map((s) => [...s.querySelectorAll('[id^="lecture-"]')].map((e) => e.id.replace(/^lecture-/, "")));
      const cards = [...document.querySelectorAll('[data-testid="lecture-practice-link"]')].map((a) => a.getAttribute("href")!.split("#pcard-")[1]);
      return { steps, cards };
    });
    // 단계마다 강의 1개씩 '다 봤어요'
    const doneButtons = page.getByTestId("roadmap-step");
    const n = await doneButtons.count();
    for (let i = 0; i < n; i++) await doneButtons.nth(i).getByTestId("lecture-done").first().click();
    expect(data.steps.length).toBe(n);
    // 실습 쪽에서 모든 카드 완료
    await footer(page).getByTestId("step-next").click();
    await stepReady(page);
    const deck = page.getByTestId("card-deck");
    const total = Number(await deck.getAttribute("data-total"));
    for (let i = 0; i < total; i++) await deck.getByTestId("deck-complete").click();
    await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem("aig:saved:v1") ?? "{}"))).completedCourses?.length).toBe(1);
    await footer(page).getByTestId("step-next").click();
    await expect(page).toHaveURL(/\/learn\/summary\?/);
    await expect(page.getByTestId("summary-done")).toContainText("입문 과정을 마쳤어요");
    await expect(page.getByTestId("summary-badge")).toHaveAttribute("href", "/complete?c=beginner");
    await expect(page.getByTestId("summary-progress")).toHaveCount(0);
    await expect(page.getByTestId("summary-next-course")).toHaveText("다음 과정 시작하기 · 활용 과정");
    await page.getByTestId("summary-badge").click();
    await expect(page.getByTestId("completion-card")).toBeVisible();
  });

  test("다음 과정 시작하기: 다음 과정 결과로 가고 지금 과정이 바뀐다", async ({ page }) => {
    await page.goto(learn("summary", BEGINNER));
    await page.getByTestId("summary-next-course").click();
    await expect(page).toHaveURL(/\/result\?.*l=user/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("활용 과정에서 시작해요.");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("aig:saved:v1") ?? "{}"));
    expect(saved.course.current).toBe("user");
  });

  test("다시 진단", async ({ page }) => {
    await page.goto(learn("summary", BEGINNER));
    await stepReady(page);
    await page.getByTestId("summary-restart").click();
    await expect(page).toHaveURL(/\/diagnosis$/);
  });
});

test.describe("과정 미리 보기 (지금 과정이 아닌 과정을 열 때)", () => {
  test("/learn/*에서도 안내가 나오고, '이 과정으로 바꾸기'가 지금 과정을 바꾼다", async ({ page }) => {
    // 지금 과정 = 활용 과정
    await page.goto(`/result?${BY_LEVEL.user.q}`);
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
    await page.waitForFunction(() => localStorage.getItem("aig:saved:v1")?.includes('"current":"user"'));
    // 과정 지도로 응용 과정을 열고 학습 시작
    await page.goto(learn("terms", PRACTITIONER));
    const note = page.getByTestId("course-preview");
    await expect(note).toContainText("지금 과정은 활용 과정이에요");
    await expect(page.getByTestId("course-preview-back")).toHaveAttribute("href", /\/result\?.*l=user/);
    await page.getByTestId("course-preview-switch").click();
    await expect(page.getByTestId("toast")).toHaveText("지금 과정을 응용 과정으로 바꿨어요");
    await expect(note).toHaveCount(0);
    // 다른 단계 쪽에서도 같다
    await page.goto(learn("practice", BY_LEVEL.user.q));
    await expect(page.getByTestId("course-preview")).toContainText("지금 과정은 응용 과정이에요");
  });
});

test.describe("메타데이터", () => {
  test("쪽마다 제목이 있고 모두 noindex", async ({ page }) => {
    for (const [step, title] of [
      ["terms", "기본 용어 익히기 | AIGU"],
      ["lectures", "강의 보기 | AIGU"],
      ["practice", "실습하기 | AIGU"],
      ["skills", "스킬 알아보기 | AIGU"],
      ["summary", "학습 정리 | AIGU"],
    ] as const) {
      await page.goto(learn(step, PRACTITIONER));
      await expect(page).toHaveTitle(title);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
  });

  test("잘못된 주소는 빈 상태 (결과와 같은 안내)", async ({ page, consoleErrors }) => {
    for (const step of ["terms", "lectures", "practice", "skills", "summary"]) {
      await page.goto(`/learn/${step}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("아직 진단 결과가 없어요");
      await page.goto(`/learn/${step}?l=wizard`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("아직 진단 결과가 없어요");
    }
    expect(consoleErrors).toEqual([]);
  });

  test("용어집에서 /learn 실습으로 돌아가기 경로가 안전 목록에 있다 (실습 카드의 용어 링크)", async ({ page }) => {
    const q = "l=beginner&d=marketing&g=use_tools&ko=1";
    await page.goto(learn("practice", q));
    await stepReady(page);
    const link = page.getByTestId("practice-term-link").first();
    test.skip((await link.count()) === 0, "첫 카드에 용어 링크가 없다");
    const id = await page.getByTestId("deck-card").and(page.locator(":not([hidden])")).getAttribute("data-id");
    await link.click();
    const back = page.getByTestId("glossary-back");
    await expect(back).toHaveText("← 실습으로 돌아가기");
    await expect(back).toHaveAttribute("href", `/learn/practice?${q}#pcard-${id}`);
    await back.click();
    await expect(page).toHaveURL(/\/learn\/practice\?/);
    await expect(page.getByTestId("deck-card").and(page.locator(":not([hidden])"))).toHaveAttribute("data-id", id!);
  });
});

test.describe("좁은 화면 (320px)", () => {
  test.use({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });
  test("단계 표시줄은 한 줄, 모든 쪽에 가로 넘침이 없다", async ({ page }) => {
    for (const [name, q] of [["입문", BEGINNER], ["응용", PRACTITIONER], ["심화", BY_LEVEL.developer.q]] as const) {
      for (const p of [`/result?${q}`, learn("terms", q), learn("lectures", q), learn("practice", q), learn("skills", q), learn("summary", q)]) {
        if (name === "입문" && p.startsWith("/learn/skills")) continue;
        await page.goto(p);
        await page.waitForLoadState("networkidle");
        await expectNoOverflow(page);
        expect((await page.getByTestId("site-header").boundingBox())!.height, p).toBeLessThanOrEqual(64);
        if (p.startsWith("/learn/")) {
          const nav = (await page.getByTestId("step-indicator").boundingBox())!;
          expect(nav.height, p).toBeLessThanOrEqual(64);
          const items = await indicator(page).getByRole("listitem").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
          expect(new Set(items).size, `${p}: 표시줄이 한 줄`).toBe(1);
          const nodes = await indicator(page).getByRole("link").all();
          for (const a of nodes) expect((await a.boundingBox())!.width, p).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });
  test("이전 · 다음 줄이 넘치지 않는다 (가장 긴 문구)", async ({ page }) => {
    await page.goto(learn("practice", PRACTITIONER));
    const box = (await footer(page).getByTestId("step-next").boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    const prev = (await footer(page).getByTestId("step-prev").boundingBox())!;
    expect(prev.y).toBeCloseTo(box.y, 0);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe · ${scheme} · 단계 쪽`, () => {
    test.use({ colorScheme: scheme });
    test("결과 요약 · 용어 · 강의 · 실습 · 스킬 · 정리 (응용 과정)", async ({ page }) => {
      await page.goto(`/result?${PRACTITIONER}`);
      await openSummary(page);
      await page.waitForTimeout(500);
      await axeCheck(page, `결과 요약/${scheme}`);
      for (const [name, step] of [["용어", "terms"], ["강의", "lectures"], ["실습", "practice"], ["스킬", "skills"], ["정리", "summary"]] as const) {
        await page.goto(learn(step, PRACTITIONER));
        await stepReady(page);
        if (step === "lectures") {
          await journeyReady(page);
          await page.getByTestId("lecture-done").first().click();
        }
        await page.waitForTimeout(600);
        await axeCheck(page, `${name}/${scheme}`);
      }
    });
    test("입문 과정 (결과 · 용어 · 강의 · 실습 · 정리)", async ({ page }) => {
      for (const p of [`/result?${BEGINNER}`, learn("terms", BEGINNER), learn("lectures", BEGINNER), learn("practice", BEGINNER), learn("summary", BEGINNER)]) {
        await page.goto(p);
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(500);
        await axeCheck(page, `입문 ${p.split("?")[0]}/${scheme}`);
      }
    });
    test("전체 목록 보기 (용어 · 실습)", async ({ page }) => {
      await page.goto(learn("terms", PRACTITIONER));
      await page.getByTestId("deck-view-toggle").click();
      await page.waitForTimeout(500);
      await axeCheck(page, `용어 목록/${scheme}`);
      await page.goto(learn("practice", PRACTITIONER));
      await page.getByTestId("deck-view-toggle").click();
      await page.waitForTimeout(500);
      await axeCheck(page, `실습 목록/${scheme}`);
    });
  });
}


test.describe("진단 결과 화면 바닥 링크 줄 제거 (2026-11-29)", () => {
  test("결과 요약에는 '강의로 배우기' 같은 바닥 링크 줄이 없다", async ({ page }) => {
    await page.goto("/result?l=user&d=marketing&g=use_tools&ko=1&s=all");
    await expect(page.getByTestId("start-area")).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: "강의로 배우기", exact: true })).toHaveCount(0);
    await expect(page.locator("main").getByRole("link", { name: "실습으로 배우기", exact: true })).toHaveCount(0);
  });
});
