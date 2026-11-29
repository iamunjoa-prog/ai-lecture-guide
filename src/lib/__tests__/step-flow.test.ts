import { describe, expect, it } from "vitest";
import {
  countIn,
  lastStepFor,
  learnHref,
  legacyRedirect,
  PAGE_TITLES,
  rememberLastStep,
  startPlan,
  STEP_COPY,
  stepAvailable,
  stepNav,
  stepsFor,
  summarySub,
  SUMMARY_EMPTY_SUB,
} from "../step-flow";
import { STUDY_STYLES } from "../questions";
import { glossaryHrefWithReturn, safeReturnPath } from "../return-path";

const Q = "l=user&d=marketing&g=use_tools&ko=1&s=all";

describe("단계 목록", () => {
  it("입문 과정은 3단계(스킬 없음), 나머지는 4단계", () => {
    expect(stepsFor("beginner")).toEqual(["terms", "lectures", "practice"]);
    for (const l of ["user", "practitioner", "developer"] as const) expect(stepsFor(l)).toEqual(["terms", "lectures", "practice", "skills"]);
    expect(stepAvailable("skills", "beginner")).toBe(false);
    expect(stepAvailable("skills", "user")).toBe(true);
  });
  it("주소는 같은 쿼리를 그대로 붙인다", () => {
    expect(learnHref("terms", Q)).toBe(`/learn/terms?${Q}`);
    expect(learnHref("lectures", Q, "#lecture-abc")).toBe(`/learn/lectures?${Q}#lecture-abc`);
    expect(learnHref("summary", Q)).toBe(`/learn/summary?${Q}`);
  });
  it("쪽 제목과 머리말 문구", () => {
    expect(PAGE_TITLES.terms).toBe("기본 용어 익히기");
    expect(STEP_COPY.terms.heading).toBe("강의를 보기 전에, 기본 용어부터 익혀 봐요.");
    expect(STEP_COPY.lectures.heading).toBe("익힌 용어를 떠올리며 강의를 들어 봐요.");
    expect(STEP_COPY.practice.heading).toBe("배운 내용을 내 AI로 직접 해 봐요.");
    expect(STEP_COPY.skills.heading).toBe("익숙해졌다면, 한 단계 더 나아가 봐요.");
    expect(STEP_COPY.summary.heading).toBe("여기까지 오셨어요.");
  });
});

describe("이전 · 다음 (오너 확정 문구)", () => {
  it("용어 → 강의 → 실습 → 스킬 → 정리", () => {
    expect(stepNav("terms", "user")).toEqual({
      prev: { page: "result", label: "← 이전" },
      next: { page: "lectures", label: "다음: 강의 보기 →", helper: "용어를 익혔다면, 이제 강의로 배워 봐요." },
    });
    expect(stepNav("lectures", "user").next).toMatchObject({ page: "practice", label: "다음: 실습하기 →", helper: "강의에서 본 내용을 직접 해 볼 차례예요." });
    expect(stepNav("lectures", "user").prev.page).toBe("terms");
    expect(stepNav("practice", "user").next).toMatchObject({
      page: "skills",
      label: "다음: 스킬 알아보기 →",
      helper: "기본기가 생겼다면, 요즘 주목받는 활용법도 알아봐요.",
    });
    expect(stepNav("skills", "user").next).toMatchObject({ page: "summary", label: "학습 정리 보기 →", helper: "지금까지 한 것을 한눈에 확인해 보세요." });
    expect(stepNav("skills", "user").prev.page).toBe("practice");
  });
  it("입문 과정은 실습 다음이 바로 학습 정리", () => {
    expect(stepNav("practice", "beginner").next).toMatchObject({ page: "summary", label: "학습 정리 보기 →", helper: "지금까지 한 것을 한눈에 확인해 보세요." });
  });
});

describe("시작 버튼 (공부 방법은 이것만 바꾼다)", () => {
  it("강의부터 / 골고루", () => {
    expect(startPlan("lectures", "user").primary).toEqual({ label: "학습 시작하기 →", page: "terms" });
    expect(startPlan("lectures", "user").secondary).toEqual({ label: "강의부터 보기", page: "lectures" });
    expect(startPlan("all", "user").primary).toEqual({ label: "학습 시작하기 →", page: "terms" });
    expect(startPlan("all", "user").secondary).toBeUndefined();
  });
  it("실습 위주 · 실습+개념: 실습부터, 작은 링크는 기본 용어부터 보기", () => {
    for (const s of ["practice", "practice_theory"] as const) {
      expect(startPlan(s, "user").primary).toEqual({ label: "실습부터 시작하기 →", page: "practice" });
      expect(startPlan(s, "user").secondary).toEqual({ label: "기본 용어부터 보기", page: "terms" });
    }
  });
  it("개념 위주: 기본 용어부터 시작하기", () => {
    expect(startPlan("theory", "user").primary).toEqual({ label: "기본 용어부터 시작하기 →", page: "terms" });
    expect(startPlan("theory", "user").secondary).toBeUndefined();
  });
  it("안내 문구: 입문 과정은 스킬을 말하지 않는다", () => {
    for (const s of STUDY_STYLES) {
      expect(startPlan(s, "user").helper).toBe("기본 용어부터 강의, 실습, 스킬까지 순서대로 안내해 드려요.");
      expect(startPlan(s, "beginner").helper).toBe("기본 용어부터 강의, 실습까지 순서대로 안내해 드려요.");
    }
  });
});

describe("예전 해시 → 새 주소", () => {
  it("탭 이름", () => {
    expect(legacyRedirect("#lectures", "user")).toEqual({ page: "lectures", hash: "" });
    expect(legacyRedirect("#roadmap", "user")).toEqual({ page: "lectures", hash: "" });
    expect(legacyRedirect("#practice", "user")).toEqual({ page: "practice", hash: "" });
    expect(legacyRedirect("#prep", "user")).toEqual({ page: "terms", hash: "" });
    expect(legacyRedirect("#skills", "user")).toEqual({ page: "skills", hash: "" });
  });
  it("입문 과정의 #skills는 실습으로", () => {
    expect(legacyRedirect("#skills", "beginner")).toEqual({ page: "practice", hash: "" });
  });
  it("앵커는 그대로 가져간다", () => {
    expect(legacyRedirect("#lecture-abc_1", "user")).toEqual({ page: "lectures", hash: "#lecture-abc_1" });
    expect(legacyRedirect("#step-2", "user")).toEqual({ page: "lectures", hash: "#step-2" });
    expect(legacyRedirect("#mission-xyz", "user")).toEqual({ page: "practice", hash: "#mission-xyz" });
    expect(legacyRedirect("#pcard-user-1", "user")).toEqual({ page: "practice", hash: "#pcard-user-1" });
    expect(legacyRedirect("#practice-group-3", "user")).toEqual({ page: "practice", hash: "#practice-group-3" });
    expect(legacyRedirect("#theory-llm", "user")).toEqual({ page: "terms", hash: "#theory-llm" });
    expect(legacyRedirect("#term-llm", "user")).toEqual({ page: "terms", hash: "#term-llm" });
  });
  it("없거나 모르는 해시는 그대로 둔다", () => {
    for (const h of ["", "#", "#foo", "#lecture-", "#constructor", "#__proto__", "#toString"]) expect(legacyRedirect(h, "user"), h).toBeNull();
  });
  it("해시 문자 인코딩: 앵커는 다시 인코딩해 안전하게", () => {
    expect(legacyRedirect("#lecture-%EA%B0%80", "user")).toEqual({ page: "lectures", hash: `#${encodeURIComponent("lecture-가")}` });
    expect(legacyRedirect("#lecture-%E0%A4%A", "user")).not.toBeNull(); // 잘못된 인코딩도 던지지 않는다
  });
});

describe("마지막으로 본 단계 기억", () => {
  it("진단마다 기억하고 최근 것이 앞에 온다", () => {
    let raw = rememberLastStep(null, "q1", "lectures");
    raw = rememberLastStep(raw, "q2", "practice");
    raw = rememberLastStep(raw, "q1", "terms");
    expect(lastStepFor(raw, "q1", "user")).toBe("terms");
    expect(lastStepFor(raw, "q2", "user")).toBe("practice");
    expect(lastStepFor(raw, "q3", "user")).toBeNull();
    expect(JSON.parse(raw).items.map((i: { key: string }) => i.key)).toEqual(["q1", "q2"]);
  });
  it("입문 과정에 없는 단계는 이어서 하지 않는다", () => {
    expect(lastStepFor(rememberLastStep(null, "q", "skills"), "q", "beginner")).toBeNull();
  });
  it("개수는 제한되고 망가진 값은 무시한다", () => {
    let raw: string | null = null;
    for (let i = 0; i < 30; i++) raw = rememberLastStep(raw, `q${i}`, "terms");
    expect(JSON.parse(raw!).items).toHaveLength(10);
    for (const bad of [null, "", "x", "{}", '{"version":2,"items":[]}', '{"version":1,"items":[{"key":1,"step":"terms"},{"key":"a","step":"nope"}]}']) {
      expect(lastStepFor(bad, "a", "user"), String(bad)).toBeNull();
    }
    expect(rememberLastStep("망가진", "a", "terms")).toContain('"a"');
  });
});

describe("학습 정리 문구", () => {
  it("모두 0이면 부드러운 안내", () => {
    expect(summarySub({ lectures: 0, practices: 0, terms: 0 })).toBe(SUMMARY_EMPTY_SUB);
    expect(SUMMARY_EMPTY_SUB).toBe("아직 시작 전이에요. 기본 용어부터 천천히 시작해 보세요.");
  });
  it("개수를 넣는다", () => {
    expect(summarySub({ lectures: 2, practices: 1, terms: 5 })).toBe("강의 2개, 실습 1개, 용어 5개를 익혔어요. 준비가 되면 다음 과정으로 넘어가 보세요.");
    expect(summarySub({ lectures: 0, practices: 0, terms: 1 })).toContain("용어 1개");
  });
  it("countIn은 중복을 한 번만 센다", () => {
    expect(countIn(["a", "a", "b", "c"], new Set(["a", "c", "z"]))).toBe(2);
  });
});

describe("용어집 돌아가기 경로에 /learn 허용", () => {
  it("단계 쪽 경로는 그대로", () => {
    for (const p of ["/learn/practice", `/learn/practice?${Q}`, `/learn/practice?${Q}#pcard-user-1`, "/learn/terms#term-llm", "/learn/summary"]) {
      expect(safeReturnPath(p), p).toBe(p);
    }
  });
  it("비슷한 이름이나 악의적인 값은 거절", () => {
    for (const p of ["/learner", "/learnx/practice", "/learn/../glossary", "//evil.com/learn", "/learn//evil.com", "https://evil.com/learn/practice"]) {
      expect(safeReturnPath(p), p).toBeNull();
    }
  });
  it("용어집 링크에 from으로 담긴다", () => {
    expect(glossaryHrefWithReturn("llm", "/learn/practice?l=user#pcard-a")).toBe("/glossary?from=%2Flearn%2Fpractice%3Fl%3Duser%23pcard-a#llm");
  });
});
