import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, SAVED_KEY, test } from "./fixtures";
import { axeCheck, expectNoOverflow } from "./helpers-saved";

/** 랜딩 새 문구 · 세 갈래 카드 · /lectures 강의 모음 */
type Video = { id: string; title: string; levels: string[]; domains: string[]; language: string; hasKoreanSubtitle: boolean; instructorId: string };
const VIDEOS = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "videos.json"), "utf8")) as Video[];
const LEVELS = ["beginner", "user", "practitioner", "developer"];
const lowest = (v: Video) => LEVELS.find((l) => v.levels.includes(l));
const ko = (v: Video) => v.language === "ko" || v.hasKoreanSubtitle;

const radio = (page: Page, group: string, name: string) => page.getByRole("radiogroup", { name: group }).getByRole("radio", { name, exact: true });
const count = (page: Page) => page.getByTestId("lectures-count");

test.describe("랜딩 새 문구", () => {
  test("히어로 · 세 갈래 카드 · 누구에게 배우는지 · 마무리 CTA", async ({ page, consoleErrors }) => {
    await page.goto("/");
    await expect(page.getByText("AI LEARNING GUIDE", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI, 나에게 맞는 방식으로 배우세요.");
    await expect(page.getByText("AI 전문가의 엄선된 강의부터 직접 따라 하는 실습, 쉽게 풀어 쓴 AI 용어까지.")).toBeVisible();
    await expect(page.getByText("나의 수준과 목표에 맞춰 원하는 방식으로 시작하세요.")).toBeVisible();
    const hero = page.getByRole("link", { name: "나에게 맞는 학습 찾기", exact: true });
    await expect(hero).toHaveAttribute("href", "/diagnosis");
    await expect(page.getByTestId("hero-note")).toHaveText("7개 질문 / 약 1분 / 회원가입 없이 시작");
    // 첫 화면(390×844)에 CTA와 안내 줄이 들어온다
    const box = await page.getByTestId("hero-note").boundingBox();
    expect(box && box.y + box.height).toBeLessThan(844);

    await expect(page.getByRole("heading", { level: 2, name: "원하는 학습부터 바로 시작해 보세요." })).toBeVisible();
    const cards = page.getByTestId("landing-path");
    await expect(cards).toHaveCount(3);
    const expected = [
      ["강의로 배우기", "AI 전문가의 엄선된 유튜브 강의", "/lectures"],
      ["실습으로 배우기", "직접 따라 하며 익히는 AI 활용법", "/practice"],
      ["용어로 이해하기", "어려운 AI 용어와 개념을 쉽게", "/glossary"],
    ];
    for (const [i, [title, desc, href]] of expected.entries()) {
      await expect(cards.nth(i)).toHaveAttribute("href", href);
      await expect(cards.nth(i)).toContainText(title);
      await expect(cards.nth(i)).toContainText(desc);
      const b = await cards.nth(i).boundingBox();
      expect(b!.height).toBeGreaterThanOrEqual(44);
    }

    await expect(page.getByRole("heading", { level: 2, name: "누구에게 배우는지도 중요하니까." })).toBeVisible();
    await expect(
      page.getByText("AI 창업자, 연구자, 교수, AI 기업 공식 채널의 강의 중 출처와 전문성을 확인한 콘텐츠만 엄선했습니다."),
    ).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "How it works" })).toHaveCount(0);

    await expect(page.getByRole("heading", { level: 2, name: "AI를 배우는 나만의 방법." })).toBeVisible();
    await expect(page.getByRole("link", { name: "나의 AI 학습 시작하기" })).toHaveAttribute("href", "/diagnosis");
    const footer = page.getByRole("navigation", { name: "바닥글" });
    await expect(footer.getByRole("link", { name: "강의로 배우기" })).toHaveAttribute("href", "/lectures");
    await expect(footer.getByRole("link", { name: "AI 활용법 익히기" })).toHaveAttribute("href", "/skills");
    expect(consoleErrors).toEqual([]);
  });

  for (const [i, url, h1] of [
    [0, /\/lectures$/, "강의 모음"],
    [1, /\/practice$/, "따라 하면서 배우는 AI"],
    [2, /\/glossary$/, "용어집"],
  ] as const) {
    test(`세 갈래 카드 ${i + 1}을 누르면 ${url.source}로 간다`, async ({ page }) => {
      await page.goto("/");
      await page.getByTestId("landing-path").nth(i).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    });
  }

  test("메타 설명이 새 문구와 맞는다", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /나에게 맞는|원하는 방식/);
  });
});

test.describe("/lectures 강의 모음", () => {
  test("머리 · 배너 · 과정별 묶음 (입문 → 심화, 강의는 한 번씩)", async ({ page, request, consoleErrors }) => {
    await page.goto("/lectures");
    await expect(page).toHaveTitle(/강의 모음/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("강의 모음");
    const instructors = new Set(VIDEOS.map((v) => v.instructorId)).size;
    await expect(page.getByTestId("lectures-total")).toHaveText(`강의 ${VIDEOS.length}개 · 강사 ${instructors}명`);
    const banner = page.getByTestId("lectures-diagnosis-banner");
    await expect(banner).toHaveAttribute("href", "/diagnosis");
    await expect(banner).toContainText("나에게 맞는 순서로 보고 싶다면");
    await expect(banner).toContainText("나에게 맞는 학습 찾기");

    await expect(count(page)).toHaveText(`강의 ${VIDEOS.length}개`);
    const groups = page.getByTestId("lecture-course-group");
    const courses = await groups.evaluateAll((els) => els.map((e) => e.getAttribute("data-course")));
    expect(courses).toEqual(LEVELS.filter((l) => VIDEOS.some((v) => lowest(v) === l)));
    await expect(page.getByTestId("lecture-item")).toHaveCount(VIDEOS.length);
    const first = VIDEOS.find((v) => lowest(v) === "beginner")!;
    await expect(groups.first().getByTestId("lecture-item").first()).toHaveAttribute("id", `lecture-${first.id}`);
    // 강의 카드: 요약 · 유튜브 · 저장, '다 봤어요'는 없다
    const card = groups.first().getByTestId("lecture-item").first();
    await expect(card.getByTestId("lecture-summary")).toBeVisible();
    await expect(card.getByRole("link", { name: /유튜브에서 보기/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /다 봤어요/ })).toHaveCount(0);
    expect(await (await request.get("/sitemap.xml")).text()).toContain("/lectures</loc>");
    expect(consoleErrors).toEqual([]);
  });

  test("필터: 함께 쓰고 주소와 맞추며, 뒤로 가기·새로고침에도 유지된다", async ({ page, consoleErrors }) => {
    await page.goto("/lectures");
    await radio(page, "과정", "활용").click();
    await expect(page).toHaveURL(/\/lectures\?c=user$/);
    const user = VIDEOS.filter((v) => v.levels.includes("user"));
    await expect(count(page)).toHaveText(`강의 ${user.length}개`);
    await expect(page.getByTestId("lecture-course-group")).toHaveCount(1);
    await expect(page.getByTestId("lecture-course-group")).toHaveAttribute("data-course", "user");

    await radio(page, "분야", "이미지·영상 제작").click();
    await expect(page).toHaveURL(/\?c=user&d=creative$/);
    const both = user.filter((v) => v.domains.includes("creative"));
    await expect(count(page)).toHaveText(`강의 ${both.length}개`);

    await radio(page, "언어", "한국어로 들을 수 있는 강의").click();
    await expect(page).toHaveURL(/\?c=user&d=creative&lang=ko$/);
    const all3 = both.filter(ko);
    await expect(count(page)).toHaveText(`강의 ${all3.length}개`);

    await page.reload();
    await expect(radio(page, "언어", "한국어로 들을 수 있는 강의")).toHaveAttribute("aria-checked", "true");
    await expect(count(page)).toHaveText(`강의 ${all3.length}개`);

    await page.goBack();
    await expect(page).toHaveURL(/\?c=user&d=creative$/);
    await expect(radio(page, "언어", "전체")).toHaveAttribute("aria-checked", "true");
    await expect(count(page)).toHaveText(`강의 ${both.length}개`);

    await page.getByTestId("filter-reset").click();
    await expect(page).toHaveURL(/\/lectures$/);
    await expect(count(page)).toHaveText(`강의 ${VIDEOS.length}개`);
    expect(consoleErrors).toEqual([]);
  });

  test("맞는 강의가 없으면 빈 상태와 전체 보기", async ({ page }) => {
    // 데이터에서 빈 조합을 찾는다 (없으면 건너뛴다)
    const domains = ["automation", "marketing", "creative", "coding", "data", "education", "startup"];
    let combo: [string, string] | null = null;
    for (const l of LEVELS) for (const d of domains) if (!combo && !VIDEOS.some((v) => v.levels.includes(l) && v.domains.includes(d) && ko(v))) combo = [l, d];
    test.skip(!combo, "빈 조합이 없음");
    await page.goto(`/lectures?c=${combo![0]}&d=${combo![1]}&lang=ko`);
    await expect(page.getByTestId("lectures-empty")).toBeVisible();
    await expect(count(page)).toHaveText("강의 0개");
    await page.getByRole("button", { name: "전체 강의 보기" }).click();
    await expect(count(page)).toHaveText(`강의 ${VIDEOS.length}개`);
    await expect(page).toHaveURL(/\/lectures$/);
  });

  test("#lecture-<id>가 필터에 걸려도 그 강의를 보여 준다", async ({ page }) => {
    const v = VIDEOS.find((x) => !x.levels.includes("beginner"))!;
    await page.goto(`/lectures?c=beginner#lecture-${v.id}`);
    await expect(page.locator(`#lecture-${v.id}`)).toBeVisible();
  });

  test("저장하면 내 학습함 강의에 들어간다", async ({ page }) => {
    await page.goto("/lectures");
    const item = page.getByTestId("lecture-item").first();
    const id = (await item.getAttribute("id"))!.replace("lecture-", "");
    const save = item.getByRole("button", { name: /^강의 저장:/ });
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), SAVED_KEY);
    expect(stored.lectures.map((l: { id: string }) => l.id)).toContain(id);
    await page.goto("/saved");
    await expect(page.getByRole("tabpanel")).toContainText(VIDEOS.find((v) => v.id === id)!.title);
  });

  test("바닥글 링크가 모든 바닥글에 있다", async ({ page }) => {
    for (const p of ["/practice", "/glossary", "/skills", "/saved", "/privacy"]) {
      await page.goto(p);
      await expect(page.getByRole("navigation", { name: "바닥글" }).getByRole("link", { name: "강의로 배우기" }), p).toHaveAttribute("href", "/lectures");
    }
  });
});

test.describe("320px · 랜딩 · /lectures", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("가로로 넘치지 않는다", async ({ page }) => {
    for (const p of ["/", "/lectures", "/lectures?c=developer&d=coding"]) {
      await page.goto(p);
      await expectNoOverflow(page);
    }
    await page.getByTestId("lecture-item").first().getByRole("button", { name: "자세히 보기" }).click();
    await expectNoOverflow(page);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe · ${scheme} · 랜딩 · 강의 모음`, () => {
    test.use({ colorScheme: scheme });
    test("랜딩 전체", async ({ page }) => {
      await page.goto("/");
      for (let y = 0; y < 9000; y += 600) await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(800);
      await axeCheck(page, `랜딩/${scheme}`);
    });
    test("/lectures 필터 선택 · 카드 펼침", async ({ page }) => {
      await page.goto("/lectures");
      await radio(page, "과정", "응용").click();
      await radio(page, "언어", "한국어로 들을 수 있는 강의").click();
      await page.getByTestId("lecture-item").first().getByRole("button", { name: "자세히 보기" }).click();
      await page.waitForTimeout(800);
      await axeCheck(page, `/lectures/${scheme}`);
    });
  });
}
