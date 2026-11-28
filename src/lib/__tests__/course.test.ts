import { describe, expect, it } from "vitest";
import {
  buildCourseMap,
  completionDateLabel,
  completionHref,
  completionShareText,
  completionSummaryLine,
  COURSE_LABELS,
  courseHref,
  courseNodeName,
  COURSES,
  isCourse,
  nextCourse,
  recommendHint,
  stepIndexForOrder,
} from "../course";
import { decodeDiagnosis } from "../diagnosis-state";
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
