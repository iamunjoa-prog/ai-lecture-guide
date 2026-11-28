import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, RESULT_QUERY, SAVED_KEY, test } from "./fixtures";
import { axeCheck, CARDS, cardsOf, expectNoOverflow } from "./helpers-saved";

/** 진단 없이 바로 가는 실습 모음(/practice)과 공통 머리글 메뉴 */
const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", f), "utf8")) as T;
type Video = { id: string; title: string; url: string };
const VIDEOS = new Map(read<Video[]>("videos.json").map((v) => [v.id, v]));

const BEGINNER = "l=beginner&d=automation&g=understand&ko=1";
const PRACTITIONER = "l=practitioner&d=automation&g=use_tools,build_agents&ko=1";

const menu = (page: Page) => page.getByRole("navigation", { name: "내 메뉴" });
const countText = (page: Page) => page.getByTestId("practice-count");
const radio = (page: Page, group: string, name: string) => page.getByRole("radiogroup", { name: group }).getByRole("radio", { name, exact: true });

test.describe("머리글 메뉴: 실습 · 용어집 · AI 스킬 · 내 학습함", () => {
  test("모든 화면에서 같은 순서, 지금 페이지 표시 (입문자 결과는 AI 스킬 없음)", async ({ page }) => {
    const cases: [string, string[], string | null][] = [
      ["/", ["실습", "용어집", "AI 스킬", "내 학습함"], null],
      ["/practice", ["실습", "용어집", "AI 스킬", "내 학습함"], "실습"],
      ["/glossary", ["실습", "용어집", "AI 스킬", "내 학습함"], "용어집"],
      ["/skills", ["실습", "용어집", "AI 스킬", "내 학습함"], "AI 스킬"],
      ["/saved", ["실습", "용어집", "AI 스킬", "내 학습함"], "내 학습함"],
      [`/result?${PRACTITIONER}`, ["실습", "용어집", "AI 스킬", "내 학습함"], null],
      [`/result?${BEGINNER}`, ["실습", "용어집", "내 학습함"], null],
    ];
    for (const [p, labels, current] of cases) {
      await page.goto(p);
      const links = menu(page).getByRole("link");
      expect((await links.allInnerTexts()).map((t) => t.trim()), p).toEqual(labels);
      await expect(menu(page).getByRole("link", { name: "실습", exact: true }), p).toHaveAttribute("href", "/practice");
      const cur = menu(page).locator('[aria-current="page"]');
      if (current) await expect(cur, p).toHaveText(current);
      else await expect(cur, p).toHaveCount(0);
    }
  });

  test.describe("320px", () => {
    test.use({ viewport: { width: 320, height: 640 } });
    test("메뉴 4개(입문자 결과 3개)가 배지와 함께 한 줄에 들어간다", async ({ page }) => {
      await page.goto("/");
      await page.evaluate(
        ([k, v]) => localStorage.setItem(k, v),
        [SAVED_KEY, JSON.stringify({ version: 1, lectures: [], missions: [], skills: [], terms: [{ id: "llm", savedAt: "2026-11-01T00:00:00.000Z" }], theory: [] })],
      );
      for (const p of ["/", "/practice", "/glossary", "/skills", "/saved", `/result?${PRACTITIONER}`, `/result?${BEGINNER}`]) {
        await page.goto(p);
        await expect(page.getByTestId("saved-count"), p).toHaveText("1");
        const header = page.getByTestId("site-header");
        expect((await header.boundingBox())!.height, p).toBeLessThanOrEqual(64);
        const boxes = await menu(page).getByRole("link").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
        expect(new Set(boxes.map(Math.round)).size, `${p}: 한 줄`).toBe(1);
        const badge = (await page.getByTestId("saved-count").boundingBox())!;
        expect(badge.x + badge.width, p).toBeLessThanOrEqual(320);
        await expectNoOverflow(page);
      }
    });
  });
});

test.describe("/practice 실습 모음 (실습 2.0 카드)", () => {
  test("과정별 묶음 · 전체 개수는 데이터와 같다 · 요금제 기준 안내 · 콘솔 에러 없음", async ({ page, consoleErrors }) => {
    await page.goto("/practice");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("실습 모음");
    await expect(countText(page)).toHaveText(`실습 ${CARDS.length}개`);
    await expect(page.getByTestId("plan-basis-banner")).toContainText("유료 요금제 기준");
    const groups = await page.getByTestId("practice-course-group").evaluateAll((els) => els.map((e) => e.getAttribute("data-course")));
    expect(groups).toEqual(["beginner", "user", "practitioner", "developer"].filter((c) => cardsOf(c).length > 0));
    // 과정 안은 카드 순서
    const ids = await page.locator('[data-course="beginner"] [data-testid="practice-card-item"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
    expect(ids).toEqual(cardsOf("beginner").map((c) => c.id));
    expect(consoleErrors).toEqual([]);
  });

  test("과정 · 생활 분야 · 앱 필터: 함께 쓰이고 주소에 남고 뒤로 가기로 돌아간다, 예전 ?l= 링크도 과정으로", async ({ page }) => {
    await page.goto("/practice?l=developer");
    await expect(radio(page, "과정", "심화 과정")).toHaveAttribute("aria-checked", "true");
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("developer").length}개`);
    await expect(page.getByTestId("plan-basis-banner")).toContainText("API 사용료");
    await radio(page, "과정", "입문 과정").click();
    await expect(page).toHaveURL(/\/practice\?c=beginner$/);
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("beginner").length}개`);
    await radio(page, "앱", "Codex").click();
    await expect(page).toHaveURL(/c=beginner&app=codex/);
    await expect(page.getByTestId("practice-empty")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/practice\?c=beginner$/);
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("beginner").length}개`);
    await page.getByTestId("filter-reset").click();
    await expect(countText(page)).toHaveText(`실습 ${CARDS.length}개`);
    const withKids = CARDS.filter((c) => c.examples.kids?.send).length;
    await radio(page, "생활 분야", "자녀교육").click();
    await expect(countText(page)).toHaveText(`실습 ${withKids}개`);
  });

  test("해시 딥링크: 필터에 걸러진 카드도 보이고 펼쳐지며 화면에 들어온다", async ({ page }) => {
    const target = cardsOf("developer")[0];
    await page.goto(`/practice?c=beginner#pcard-${target.id}`);
    const item = page.locator(`[id="pcard-${target.id}"]`);
    await expect(item).toHaveAttribute("data-open", "");
    await expect(item).toBeInViewport();
  });

  test("관련 강의는 유튜브 새 탭, 완료는 내 학습함 실습 탭에", async ({ page }) => {
    const card = CARDS.find((c) => c.relatedLectureIds.some((id) => VIDEOS.has(id)))!;
    await page.goto(`/practice#pcard-${card.id}`);
    const item = page.locator(`[id="pcard-${card.id}"]`);
    await expect(item).toHaveAttribute("data-open", "");
    const link = item.getByTestId("practice-lecture-link").first();
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("href", VIDEOS.get(card.relatedLectureIds.find((id) => VIDEOS.has(id))!)!.url);
    await item.getByTestId("practice-done").click();
    await expect(item.getByTestId("practice-done")).toHaveAttribute("aria-pressed", "true");
    await menu(page).getByRole("link", { name: /^내 학습함/ }).click();
    await expect(page).toHaveURL(/\/saved$/);
    await page.getByRole("tab", { name: /^실습/ }).click();
    await expect(page.getByRole("tabpanel")).toContainText(card.title);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), SAVED_KEY);
    expect(saved.practiceDone.map((r: { id: string }) => r.id)).toEqual([card.id]);
  });

  test("내 학습함 실습 탭이 비어 있으면 실습 모음으로 안내", async ({ page }) => {
    await page.goto("/saved");
    await page.getByRole("tab", { name: /^실습/ }).click();
    await expect(page.getByRole("tabpanel").getByRole("link", { name: "실습 모음에서 골라 보기" })).toHaveAttribute("href", "/practice");
  });

  test("sitemap: /practice 포함, /theory 없음 · /theory는 넘겨주기", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/practice</loc>");
    expect(sitemap).not.toContain("/theory");
    const res = await request.get("/theory?l=user", { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(res.headers()["location"]).toMatch(/^\/glossary\?(?=.*tab=theory)(?=.*l=user)/);
  });
});

test.describe("결과 화면 실습 탭", () => {
  test("지금 과정의 카드만, '실습 전체 모음 보기'는 그 과정으로 거른 /practice", async ({ page }) => {
    await page.goto(`/result?${RESULT_QUERY}#practice`);
    const panel = page.getByTestId("result-panel-practice");
    await expect(panel.getByTestId("card-deck")).toBeVisible();
    const ids = await panel.getByTestId("deck-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
    expect(ids).toEqual(cardsOf("developer").map((c) => c.id));
    await expect(panel.getByTestId("plan-basis-banner")).toContainText("API 사용료");
    const link = panel.getByTestId("practice-all-link");
    await expect(link).toHaveAttribute("href", "/practice?c=developer");
    await link.click();
    await expect(page).toHaveURL(/\/practice\?c=developer$/);
    await expect(radio(page, "과정", "심화 과정")).toHaveAttribute("aria-checked", "true");
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("developer").length}개`);
  });
});

test.describe("320px · /practice", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("필터와 펼친 카드가 넘치지 않는다", async ({ page }) => {
    await page.goto("/practice?c=developer");
    await expectNoOverflow(page);
    await page.getByTestId("practice-more").first().click();
    await expectNoOverflow(page);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe · ${scheme} · 실습 모음·용어집 탭`, () => {
    test.use({ colorScheme: scheme });
    test("/practice 필터 선택·카드 펼침·빈 결과", async ({ page }) => {
      await page.goto("/practice");
      await radio(page, "과정", "실무 과정").click();
      await page.getByTestId("practice-more").first().click();
      await page.waitForTimeout(800);
      await axeCheck(page, `/practice/${scheme}`);
      await page.goto("/practice?c=beginner&app=codex");
      await page.waitForTimeout(500);
      await axeCheck(page, `/practice 빈 결과/${scheme}`);
    });
    test("/glossary 용어 탭 · 3분 이론 탭(개념 펼침)", async ({ page }) => {
      await page.goto("/glossary#llm");
      await page.waitForTimeout(800);
      await axeCheck(page, `/glossary 용어/${scheme}`);
      await page.getByRole("tab", { name: "3분 이론" }).click();
      await page.getByRole("tabpanel", { name: "3분 이론" }).getByTestId("theory-concept").first().locator("summary").click();
      await page.waitForTimeout(500);
      await axeCheck(page, `/glossary 3분 이론/${scheme}`);
    });
  });
}
