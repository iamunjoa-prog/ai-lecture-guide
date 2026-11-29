import AxeBuilder from "@axe-core/playwright";
import { answerLevelQuestionsLow, expect, learn, LEVEL_ANSWERS_HIGH, preferListView, RESULT_QUERY, test } from "./fixtures";

/**
 * 접근성 점검 (axe-core, WCAG 2.1 A/AA).
 * serious/critical 위반이 있으면 실패한다. 나머지(minor/moderate)는 로그로만 남긴다.
 */
const PAGES = [
  { name: "랜딩", path: "/" },
  { name: "진단", path: "/diagnosis" },
  { name: "결과", path: `/result?${RESULT_QUERY}` },
  { name: "결과(빈 상태)", path: "/result" },
  { name: "학습 ① 용어", path: learn("terms", RESULT_QUERY) },
  { name: "학습 ② 강의", path: learn("lectures", RESULT_QUERY) },
  { name: "학습 ③ 실습", path: learn("practice", RESULT_QUERY) },
  { name: "학습 ④ 스킬", path: learn("skills", RESULT_QUERY) },
  { name: "학습 정리", path: learn("summary", RESULT_QUERY) },
  { name: "용어집", path: "/glossary" },
  { name: "용어집 3분 이론 탭", path: "/glossary?tab=theory" },
  { name: "실습 모음", path: "/practice" },
  { name: "강의 모음", path: "/lectures" },
  { name: "개인정보 처리방침", path: "/privacy" },
] as const;

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe · ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const p of PAGES) {
      test(`${p.name} (${p.path})`, async ({ page }) => {
        await page.goto(p.path);
        await page.waitForLoadState("networkidle");
        // 등장 애니메이션(fade-up)이 끝난 뒤 검사해야 색 대비가 정확하다
        await page.waitForTimeout(800);
        await check(page, `${p.name}/${scheme}`);
      });
    }

    test("진단: 분야 질문(다중 선택, 일부 비활성)", async ({ page }) => {
      await answerLevelQuestionsLow(page, LEVEL_ANSWERS_HIGH);
      for (const name of [/^코딩/, /^업무 자동화/, /^데이터 분석/]) await page.getByRole("checkbox", { name }).click();
      await page.waitForTimeout(800);
      await check(page, `분야 질문/${scheme}`);
    });

    test("진단: '잘 모르겠어요' 선택 상태", async ({ page }) => {
      await answerLevelQuestionsLow(page);
      await page.getByRole("checkbox", { name: /^잘 모르겠어요/ }).click();
      await page.waitForTimeout(800);
      await check(page, `분야 미정/${scheme}`);
    });

    test("404 페이지", async ({ page }) => {
      await page.goto("/does-not-exist");
      await page.waitForTimeout(800);
      await check(page, `404/${scheme}`);
    });

    test("학습: 용어 행·강의 카드 펼침 (전체 목록 보기)", async ({ page }) => {
      await preferListView(page, ["prep"]);
      await page.goto(learn("terms", RESULT_QUERY));
      await page.getByTestId("starter-terms").locator("summary").first().click();
      await page.waitForTimeout(800);
      await check(page, `용어 펼침/${scheme}`);
      await page.goto(learn("lectures", RESULT_QUERY));
      const card = page.locator("article").first();
      await card.getByRole("button", { name: "자세히 보기" }).click();
      await card.getByTestId("card-terms").locator("button[aria-pressed]").first().click();
      await page.waitForTimeout(800);
      await check(page, `결과 펼침/${scheme}`);
    });

    test("용어집: 용어 펼침", async ({ page }) => {
      await page.goto("/glossary#llm");
      await page.waitForTimeout(800);
      await check(page, `용어집 펼침/${scheme}`);
    });

    test("3분 이론: 용어 쪽 개념 펼침(전체 목록 보기) · 이론 페이지 딥링크", async ({ page }) => {
      await preferListView(page, ["prep"]);
      await page.goto(learn("terms", RESULT_QUERY));
      const items = page.getByTestId("theory-list").getByTestId("theory-concept");
      await items.nth(1).locator("summary").click();
      await items.nth(2).locator("summary").click();
      await page.waitForTimeout(800);
      await check(page, `3분 이론 펼침/${scheme}`);
      // 예전 주소 /theory#<개념>은 용어집 3분 이론 탭으로 넘어가 그 개념을 펼친다
      await page.goto("/theory#context-engineering");
      await expect(page.locator("details#theory-context-engineering")).toHaveAttribute("open", "");
      await page.waitForTimeout(800);
      await check(page, `이론 페이지 펼침/${scheme}`);
    });

    test("강사 선정 기준 시트", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: /강사 선정 기준 보기/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.waitForTimeout(800);
      await check(page, `기준 시트/${scheme}`, "dialog");
    });
  });
}

async function check(page: import("@playwright/test").Page, label: string, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  for (const v of violations) {
    const targets = v.nodes.slice(0, 5).map((n) => n.target.join(" "));
    console.log(`[axe ${label}] ${v.impact} ${v.id}: ${v.help}\n    ${targets.join("\n    ")}`);
  }
  const severe = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) }));
  expect(severe, `${label}: serious/critical 접근성 위반`).toEqual([]);
}
