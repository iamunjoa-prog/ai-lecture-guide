import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, learn, RESULT_QUERY, SAVED_KEY, test } from "./fixtures";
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
      [learn("practice", PRACTITIONER), ["실습", "용어집", "AI 스킬", "내 학습함"], null],
      [learn("practice", BEGINNER), ["실습", "용어집", "내 학습함"], null],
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
      for (const p of ["/", "/practice", "/glossary", "/skills", "/saved", `/result?${PRACTITIONER}`, `/result?${BEGINNER}`, learn("terms", PRACTITIONER), learn("summary", BEGINNER)]) {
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
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("따라 하면서 배우는 AI");
    await expect(page.getByText("AI에게 처음 질문하는 것부터 나만의 도구를 만드는 것까지, 하나씩 직접 따라 해 보세요.")).toBeVisible();
    await expect(page.getByText("내가 사용하는 AI와 관심 분야를 선택하면 나에게 맞는 실습 방법을 확인할 수 있어요.")).toBeVisible();
    await expect(countText(page)).toHaveText(`실습 ${CARDS.length}개`);
    await expect(page.getByTestId("plan-notice")).toHaveText("무료 AI 서비스로도 시작할 수 있어요. 일부 실습은 유료 요금제나 추가 설정이 필요하며, 필요한 조건은 실습별로 안내해 드려요.");
    await expect(page.getByText("유료 요금제 기준")).toHaveCount(0);
    await expect(page.getByText("이 실습으로 얻는 것")).toHaveCount(0);
    const groups = await page.getByTestId("practice-course-group").evaluateAll((els) => els.map((e) => e.getAttribute("data-course")));
    expect(groups).toEqual(["beginner", "user", "practitioner", "developer"].filter((c) => cardsOf(c).length > 0));
    // 학습 단계 제목과 한 줄 설명
    await expect(page.getByTestId("step-heading")).toHaveText(["STEP 01. 입문 과정", "STEP 02. 활용 과정", "STEP 03. 응용 과정", "STEP 04. 심화 과정"]);
    await expect(page.getByTestId("step-description")).toHaveText([
      "AI를 처음 사용하는 분을 위한 실습이에요.",
      "AI를 나에게 맞게 설정하고 일상생활에서 활용하는 방법을 배워요.",
      "AI에게 일을 맡기고 시간과 노력을 줄이는 방법을 배워요.",
      "AI를 활용해 프로그램을 만들고 다른 도구와 연결하는 방법을 배워요.",
    ]);
    // 카드: 제목 바로 아래 설명 · 실습을 마치면 · 실습 시작하기 · 실습 완료
    const first = page.getByTestId("practice-card-item").first();
    await expect(first.getByTestId("practice-summary")).toBeVisible();
    await expect(first.getByTestId("practice-result")).toContainText("실습을 마치면");
    await expect(first.getByTestId("practice-more")).toHaveText("실습 시작하기");
    await expect(first.getByTestId("practice-done")).toHaveText("실습 완료");
    // 과정 안은 카드 순서
    const ids = await page.locator('[data-course="beginner"] [data-testid="practice-card-item"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
    expect(ids).toEqual(cardsOf("beginner").map((c) => c.id));
    expect(consoleErrors).toEqual([]);
  });

  test("과정 · 생활 분야 · 앱 필터: 함께 쓰이고 주소에 남고 뒤로 가기로 돌아간다, 예전 ?l= 링크도 과정으로", async ({ page }) => {
    await page.goto("/practice?l=developer");
    await expect(radio(page, "학습 단계", "심화 과정")).toHaveAttribute("aria-checked", "true");
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("developer").length}개`);
    await radio(page, "학습 단계", "입문 과정").click();
    await expect(page).toHaveURL(/\/practice\?c=beginner$/);
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("beginner").length}개`);
    await radio(page, "사용하는 AI", "Codex").click();
    await expect(page).toHaveURL(/c=beginner&app=codex/);
    await expect(page.getByTestId("practice-empty")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/practice\?c=beginner$/);
    await expect(countText(page)).toHaveText(`실습 ${cardsOf("beginner").length}개`);
    await page.getByTestId("filter-reset").click();
    await expect(countText(page)).toHaveText(`실습 ${CARDS.length}개`);
    const withKids = CARDS.filter((c) => c.examples.kids?.send).length;
    await radio(page, "관심 분야", "자녀교육").click();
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
    await expect(page.getByRole("tabpanel").getByRole("link", { name: "실습으로 배우기" })).toHaveAttribute("href", "/practice");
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

test.describe("/practice 새 구성 (요청서 §7 · §8 · §9 · §10 · §11)", () => {
  test("AI 서비스 선택: 일반 AI 서비스 / 개발 및 코딩 도구 두 묶음, 필터링 유지", async ({ page }) => {
    await page.goto("/practice");
    const group = page.getByRole("radiogroup", { name: "사용하는 AI" });
    await expect(group.getByRole("group", { name: "일반 AI 서비스" }).getByRole("radio")).toHaveText(["전체", "ChatGPT", "Claude", "Gemini"]);
    await expect(group.getByRole("group", { name: "개발 및 코딩 도구 (심화 학습용)" }).getByRole("radio")).toHaveText(["Claude Code", "Codex", "Gemini CLI"]);
    await radio(page, "사용하는 AI", "Codex").click();
    await expect(countText(page)).toHaveText(`실습 ${CARDS.filter((c) => c.apps.includes("codex" as never)).length}개`);
    await radio(page, "사용하는 AI", "Claude").click();
    await expect(countText(page)).toHaveText(`실습 ${CARDS.filter((c) => c.apps.includes("claude" as never)).length}개`);
    await radio(page, "사용하는 AI", "전체").click();
    await expect(countText(page)).toHaveText(`실습 ${CARDS.length}개`);
  });

  test("메모리 · 프로젝트 · 스킬 비교는 활용 과정 맨 위에만, 용어 링크", async ({ page }) => {
    await page.goto("/practice");
    const block = page.getByTestId("concept-compare");
    await expect(block).toHaveCount(1);
    await expect(page.locator('[data-course="user"]').getByTestId("concept-compare")).toBeVisible();
    await expect(block.getByTestId("concept-card")).toHaveCount(3);
    await expect(block).toContainText("나에 대해 기억하는 것");
    await expect(block).toContainText("특정 주제를 위한 전용 작업 공간");
    await expect(block).toContainText("반복해서 사용할 수 있는 일하는 방법");
    await expect(block).toContainText("예: 나의 취향, 관심사, 선호하는 답변 방식");
    await expect(block).toContainText("예: 가족여행 계획방, 자녀교육 관리방");
    await expect(block).toContainText("예: 주간 보고서 작성법, 영어 번역 규칙");
    // 링크는 용어집에 있는 용어만 (id 후보 중 있는 것)
    const glossaryIds = new Set(JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "glossary.json"), "utf8")).map((t: { id: string }) => t.id));
    const expectLinks = [["memory"], ["project", "project-knowledge"], ["skills", "skill"]].filter((c) => c.some((id) => glossaryIds.has(id))).length;
    await expect(block.getByTestId("concept-term-link")).toHaveCount(expectLinks);
    for (const href of await block.getByTestId("concept-term-link").evaluateAll((els) => els.map((e) => e.getAttribute("href")))) expect(href).toMatch(/^\/glossary#/);
    // 활용 과정이 아닌 필터에서는 없다
    await page.goto("/practice?c=beginner");
    await expect(page.getByTestId("concept-compare")).toHaveCount(0);
  });

  test("이용 조건 배지: 고른 AI의 conditions가 있을 때만 (데이터 기준)", async ({ page }) => {
    for (const card of CARDS) {
      await page.goto(`/practice#pcard-${card.id}`);
      const item = page.locator(`[id="pcard-${card.id}"]`);
      await expect(item).toHaveAttribute("data-open", "");
      const app = await item.getByTestId("practice-card-body").getAttribute("data-app");
      const g = card.appGuides[app!];
      const want: string[] = g?.available ? (g.conditions ?? []) : [];
      const badges = item.locator("[data-condition]");
      expect(await badges.evaluateAll((els) => els.map((e) => e.getAttribute("data-condition")).sort()), `${card.id}/${app}`).toEqual([...new Set(want)].sort());
      const note = item.getByTestId("practice-cost-note");
      if (card.course === "developer") await expect(note).toHaveText("유료 AI 구독료와 API 이용료는 별개일 수 있어요.");
      else await expect(note).toHaveCount(0);
    }
  });

  test("상세 안내는 번호가 붙은 구역, 용어 알아보기 링크는 다녀와도 필터와 카드가 남는다", async ({ page }) => {
    const card = CARDS.find((c) => c.termIds?.length) ?? CARDS[0];
    const termIds = card.termIds ?? [];
    await page.goto(`/practice?c=${card.course}&cat=work#pcard-${card.id}`);
    const item = page.locator(`[id="pcard-${card.id}"]`);
    await expect(item).toHaveAttribute("data-open", "");
    const heads = await item.locator("h4").allInnerTexts();
    const numbered = heads.map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => /^\d\./.test(t));
    expect(numbered.length).toBeGreaterThanOrEqual(4);
    numbered.forEach((t, i) => expect(t.startsWith(`${i + 1}.`), t).toBe(true));
    expect(numbered.join("|")).toContain("무엇을 배우나요?");
    expect(numbered.join("|")).toContain("순서대로 따라 해 보세요.");
    expect(numbered.join("|")).toContain("결과를 확인해 보세요.");
    if (termIds.length === 0) {
      await expect(item.getByTestId("practice-terms")).toHaveCount(0);
      return;
    }
    const link = item.getByTestId("practice-term-link").first();
    await expect(item.getByTestId("practice-terms")).toContainText("용어 알아보기");
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/glossary\\?from=.*#${termIds[0]}$`));
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/practice\\?c=${card.course}&cat=work#pcard-${card.id}$`));
    await expect(radio(page, "학습 단계", COURSE_NAMES[card.course])).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(`[id="pcard-${card.id}"]`)).toHaveAttribute("data-open", "");
  });

  test("용어집 '← 실습으로 돌아가기': 같은 필터와 카드로 돌아온다 · 탭을 바꿔도 유지", async ({ page }) => {
    const card = CARDS.find((c) => c.course === "user" && c.termIds?.length) ?? CARDS.find((c) => c.termIds?.length)!;
    const back = page.getByTestId("glossary-back");
    await page.goto(`/practice?c=${card.course}#pcard-${card.id}`);
    const item = page.locator(`[id="pcard-${card.id}"]`);
    await expect(item).toHaveAttribute("data-open", "");
    await item.getByTestId("practice-term-link").first().click();
    await expect(page).toHaveURL(/\/glossary\?from=/);
    await expect(back).toHaveText("← 실습으로 돌아가기");
    await expect(back).toHaveAttribute("href", `/practice?c=${card.course}#pcard-${card.id}`);
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // 탭을 바꿔도 단추와 from이 남는다
    await page.getByTestId("glossary-tabs").getByRole("tab", { name: "3분 이론" }).click();
    await expect(page).toHaveURL(/tab=theory/);
    await expect(page).toHaveURL(/from=/);
    await expect(back).toHaveAttribute("href", `/practice?c=${card.course}#pcard-${card.id}`);
    await page.getByTestId("glossary-tabs").getByRole("tab", { name: "용어" }).click();
    await expect(back).toBeVisible();
    await back.click();
    await expect(page).toHaveURL(new RegExp(`/practice\\?c=${card.course}#pcard-${card.id}$`));
    await expect(radio(page, "학습 단계", COURSE_NAMES[card.course])).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(`[id="pcard-${card.id}"]`)).toHaveAttribute("data-open", "");
  });

  test("활용 과정 비교 블록 용어 링크도 돌아가기를 붙인다", async ({ page }) => {
    await page.goto("/practice?c=user");
    await page.getByTestId("concept-term-link").first().click();
    await expect(page.getByTestId("glossary-back")).toHaveAttribute("href", "/practice?c=user");
    await page.getByTestId("glossary-back").click();
    await expect(page).toHaveURL(/\/practice\?c=user$/);
  });

  test("용어집을 그냥 열거나 from이 안전하지 않으면 단추가 없다", async ({ page }) => {
    for (const u of ["/glossary", "/glossary?tab=theory", `/glossary?from=${encodeURIComponent("https://evil.com")}`, `/glossary?from=${encodeURIComponent("//evil.com")}`, `/glossary?from=${encodeURIComponent("/glossary")}`, `/glossary?from=${encodeURIComponent("/\\evil.com")}`]) {
      await page.goto(u);
      await expect(page.getByTestId("glossary-tabs")).toHaveAttribute("data-ready", "");
      await expect(page.getByTestId("glossary-back"), u).toHaveCount(0);
    }
  });

  test("실습 완료는 새로고침 뒤에도 남고 진행 표시가 바뀐다", async ({ page }) => {
    await page.goto("/practice");
    const first = page.getByTestId("practice-card-item").first();
    const id = await first.getAttribute("data-id");
    await first.getByTestId("practice-done").click();
    await expect(first.getByTestId("practice-done")).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator(`[id="pcard-${id}"]`).getByTestId("practice-done")).toHaveAttribute("aria-pressed", "true");
  });
});

const COURSE_NAMES: Record<string, string> = { beginner: "입문 과정", user: "활용 과정", practitioner: "응용 과정", developer: "심화 과정" };

test.describe("실습 쪽(/learn/practice)", () => {
  test("지금 과정의 카드만, '실습으로 배우기'는 그 과정으로 거른 /practice", async ({ page }) => {
    await page.goto(learn("practice", RESULT_QUERY));
    const panel = page.locator("main");
    await expect(panel.getByTestId("card-deck")).toBeVisible();
    const ids = await panel.getByTestId("deck-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
    expect(ids).toEqual(cardsOf("developer").map((c) => c.id));
    await expect(panel.getByText("유료 요금제 기준")).toHaveCount(0);
    const link = panel.getByTestId("practice-all-link");
    await expect(link).toHaveAttribute("href", "/practice?c=developer");
    await link.click();
    await expect(page).toHaveURL(/\/practice\?c=developer$/);
    await expect(radio(page, "학습 단계", "심화 과정")).toHaveAttribute("aria-checked", "true");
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
      await radio(page, "학습 단계", "응용 과정").click();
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
