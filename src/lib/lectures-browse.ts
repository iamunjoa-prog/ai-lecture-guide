/**
 * /lectures 강의 모음 (진단 없이 둘러보기): 필터 · 주소 · 과정별 묶음.
 *
 * - 과정(`?c=`): 강의 `levels`에 그 과정이 있으면 보인다
 * - 분야(`?d=`): 강의 `domains`에 그 분야가 있으면 보인다
 * - 언어(`?lang=ko`): 한국어 강의이거나 한국어 자막이 있는 강의
 * - 묶음: 과정을 고르면 그 과정 한 묶음, 전체면 강의의 가장 낮은 과정에 한 번만 (같은 강의가 두 번 나오지 않는다)
 */
import type { Domain, Level, Video } from "../types";
import { COURSES, isCourse } from "./course";
import { isDomain } from "./questions";

export interface LectureFilter {
  course: Level | "all";
  domain: Domain | "all";
  lang: "all" | "ko";
}

export const DEFAULT_LECTURE_FILTER: LectureFilter = { course: "all", domain: "all", lang: "all" };

type Param = string | string[] | undefined;
const first = (v: Param) => (Array.isArray(v) ? v[0] : v);

/** 주소 쿼리 → 필터 (모르는 값은 전체. 예전 습관대로 `?l=`도 과정으로 읽는다) */
export function parseLectureFilter(params: Record<string, Param>): LectureFilter {
  const c = first(params.c) ?? first(params.l);
  const d = first(params.d);
  const lang = first(params.lang);
  return {
    course: isCourse(c) ? c : "all",
    domain: isDomain(d) ? d : "all",
    lang: lang === "ko" ? "ko" : "all",
  };
}

export function lectureQuery(f: LectureFilter): string {
  const q = new URLSearchParams();
  if (f.course !== "all") q.set("c", f.course);
  if (f.domain !== "all") q.set("d", f.domain);
  if (f.lang !== "all") q.set("lang", f.lang);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const isFiltered = (f: LectureFilter) => f.course !== "all" || f.domain !== "all" || f.lang !== "all";

/** 한국어로 들을 수 있는 강의 (한국어 강의 또는 한국어 자막) */
export const isKoreanFriendly = (v: Pick<Video, "language" | "hasKoreanSubtitle">) => v.language === "ko" || v.hasKoreanSubtitle;

export function filterLectures<T extends Pick<Video, "levels" | "domains" | "language" | "hasKoreanSubtitle">>(
  videos: readonly T[],
  f: LectureFilter,
): T[] {
  return videos.filter(
    (v) =>
      (f.course === "all" || v.levels.includes(f.course)) &&
      (f.domain === "all" || v.domains.includes(f.domain)) &&
      (f.lang === "all" || isKoreanFriendly(v)),
  );
}

/** 강의의 가장 낮은 과정 (levels가 비었으면 입문) */
export function lowestCourse(v: Pick<Video, "levels">): Level {
  return COURSES.find((c) => v.levels.includes(c)) ?? COURSES[0];
}

export interface LectureGroup<T> {
  course: Level;
  items: T[];
}

/** 과정별 묶음 (입문 → 심화, 빈 묶음은 뺀다). 묶음 안은 데이터 순서 */
export function groupLectures<T extends Pick<Video, "levels">>(videos: readonly T[], f: LectureFilter): LectureGroup<T>[] {
  return COURSES.map((course) => ({
    course,
    items: videos.filter((v) => (f.course === "all" ? lowestCourse(v) === course : f.course === course)),
  })).filter((g) => g.items.length > 0);
}
