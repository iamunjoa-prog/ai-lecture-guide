import { describe, expect, it } from "vitest";
import {
  adoptCourse,
  buildCourseMap,
  completionDateLabel,
  completionHref,
  completionShareText,
  completionSummaryLine,
  COURSE_LABELS,
  courseHref,
  courseNodeName,
  courseNodeTag,
  COURSES,
  currentCourseLine,
  isCourse,
  nextCourse,
  recommendHint,
  stepIndexForOrder,
} from "../course";
import { decodeDiagnosis, markFreshResult, takeFreshResult } from "../diagnosis-state";
import type { DiagnosisResult, Level } from "../../types";

const d: DiagnosisResult = { level: "user", domains: ["marketing"], goals: ["use_tools", "understand"], preferKorean: true, studyStyle: "practice" };

describe("과정 = 수준", () => {
  it("네 과정, 이름, 다음 과정", () => {
    expect(COURSES).toEqual(["beginner", "user", "practitioner", "developer"]);
    expect(COURSES.map((c) => COURSE_LABELS[c])).toEqual(["입문 과정", "활용 과정", "실무 과정", "심화 과정"]);
    expect(COURSES.map(nextCourse)).toEqual(["user", "practitioner", "developer", null]);
    expect(isCourse("developer")).toBe(true);
    expect(isCourse("expert")).toBe(false);
  });
  it("과정 주소: 같은 분야·목표·공부 방법·언어로 l=만 바꾼다 (예전 l=developer 링크 = 심화 과정)", () => {
    const href = courseHref(d, "developer");
    expect(href.startsWith("/result?")).toBe(true);
    expect(decodeDiagnosis(href.slice(href.indexOf("?")))).toEqual({ ...d, level: "developer" });
  });
});

describe("과정 지도", () => {
  const hrefFor = (c: Level) => `/result?l=${c}`;
  it("모든 과정이 열려 있다(잠금 없음): 지금 · 수료 · 다음 과정 추천만 표시", () => {
    const map = buildCourseMap("user", new Set(["beginner"]), hrefFor);
    expect(map.map((n) => [n.short, n.current, n.done, n.recommended, n.href])).toEqual([
      ["입문", false, true, false, "/result?l=beginner"],
      ["활용", true, false, false, "/result?l=user"],
      ["실무", false, false, true, "/result?l=practitioner"],
      ["심화", false, false, false, "/result?l=developer"],
    ]);
  });
  it("심화 과정에는 다음 추천이 없다", () => {
    expect(buildCourseMap("developer", new Set(), hrefFor).some((n) => n.recommended)).toBe(false);
  });
  it("추천 문구와 접근 가능한 이름", () => {
    expect(recommendHint(false)).toBe("지금 과정을 마치면 추천해요");
    expect(recommendHint(true)).toBe("다음으로 추천해요");
    const map = buildCourseMap("beginner", new Set(["beginner"]), hrefFor);
    expect(courseNodeName(map[0], true)).toBe("입문 과정, 지금 과정, 수료");
    expect(courseNodeName(map[1], true)).toBe("활용 과정, 다음으로 추천해요");
    expect(courseNodeName(map[3], true)).toBe("심화 과정");
  });
  it("다른 과정을 미리 보면: 지금 과정은 '지금', 보는 과정은 '보는 중' (추천은 지금 과정 기준)", () => {
    const map = buildCourseMap("user", new Set(), hrefFor, "developer");
    expect(map.map((n) => [n.short, n.current, n.viewing, courseNodeTag(n)])).toEqual([
      ["입문", false, false, "\u00a0"],
      ["활용", true, false, "지금"],
      ["실무", false, false, "추천"],
      ["심화", false, true, "보는 중"],
    ]);
    expect(courseNodeName(map[1], false)).toBe("활용 과정, 지금 과정");
    expect(courseNodeName(map[3], false)).toBe("심화 과정, 보는 중");
    // 보는 과정 = 지금 과정이면 '지금'만
    const same = buildCourseMap("user", new Set(), hrefFor);
    expect(same.filter((n) => n.viewing).map((n) => n.course)).toEqual(["user"]);
    expect(courseNodeTag(same[1])).toBe("지금");
    expect(currentCourseLine("user")).toBe("지금 과정은 활용 과정이에요");
  });
});

describe("지금 과정이 바뀌는 때 (adoptCourse)", () => {
  it("과정 지도로 다른 과정을 여는 미리 보기는 지금 과정을 바꾸지 않는다", () => {
    expect(adoptCourse("user", "developer", false)).toBeNull();
    expect(adoptCourse("user", "user", false)).toBeNull();
  });
  it("방금 마친 진단의 결과면 진단이 정한 과정으로 바꾼다", () => {
    expect(adoptCourse("practitioner", "beginner", true)).toBe("beginner");
    expect(adoptCourse("beginner", "beginner", true)).toBeNull();
  });
  it("아직 지금 과정이 없으면 보는 과정을 지금 과정으로", () => {
    expect(adoptCourse(undefined, "practitioner", false)).toBe("practitioner");
    expect(adoptCourse(undefined, "expert" as never, true)).toBeNull();
  });
  it("진단 표시는 같은 결과 주소에서 한 번만 맞는다", () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    markFreshResult("/result?l=user&d=&g=understand&ko=1&s=all", storage);
    expect(takeFreshResult("/result?l=developer&d=&g=understand&ko=1&s=all", storage)).toBe(false);
    expect(takeFreshResult("/result?l=user&d=&g=understand&ko=1&s=all", storage)).toBe(true);
    expect(takeFreshResult("/result?l=user&d=&g=understand&ko=1&s=all", storage)).toBe(false);
    expect(takeFreshResult("/x", null)).toBe(false);
  });
});

describe("실습 카드 순서 → 로드맵 단계", () => {
  it("1→1단계, 2→2단계, 3·4→3단계", () => {
    expect([1, 2, 3, 4].map((o) => stepIndexForOrder(o, 3))).toEqual([0, 1, 2, 2]);
  });
  it("단계가 모자라면 마지막 단계, 이상한 값은 1단계", () => {
    expect([1, 2, 3, 4].map((o) => stepIndexForOrder(o, 2))).toEqual([0, 1, 1, 1]);
    expect(stepIndexForOrder(3, 1)).toBe(0);
    expect(stepIndexForOrder(0, 3)).toBe(0);
    expect(stepIndexForOrder(Number.NaN, 3)).toBe(0);
    expect(stepIndexForOrder(2, 0)).toBe(0);
  });
});

describe("수료 카드 문구", () => {
  it("요약 · 날짜 · 공유 · 주소", () => {
    expect(completionSummaryLine({ lectures: 3, practices: 2, concepts: 1 })).toBe("강의 3개 · 실습 2개 · 개념 1개");
    expect(completionSummaryLine({ lectures: 1, practices: 1, concepts: 0 })).toBe("강의 1개 · 실습 1개");
    expect(completionDateLabel("2026-11-28T03:00:00.000Z")).toMatch(/^2026\. 11\. 2[89]\.$/);
    expect(completionDateLabel("x")).toBe("");
    expect(completionShareText("user")).toBe("AI 강의 길잡이에서 활용 과정을 마쳤어요.");
    expect(completionHref("practitioner")).toBe("/complete?c=practitioner");
  });
});
