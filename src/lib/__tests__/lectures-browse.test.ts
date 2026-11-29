import { describe, expect, it } from "vitest";
import videosJson from "../../../data/videos.json";
import {
  DEFAULT_LECTURE_FILTER,
  filterLectures,
  groupLectures,
  isFiltered,
  isKoreanFriendly,
  lectureQuery,
  lowestCourse,
  parseLectureFilter,
} from "../lectures-browse";
import { COURSES } from "../course";
import type { Video } from "../../types";

const videos = videosJson as unknown as Video[];

describe("강의 모음 필터 주소", () => {
  it("모르는 값은 전체, 예전 ?l=도 과정으로", () => {
    expect(parseLectureFilter({})).toEqual(DEFAULT_LECTURE_FILTER);
    expect(parseLectureFilter({ c: "wizard", d: "cooking", lang: "en" })).toEqual(DEFAULT_LECTURE_FILTER);
    expect(parseLectureFilter({ l: "user" }).course).toBe("user");
    expect(parseLectureFilter({ c: ["developer", "user"], d: "creative", lang: "ko" })).toEqual({ course: "developer", domain: "creative", lang: "ko" });
  });

  it("필터 ↔ 쿼리가 왕복한다", () => {
    expect(lectureQuery(DEFAULT_LECTURE_FILTER)).toBe("");
    const f = { course: "practitioner", domain: "data", lang: "ko" } as const;
    const q = lectureQuery(f);
    expect(q).toBe("?c=practitioner&d=data&lang=ko");
    expect(parseLectureFilter(Object.fromEntries(new URLSearchParams(q)))).toEqual(f);
    expect(isFiltered(DEFAULT_LECTURE_FILTER)).toBe(false);
    expect(isFiltered(f)).toBe(true);
  });
});

describe("강의 모음 목록", () => {
  it("전체면 모든 강의가 가장 낮은 과정에 한 번씩, 입문 → 심화 순서", () => {
    const groups = groupLectures(filterLectures(videos, DEFAULT_LECTURE_FILTER), DEFAULT_LECTURE_FILTER);
    const ids = groups.flatMap((g) => g.items.map((v) => v.id));
    expect(ids).toHaveLength(videos.length);
    expect(new Set(ids).size).toBe(videos.length);
    expect(groups.map((g) => COURSES.indexOf(g.course))).toEqual([...groups.map((g) => COURSES.indexOf(g.course))].sort((a, b) => a - b));
    for (const g of groups) for (const v of g.items) expect(lowestCourse(v)).toBe(g.course);
  });

  it("과정을 고르면 그 과정에 맞는 강의가 모두 한 묶음으로", () => {
    const f = { ...DEFAULT_LECTURE_FILTER, course: "user" as const };
    const shown = filterLectures(videos, f);
    expect(shown.length).toBe(videos.filter((v) => v.levels.includes("user")).length);
    const groups = groupLectures(shown, f);
    expect(groups).toHaveLength(1);
    expect(groups[0].course).toBe("user");
  });

  it("분야 · 언어 필터는 함께 쓴다", () => {
    const f = { course: "all", domain: "creative", lang: "ko" } as const;
    const shown = filterLectures(videos, f);
    for (const v of shown) {
      expect(v.domains).toContain("creative");
      expect(isKoreanFriendly(v)).toBe(true);
    }
    expect(shown.length).toBe(videos.filter((v) => v.domains.includes("creative") && (v.language === "ko" || v.hasKoreanSubtitle)).length);
  });
});
