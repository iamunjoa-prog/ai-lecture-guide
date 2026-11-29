import type { Page } from "@playwright/test";
import { answerLevelQuestionsLow, chooseGoals, expect, finishStudy, SAVED_KEY, test } from "./fixtures";
import { axeCheck, cardsOf, expectNoOverflow } from "./helpers-saved";

/** 과정 흐름: 과정 지도(잠금 없음, 결과 요약과 학습 정리에 있다) · 예전 l=developer 링크 · 느슨한 수료 · 수료 카드(공유·이미지) */
const Q = "d=marketing&g=use_tools&ko=1&s=all";
const BEGINNER_LECTURES = `/learn/lectures?l=beginner&${Q}`;

const journeyReady = (page: Page) => expect(page.locator('[data-testid="journey"][data-ready]')).toHaveCount(1);
const savedState = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), SAVED_KEY);
const stepIndex = (order: number, n: number) => Math.min(order <= 1 ? 0 : order === 2 ? 1 : 2, n - 1);

/** 입문 과정의 단계마다 강의 1개 + 실습 카드 1개를 끝낸 저장 상태를 넣는다 (느슨한 수료 규칙) */
async function seedBeginnerComplete(page: Page, { practices = true } = {}) {
  await page.goto(BEGINNER_LECTURES);
  const stepIds = await page
    .getByTestId("roadmap-step")
    .evaluateAll((steps) => steps.map((s) => s.querySelector('[id^="lecture-"]')!.id.replace(/^lecture-/, "")));
  const n = stepIds.length;
  const cards = cardsOf("beginner");
  const perStep = [...new Map(cards.map((c) => [stepIndex(c.order, n), c.id])).values()];
  const now = new Date().toISOString();
  const state = {
    version: 3,
    lectures: stepIds.map((id) => ({ id, status: "done", savedAt: now, updatedAt: now })),
    missions: [],
    skills: [],
    terms: [],
    theory: [],
    theoryRead: [],
    practiceDone: practices ? perStep.map((id) => ({ id, savedAt: now })) : [],
    completedCourses: [],
  };
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVED_KEY, JSON.stringify(state)] as const);
  await page.reload();
  await journeyReady(page);
  return { steps: n, lectures: stepIds.length, practices: perStep.length };
}

test.describe("과정 지도", () => {
  test("네 과정이 모두 열려 있고, 노드를 누르면 같은 진단으로 그 과정 로드맵이 열린다", async ({ page, consoleErrors }) => {
    await page.goto(`/result?l=user&${Q}`);
    const map = page.getByTestId("course-map");
    await expect(map).toBeVisible();
    const nodes = map.getByTestId("course-node");
    await expect(nodes).toHaveCount(4);
    await expect(nodes).toHaveText([/입문/, /활용/, /응용/, /심화/]);
    await expect(nodes.nth(1)).toHaveAttribute("aria-current", "page");
    await expect(nodes.nth(1)).toHaveAccessibleName("활용 과정, 지금 과정");
    await expect(nodes.nth(2)).toHaveAccessibleName("응용 과정, 지금 과정을 마치면 추천해요");
    await expect(page.getByTestId("course-map-hint")).toContainText("응용 과정 · 지금 과정을 마치면 추천해요");
    // 처음 연 결과(지금 과정 없음) → 이 과정이 지금 과정
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("user");
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
    // 잠금 없음: 수료하지 않아도 심화 과정이 열린다 (미리 보기: 지금 과정은 그대로)
    await nodes.nth(3).click();
    await page.waitForURL(/l=developer/);
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({ l: "developer", d: "marketing", g: "use_tools", ko: "1", s: "all" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("심화 과정에서 시작해요.");
    const after = page.getByTestId("course-node");
    await expect(after.nth(3)).toHaveAttribute("aria-current", "page");
    await expect(after.nth(3)).toHaveAccessibleName("심화 과정, 보는 중");
    await expect(after.nth(1)).toHaveAccessibleName("활용 과정, 지금 과정");
    await expect(page.getByTestId("course-node-tag")).toHaveText(["", "지금", "추천", "보는 중"].map((t) => (t ? t : /^\s*$/)));
    const note = page.getByTestId("course-preview");
    await expect(note).toContainText("지금 과정은 활용 과정이에요");
    await expect(page.getByTestId("course-preview-back")).toHaveAttribute("href", /^\/result\?l=user&/);
    await page.waitForTimeout(300);
    expect((await savedState(page)).course?.current).toBe("user");
    // 미리 보는 과정을 학습해도 안내가 따라오고, 완료 표시는 그 과정 진행으로 남는다
    await page.getByTestId("start-primary").click();
    await page.getByRole("navigation", { name: "학습 단계" }).getByRole("link", { name: "2단계 강의 보기" }).click();
    await expect(page.getByTestId("course-preview")).toContainText("지금 과정은 활용 과정이에요");
    await page.getByTestId("roadmap-step").first().getByRole("button", { name: /다 봤어요/ }).first().click();
    await expect.poll(async () => (await savedState(page)).lectures?.filter((l: { status: string }) => l.status === "done").length).toBe(1);
    expect((await savedState(page)).course?.current).toBe("user");
    // 지금 과정으로 돌아가기
    await page.getByTestId("course-preview-back").click();
    await page.waitForURL(/l=user/);
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
    await expect(page.getByTestId("course-node").nth(1)).toHaveAttribute("aria-current", "page");
    expect(consoleErrors).toEqual([]);
  });

  test("미리 보는 과정에서 '이 과정으로 바꾸기'를 눌러야 지금 과정이 바뀐다", async ({ page }) => {
    await page.goto(`/result?l=beginner&${Q}`);
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("beginner");
    await page.getByTestId("course-node").nth(2).click();
    await page.waitForURL(/l=practitioner/);
    await expect(page.getByTestId("course-preview")).toContainText("지금 과정은 입문 과정이에요");
    await page.getByTestId("course-preview-switch").click();
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("practitioner");
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
    await expect(page.getByTestId("course-node").nth(2)).toHaveAccessibleName(/^응용 과정, 지금 과정/);
    // 내 학습함도 새 지금 과정
    await page.goto("/saved");
    await expect(page.getByTestId("saved-courses")).toContainText("지금 과정 · 응용 과정");
  });

  test("방금 마친 진단의 결과는 저장된 지금 과정과 달라도 진단이 정한 과정을 지금 과정으로", async ({ page }) => {
    await page.goto(`/result?l=practitioner&${Q}`);
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("practitioner");
    await answerLevelQuestionsLow(page);
    await page.getByRole("checkbox", { name: /마케팅/ }).click();
    await page.getByRole("button", { name: "다음", exact: true }).click();
    await chooseGoals(page, [/^업무 도구로/]);
    await finishStudy(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("입문 과정에서 시작해요.");
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("beginner");
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
    // 같은 주소를 다시 열어도(새로 고침) 그대로, 과정 지도로 옮겨 가면 미리 보기
    await page.reload();
    await page.getByTestId("course-node").nth(1).click();
    await page.waitForURL(/l=user/);
    await expect(page.getByTestId("course-preview")).toContainText("지금 과정은 입문 과정이에요");
    expect((await savedState(page)).course?.current).toBe("beginner");
  });

  test("예전 l=developer 링크는 심화 과정 로드맵(심화 실습 카드)으로 열린다", async ({ page }) => {
    await page.goto("/result?l=developer&d=coding&g=build_agents&ko=0");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("심화 과정에서 시작해요.");
    await expect(page.getByTestId("summary-toggle")).toHaveText(/^진단 요약: 코딩 · 목표 1개 · 골고루$/);
    await expect(page.getByTestId("course-node").nth(3)).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("course-map-hint")).toHaveCount(0);
    await page.goto("/learn/practice?l=developer&d=coding&g=build_agents&ko=0");
    const ids = await page.getByTestId("deck-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
    expect(ids).toEqual(cardsOf("developer").map((c) => c.id));
  });
});

test.describe("느슨한 수료 규칙 → 수료 카드", () => {
  test("단계마다 강의 1개 + 실습 1개면 단계 완료, 모든 단계를 마치면 과정 수료(기록·과정 지도 ✓·다음 과정 추천)", async ({ page }) => {
    const seeded = await seedBeginnerComplete(page, { practices: false });
    // 실습이 없으면 실습 카드가 있는 단계는 끝나지 않는다
    await expect(page.getByTestId("journey-done")).toHaveCount(0);
    await expect(page.getByTestId("journey-total")).not.toHaveText(`단계 ${seeded.steps}/${seeded.steps}`);

    await seedBeginnerComplete(page);
    const steps = page.getByTestId("journey-steps");
    await expect(steps.locator(':scope > li[data-complete]')).toHaveCount(seeded.steps);
    await expect(page.getByTestId("journey-total")).toHaveText(`단계 ${seeded.steps}/${seeded.steps}`);
    const done = page.getByTestId("journey-done");
    await expect(done).toContainText("입문 과정을 마쳤어요");
    // 남은 강의·실습은 '더 하기(선택)'
    await page.getByTestId("journey-step").first().click();
    await expect(page.getByTestId("journey-rule").locator("[data-met]")).toHaveCount(2);
    // 수료 기록 (처음 한 번)
    await expect.poll(async () => (await savedState(page)).completedCourses?.length).toBe(1);
    const rec = (await savedState(page)).completedCourses[0];
    expect(rec).toMatchObject({ course: "beginner", lectures: seeded.lectures, practices: seeded.practices });
    expect(rec.href).toMatch(/^\/result\?l=beginner/);
    expect(rec.highlights.length).toBeGreaterThanOrEqual(1);
    // 과정 지도(학습 정리): 입문 ✓, 활용은 '다음으로 추천해요'
    await page.getByRole("navigation", { name: "학습 단계" }).getByRole("link", { name: "학습 정리" }).click();
    await expect(page.getByTestId("summary-done")).toContainText("입문 과정을 마쳤어요");
    await expect(page.getByTestId("course-node").first()).toHaveAccessibleName(/입문 과정, 지금 과정, 수료/);
    await expect(page.locator('[data-course="beginner"][data-done]')).toHaveCount(1);
    await expect(page.getByTestId("course-map-hint")).toContainText("활용 과정 · 다음으로 추천해요");
    await expect(page.getByTestId("course-map-badge")).toHaveAttribute("href", "/complete?c=beginner");
    // 다음 과정 시작하기 → 지금 과정이 활용 과정으로 (강의 쪽 수료 상자의 버튼)
    await page.goBack();
    await journeyReady(page);
    const nextBtn = page.getByTestId("journey-done").getByTestId("journey-next-course");
    await expect(nextBtn).toHaveText(/다음 과정 시작하기 · 활용 과정/);
    await expect(nextBtn).toHaveAttribute("href", /^\/result\?l=user&d=marketing/);
    await nextBtn.click();
    await page.waitForURL(/l=user/);
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("user");
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
  });

  test("수료 카드: 배지 · 앱 이름 · 날짜 · 요약 · 해 본 것, [다음 과정 시작하기] [공유하기] [이미지로 저장], 내 학습함에서 다시 보기", async ({ page, consoleErrors }) => {
    const seeded = await seedBeginnerComplete(page);
    await page.getByTestId("journey-badge").click();
    await expect(page).toHaveURL(/\/complete\?c=beginner$/);
    const card = page.getByTestId("completion-card");
    await expect(card).toBeVisible();
    await expect(page.getByTestId("completion-title")).toHaveText("입문 과정 수료");
    await expect(card).toContainText("AI 강의 길잡이");
    await expect(page.getByTestId("completion-date")).toHaveText(/^\d{4}\. \d{1,2}\. \d{1,2}\.$/);
    await expect(page.getByTestId("completion-summary")).toHaveText(new RegExp(`^강의 ${seeded.lectures}개 · 실습 ${seeded.practices}개`));
    const hl = page.getByTestId("completion-highlights").getByRole("listitem");
    expect(await hl.count()).toBeGreaterThanOrEqual(1);
    expect(await hl.count()).toBeLessThanOrEqual(3);
    // 화면 한 장(390×844)에 카드가 다 들어온다 (캡처하기 좋게)
    const box = (await card.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    await expect(page.getByTestId("completion-share")).toBeVisible();
    // 이미지로 저장 → PNG 내려받기
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("completion-image").click()]);
    expect(download.suggestedFilename()).toBe("ai-lecture-guide-beginner-course.png");
    // 내 학습함에서 다시 볼 수 있다
    await page.goto("/saved");
    await page.getByTestId("saved-badge").first().click();
    await expect(page).toHaveURL(/\/complete\?c=beginner$/);
    // 다음 과정 시작하기 → 같은 진단의 활용 과정
    await page.getByTestId("completion-next").click();
    await page.waitForURL(/\/result\?l=user/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("활용 과정에서 시작해요.");
    await expect.poll(async () => (await savedState(page)).course?.current).toBe("user");
    await expect(page.getByTestId("course-preview")).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test.describe("공유", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });
    test("Web Share API가 없으면 링크를 복사한다 (수료한 로드맵 주소)", async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined, configurable: true }));
      await seedBeginnerComplete(page);
      await page.goto("/complete?c=beginner");
      await page.getByTestId("completion-share").click();
      await expect(page.getByTestId("toast")).toHaveText("링크를 복사했어요");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/result\?l=beginner&/);
    });
    test("Web Share API가 있으면 제목·글·주소로 공유한다", async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: (data: unknown) => {
            (window as unknown as { __shared: unknown }).__shared = data;
            return Promise.resolve();
          },
        });
      });
      await seedBeginnerComplete(page);
      await page.goto("/complete?c=beginner");
      await page.getByTestId("completion-share").click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __shared?: { text: string; url: string } }).__shared?.text)).toBe(
        "AI 강의 길잡이에서 입문 과정을 마쳤어요.",
      );
      expect(await page.evaluate(() => (window as unknown as { __shared: { url: string } }).__shared.url)).toMatch(/\/result\?l=beginner/);
    });
  });

  test("수료 기록이 없으면 빈 안내", async ({ page }) => {
    await page.goto("/complete?c=practitioner");
    await expect(page.getByTestId("completion-empty")).toContainText("아직 응용 과정 수료 기록이 없어요");
  });
});

test.describe("좁은 화면 · 320px", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("과정 지도 · 실습 카드(앱 칩) · 수료 카드에 가로 넘침이 없다", async ({ page }) => {
    await page.goto(`/result?l=practitioner&${Q}`);
    await expectNoOverflow(page);
    await page.goto(`/learn/practice?l=developer&${Q}`);
    await expect(page.getByTestId("card-deck")).toBeVisible();
    await expectNoOverflow(page);
    await seedBeginnerComplete(page);
    await expectNoOverflow(page);
    await page.goto(`/learn/summary?l=beginner&${Q}`);
    await expect(page.getByTestId("summary-done")).toBeVisible();
    await expectNoOverflow(page);
    await page.goto("/complete?c=beginner");
    await expect(page.getByTestId("completion-card")).toBeVisible();
    await expectNoOverflow(page);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe · ${scheme} · 과정 흐름`, () => {
    test.use({ colorScheme: scheme });
    test("과정 지도(수료 표시) · 수료 카드 · 실습 카드(심화)", async ({ page }) => {
      await seedBeginnerComplete(page);
      await page.waitForTimeout(600);
      await axeCheck(page, `수료한 여정/${scheme}`);
      await page.goto(`/learn/summary?l=beginner&${Q}`);
      await expect(page.getByTestId("summary-done")).toBeVisible();
      await page.waitForTimeout(600);
      await axeCheck(page, `과정 지도·학습 정리/${scheme}`);
      await page.goto("/complete?c=beginner");
      await expect(page.getByTestId("completion-card")).toBeVisible();
      await page.waitForTimeout(600);
      await axeCheck(page, `수료 카드/${scheme}`);
      await page.goto(`/learn/practice?l=developer&${Q}`);
      const cur = page.locator('[data-testid="deck-card"]:not([hidden])');
      await expect(cur).toBeVisible();
      await page.waitForTimeout(600);
      await axeCheck(page, `심화 실습 카드/${scheme}`);
    });
  });
}
