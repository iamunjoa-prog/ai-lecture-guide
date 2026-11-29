import { chipLabels, expect, openSummary, PRACTICE_PREFS_KEY, preferListView, RESULT_QUERY, test } from "./fixtures";
import { axeCheck, CARDS, cardsOf, expectNoOverflow, SKILLS } from "./helpers-saved";

/** 실습 탭(강의 보고 해보기 · 이번 주 실습 미션) · 요즘 주목받는 AI 스킬 · 결과 칩 */
const NON_BEGINNER = "l=practitioner&d=automation&g=use_tools,build_agents&ko=1";

const CAT_LABELS: Record<string, string> = { work: "업무", family: "가족", home: "살림", travel: "여행", kids: "자녀교육", money: "재테크", career: "커리어·자기계발" };
const APP_LABELS: Record<string, string> = { chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", claude_code: "Claude Code", codex: "Codex", gemini_cli: "Gemini CLI" };
const catsOf = (c: (typeof CARDS)[number]) => Object.keys(CAT_LABELS).filter((k) => c.examples[k]?.send);

test.describe("실습 카드 형식 (실습 2.0)", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("승인된 형식: 제목 · 과정·유형·시간 · 얻는 것 · 앱/생활 분야 고르기 · ①②③ · 성공 · 주의 · 도움말 · 관련 강의 · 다음 실습, 보낼 말 복사", async ({ page, consoleErrors }) => {
    const card = cardsOf("beginner")[0];
    await page.goto(`/result?l=beginner&d=marketing&g=use_tools&ko=1&s=practice`);
    const deck = page.getByTestId("result-panel-practice").getByTestId("card-deck");
    const cur = deck.locator('[data-testid="deck-card"]:not([hidden])');
    await expect(cur.getByTestId("deck-card-title")).toHaveText(card.title);
    await expect(cur.getByTestId("practice-card-meta")).toHaveText(/^입문 과정 · .+ · 약 \d+분$/);
    await expect(cur).toContainText("이 실습으로 얻는 것");
    await expect(cur.getByRole("radiogroup", { name: "앱 고르기" }).getByRole("radio")).toHaveCount(card.apps.length);
    if (catsOf(card).length > 1) await expect(cur.getByRole("radiogroup", { name: "생활 분야 고르기" }).getByRole("radio")).toHaveCount(catsOf(card).length);
    await expect(cur.getByTestId("practice-guide")).toContainText("가는 길");
    await expect(cur.getByTestId("practice-send")).toContainText("AI에게 보낼 말");
    await expect(cur.getByTestId("practice-check")).toBeVisible();
    await expect(cur.getByTestId("practice-success")).toContainText("이렇게 되면 성공");
    await expect(cur.getByTestId("practice-cautions")).toContainText("주의");
    await expect(cur.getByTestId("practice-help")).toHaveAttribute("target", "_blank");
    if (cardsOf("beginner").length > 1) await expect(cur.getByTestId("practice-next")).toContainText(cardsOf("beginner")[1].title);
    const box = cur.getByTestId("prompt-box");
    const expected = (await box.getByTestId("prompt-text").innerText()).trim();
    if (/\[[^\]]+\]/.test(expected)) {
      await expect(box.locator("mark[data-placeholder]").first()).toBeVisible();
      await expect(box.getByTestId("placeholder-hint")).toHaveText("주황색 칸은 내 이야기로 바꿔서 보내 주세요.");
    }
    await box.getByRole("button", { name: "AI에게 보낼 말 복사" }).click();
    await expect(page.getByTestId("toast")).toHaveText("복사했어요");
    expect((await page.evaluate(() => navigator.clipboard.readText())).trim()).toBe(expected);
    // '다음 실습'은 덱의 다음 카드로
    if (cardsOf("beginner").length > 1) {
      await cur.getByTestId("practice-next").click();
      await expect(deck.getByTestId("deck-counter")).toContainText("실습 2 /");
    }
    expect(consoleErrors).toEqual([]);
  });

  test("앱·생활 분야 칩이 가는 길·보낼 말·도움말을 바꾸고, 고른 값은 모든 카드와 새로고침에 남는다", async ({ page }) => {
    const card = CARDS.find((c) => c.apps.length >= 2 && catsOf(c).length >= 2 && c.apps.slice(0, 2).every((a) => c.appGuides[a]?.available))!;
    await page.goto(`/practice#pcard-${card.id}`);
    const item = page.locator(`[id="pcard-${card.id}"]`);
    await expect(item).toHaveAttribute("data-open", "");
    const body = item.getByTestId("practice-card-body");
    const [a1, a2] = card.apps;
    await expect(body).toHaveAttribute("data-app", a1);
    await expect(item.getByTestId("guide-path")).toHaveText(card.appGuides[a1].path);
    await item.getByRole("radiogroup", { name: "앱 고르기" }).getByRole("radio", { name: APP_LABELS[a2], exact: true }).click();
    await expect(body).toHaveAttribute("data-app", a2);
    await expect(item.getByTestId("guide-path")).toHaveText(card.appGuides[a2].path);
    await expect(item.getByTestId("practice-help")).toContainText(APP_LABELS[a2]);
    const cat = catsOf(card).find((c) => c !== "work")!;
    await item.getByRole("radiogroup", { name: "생활 분야 고르기" }).getByRole("radio", { name: CAT_LABELS[cat], exact: true }).click();
    await expect(body).toHaveAttribute("data-category", cat);
    await expect(item.getByTestId("prompt-text")).toHaveText(card.examples[cat].send!);
    const prefs = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), PRACTICE_PREFS_KEY);
    expect(prefs).toMatchObject({ version: 1, category: cat });
    await page.reload();
    await expect(page.locator(`[id="pcard-${card.id}"]`).getByTestId("practice-card-body")).toHaveAttribute("data-app", a2);
    await expect(page.locator(`[id="pcard-${card.id}"]`).getByTestId("practice-card-body")).toHaveAttribute("data-category", cat);
    // 같은 앱 묶음의 다른 카드도 같은 앱으로 열린다
    const other = CARDS.find((c) => c.id !== card.id && c.apps.includes(a2));
    if (other) {
      await page.goto(`/practice#pcard-${other.id}`);
      await expect(page.locator(`[id="pcard-${other.id}"]`).getByTestId("practice-card-body")).toHaveAttribute("data-app", a2);
    }
  });

  test("이 앱에서 안 되는 실습이면 그 사실과 대안을 그대로 보여 준다", async ({ page }) => {
    const card = CARDS.find((c) => c.apps.some((a) => c.appGuides[a]?.available === false))!;
    const app = card.apps.find((a) => card.appGuides[a]?.available === false)!;
    await page.goto(`/practice#pcard-${card.id}`);
    const item = page.locator(`[id="pcard-${card.id}"]`);
    await item.getByRole("radiogroup", { name: "앱 고르기" }).getByRole("radio", { name: APP_LABELS[app], exact: true }).click();
    const box = item.getByTestId("app-unavailable");
    await expect(box).toBeVisible();
    const g = card.appGuides[app];
    if (g.note) await expect(box).toContainText(g.note);
    if (g.alternative) await expect(item.getByTestId("app-alternative")).toContainText(g.alternative);
  });

  test("요금제 기준: 카드마다 작은 줄(누르면 자세히), 심화 과정은 API 사용료 안내", async ({ page }) => {
    const dev = cardsOf("developer")[0];
    await page.goto(`/practice#pcard-${dev.id}`);
    const note = page.locator(`[id="pcard-${dev.id}"]`).getByTestId("plan-basis");
    await expect(note).toContainText("유료 요금제 기준");
    await note.locator("summary").click();
    await expect(note.getByTestId("plan-basis-advanced")).toContainText("API 사용료");
  });
});

test.describe("요즘 주목받는 AI 스킬", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("입문자가 아니면 '스킬' 탭에 3개, 자세히 보기로 근거·첫걸음·관련 강의", async ({ page }) => {
    await page.goto(`/result?${NON_BEGINNER}`);
    await page.getByRole("tab", { name: "스킬" }).click();
    const section = page.getByTestId("skills-section");
    await expect(section.getByRole("heading", { name: "요즘 주목받는 AI 스킬" })).toBeVisible();
    await expect(section).toContainText(/\d{4}년 \d{1,2}월 기준/);
    const cards = section.getByTestId("skill-card");
    await expect(cards).toHaveCount(3);
    const first = cards.first();
    // 접힌 상태: 이름·한 줄 소개·첫걸음 복사 버튼이 보이고, 자세한 내용은 숨어 있다
    await expect(first.getByRole("heading", { level: 3 })).toBeVisible();
    await expect(first.getByRole("button", { name: /^첫걸음 프롬프트 복사/ })).toBeVisible();
    await expect(first.getByText("왜 지금")).toBeHidden();
    const more = first.getByTestId("skill-more");
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(first.getByText("왜 지금")).toBeVisible();
    await expect(first.getByTestId("prompt-box")).toBeVisible();
    for (const a of await first.getByTestId("skill-sources").locator("a").all()) {
      await expect(a).toHaveAttribute("target", "_blank");
      await expect(a).toHaveAttribute("rel", /noopener/);
    }
    for (const a of await first.getByTestId("skill-lectures").locator("a").all()) {
      const href = (await a.getAttribute("href"))!;
      if (href.startsWith("#lecture-")) await expect(page.locator(`[id="${href.slice(1)}"] article`)).toHaveCount(1);
      else expect(href).toMatch(/^https:\/\/www\.youtube\.com\//);
    }
    await expect(section.getByRole("link", { name: /AI 활용법 익히기/ })).toHaveAttribute("href", "/skills?l=practitioner");
  });

  test("접힌 카드에서 첫걸음 프롬프트를 바로 복사한다 (결과 탭·/skills)", async ({ page }) => {
    for (const path of [`/result?${NON_BEGINNER}#skills`, "/skills"]) {
      await page.goto(path);
      const card = page.getByTestId("skill-card").first();
      const id = (await card.getAttribute("data-skill-id"))!;
      const skill = SKILLS.find((s) => s.id === id)!;
      await expect(card.getByTestId("skill-more")).toHaveAttribute("aria-expanded", "false");
      await card.getByRole("button", { name: /^첫걸음 프롬프트 복사/ }).click();
      await expect(page.getByTestId("toast")).toHaveText("복사했어요");
      expect((await page.evaluate(() => navigator.clipboard.readText())).trim(), path).toBe(skill.firstStep.prompt.trim());
      // 복사해도 카드는 접힌 그대로
      await expect(card.getByTestId("skill-more")).toHaveAttribute("aria-expanded", "false");
    }
  });

  test("/skills: 전체 목록, 해시로 해당 스킬이 펼쳐진다, sitemap 포함", async ({ page, request, consoleErrors }) => {
    const target = SKILLS[Math.min(3, SKILLS.length - 1)];
    await page.goto(`/skills#${target.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("요즘 주목받는 AI 스킬");
    await expect(page.getByTestId("skill-card")).toHaveCount(SKILLS.length);
    await expect(page.locator(`[id="${target.id}"]`).getByTestId("skill-more")).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(`[id="${target.id}"]`)).toBeInViewport();
    await page.evaluate((id) => (window.location.hash = `#${id}`), SKILLS[0].id);
    await expect(page.locator(`[id="${SKILLS[0].id}"]`).getByTestId("skill-more")).toHaveAttribute("aria-expanded", "true");
    expect(await (await request.get("/sitemap.xml")).text()).toContain("/skills");
    expect(consoleErrors).toEqual([]);
  });

  test("/skills: 과정 필터(활용 · 실무 · 심화)와 ?l= 주소가 맞물린다 (입문 값은 전체 + 안내)", async ({ page, consoleErrors }) => {
    const count = (l: string) => SKILLS.filter((s) => s.levels.includes(l)).length;
    await page.goto("/skills?l=developer");
    const filters = page.getByRole("radiogroup", { name: "과정별로 보기" });
    await expect(filters.getByRole("radio")).toHaveText(["전체", "활용", "실무", "심화"]);
    await expect(filters.getByRole("radio", { name: "심화" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("skill-card")).toHaveCount(count("developer"));

    await filters.getByRole("radio", { name: "활용" }).click();
    await expect(page).toHaveURL(/\/skills\?l=user$/);
    await expect(page.getByTestId("skill-card")).toHaveCount(count("user"));
    // 화살표 키로 옮기면 바로 고른다 (활용 → 실무)
    await page.keyboard.press("ArrowRight");
    await expect(filters.getByRole("radio", { name: "실무" })).toBeFocused();
    await expect(filters.getByRole("radio", { name: "실무" })).toHaveAttribute("aria-checked", "true");
    await expect(page).toHaveURL(/\/skills\?l=practitioner$/);
    await filters.getByRole("radio", { name: "전체" }).click();
    await expect(page).toHaveURL(/\/skills$/);
    await expect(page.getByTestId("skill-card")).toHaveCount(SKILLS.length);
    // 새로고침해도 필터가 유지된다
    await filters.getByRole("radio", { name: "심화" }).click();
    await page.reload();
    await expect(filters.getByRole("radio", { name: "심화" })).toHaveAttribute("aria-checked", "true");

    await page.goto("/skills?l=beginner");
    await expect(filters.getByRole("radio", { name: "전체" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("skill-card")).toHaveCount(SKILLS.length);
    const note = page.getByTestId("beginner-note");
    await expect(note).toContainText("AI가 처음이라면 입문 과정의 기본 강의와 실습부터 시작해 보세요");
    await expect(note.getByRole("link", { name: /나에게 맞는 학습 찾기/ })).toHaveAttribute("href", "/diagnosis");
    expect(consoleErrors).toEqual([]);
  });

  test("머리글 'AI 스킬' 링크: 여러 화면에서 /skills로 (입문자 결과만 제외)", async ({ page }) => {
    for (const p of ["/", "/glossary", "/theory", "/privacy", "/saved", "/skills", `/result?${RESULT_QUERY}`]) {
      await page.goto(p);
      await expect(page.getByRole("navigation", { name: "내 메뉴" }).getByRole("link", { name: "AI 스킬" }), p).toHaveAttribute("href", "/skills");
    }
    await page.goto("/skills");
    await expect(page.getByRole("navigation", { name: "내 메뉴" }).getByRole("link", { name: "AI 스킬" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("결과 칩", () => {
  test("요약 한 줄을 펼치면 과정·분야·목표 묶음 이름과 1순위 표시", async ({ page }) => {
    await page.goto(`/result?${NON_BEGINNER}`);
    const summary = await openSummary(page);
    for (const name of ["과정", "분야", "목표"]) await expect(summary.getByRole("list", { name })).toBeVisible();
    const goals = summary.getByRole("list", { name: "목표" }).getByRole("listitem");
    await expect(goals.first()).toContainText("1순위");
    expect(chipLabels(await goals.allInnerTexts())).toEqual(["업무 도구로 쓰기", "나만의 에이전트 만들기"]);
  });
});

test.describe("좁은 화면·접근성", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("320px: 펼친 결과 섹션·/skills에 가로 넘침이 없다", async ({ page }) => {
    await page.goto(`/result?${NON_BEGINNER}`);
    await openSummary(page);
    await page.locator("article").first().getByRole("button", { name: "자세히 보기" }).click();
    await expectNoOverflow(page);
    await page.getByRole("tab", { name: "실습" }).click();
    await expect(page.getByTestId("result-panel-practice").getByTestId("card-deck")).toBeVisible();
    await expectNoOverflow(page);
    await page.getByTestId("result-panel-practice").getByTestId("deck-view-toggle").click();
    await page.getByTestId("practice-more").first().click();
    await expectNoOverflow(page);
    await page.getByRole("tab", { name: "스킬" }).click();
    await page.getByTestId("skills-section").getByTestId("skill-more").first().click();
    await expectNoOverflow(page);
    await page.getByRole("tab", { name: "준비" }).click();
    await expectNoOverflow(page);
    await page.goto(`/skills?l=practitioner#${SKILLS[0].id}`);
    await expectNoOverflow(page);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe · ${scheme} · 실습·스킬`, () => {
    test.use({ colorScheme: scheme });
    test("결과: 카드 펼침·실습 미션 펼침(전체 목록 보기)·스킬 펼침", async ({ page }) => {
      await preferListView(page, ["practice"]);
      await page.goto(`/result?${NON_BEGINNER}`);
      await page.locator("article").first().getByRole("button", { name: "자세히 보기" }).click();
      await page.waitForTimeout(800);
      await axeCheck(page, `결과 카드 펼침/${scheme}`);
      await page.getByRole("tab", { name: "실습" }).click();
      await page.getByTestId("result-panel-practice").getByTestId("practice-more").first().click();
      await page.waitForTimeout(800);
      await axeCheck(page, `결과 실습 펼침/${scheme}`);
      await page.getByRole("tab", { name: "스킬" }).click();
      await page.getByTestId("skills-section").getByTestId("skill-more").first().click();
      await page.waitForTimeout(800);
      await axeCheck(page, `결과 다음 스킬 탭/${scheme}`);
    });
    test("/skills (필터·펼침)", async ({ page }) => {
      await page.goto(`/skills?l=developer#${SKILLS[0].id}`);
      await page.waitForTimeout(800);
      await axeCheck(page, `/skills/${scheme}`);
    });
  });
}
