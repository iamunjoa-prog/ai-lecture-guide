"use client";

import { useEffect, useState } from "react";
import { COURSE_LABELS, COURSES } from "@/lib/course";
import {
  APP_GROUPS,
  APP_LABELS,
  CATEGORY_LABELS,
  DEFAULT_HUB_FILTER,
  filterHubCards,
  hubQuery,
  LIFE_CATEGORIES,
  parseHubFilter,
  PRACTICE_APPS,
  rememberApp,
  stepHeading,
  STEP_INFO,
  type HubFilter,
} from "@/lib/practice-cards-ui";
import type { Level, LifeCategory, PracticeApp, PracticeCard } from "@/types";
import { ChipRadioGroup, type ChipOption } from "./ChipRadioGroup";
import { ConceptCompare, PlanNotice, PracticeCardItem, type PracticeCardLecture, type PracticeCardTerm } from "./PracticeCardView";
import { updatePracticePrefs } from "./use-practice-prefs";
import { HASH_EVENT, useLocationHash } from "./use-location-hash";

export interface PracticeHubItem {
  card: PracticeCard;
  lectures: PracticeCardLecture[];
  terms?: PracticeCardTerm[];
  next?: { id: string; title: string };
}

const COURSE_OPTIONS: ChipOption<Level | "all">[] = [
  { value: "all", label: "전체" },
  ...COURSES.map((c) => ({ value: c, label: COURSE_LABELS[c] })),
];
const CATEGORY_OPTIONS: ChipOption<LifeCategory | "all">[] = [
  { value: "all", label: "전체" },
  ...LIFE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] })),
];
// 일반 AI 서비스(전체 · ChatGPT · Claude · Gemini) / 개발 및 코딩 도구(심화 학습용) 두 묶음 (PRACTICE_APPS 순서와 같다)
const APP_OPTIONS: ChipOption<PracticeApp | "all">[] = APP_GROUPS.flatMap((g) => [
  ...(g.hasAll ? [{ value: "all" as const, label: "전체", group: g.label }] : []),
  ...g.apps.filter((a) => PRACTICE_APPS.includes(a)).map((a) => ({ value: a, label: APP_LABELS[a], group: g.label })),
]);

/**
 * /practice 실습 모음: 학습 단계 · 관심 분야 · 사용하는 AI 필터(주소 `?c=&cat=&app=`와 맞춤) + 과정별 카드 목록(접힘).
 * 생활 분야·앱을 고르면 카드 안 예시·가는 길도 그 분야·앱으로 바뀐다(모든 카드에 함께 기억).
 */
export function PracticeHub({
  items,
  initialFilter,
  conceptTermIds = {},
}: {
  items: PracticeHubItem[];
  initialFilter: HubFilter;
  /** 메모리 · 프로젝트 · 스킬 비교의 용어집 링크 (용어집에 있는 것만) */
  conceptTermIds?: Partial<Record<"memory" | "project" | "skill", string>>;
}) {
  const [filter, setFilterState] = useState<HubFilter>(initialFilter);

  useEffect(() => {
    const onPop = () => setFilterState(parseHubFilter(Object.fromEntries(new URLSearchParams(window.location.search))));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const update = (next: HubFilter) => {
    setFilterState(next);
    if (next.category !== "all") {
      const category = next.category;
      updatePracticePrefs((p) => ({ ...p, category }));
    }
    if (next.app !== "all") {
      const app = next.app;
      updatePracticePrefs((p) => rememberApp(p, app));
    }
    window.history.pushState(null, "", `${window.location.pathname}${hubQuery(next)}`);
    window.dispatchEvent(new Event(HASH_EVENT));
  };

  // #pcard-<id>가 가리키는 카드가 필터에 걸렸으면 필터를 풀어 보여 준다 (하이드레이션 중에는 hash가 "")
  const hash = useLocationHash();
  const hashId = hash.startsWith("#pcard-") ? decodeURIComponent(hash.slice("#pcard-".length)) : null;
  const filtered = filterHubCards(items, filter);
  const shown = hashId && !filtered.some((it) => it.card.id === hashId) && items.some((it) => it.card.id === hashId) ? [...items] : filtered;
  useEffect(() => {
    if (!hashId) return;
    const el = document.getElementById(`pcard-${hashId}`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.6) el.scrollIntoView({ block: "start" });
  }, [hashId]);
  const groups = COURSES.map((c) => ({ course: c, items: shown.filter((it) => it.card.course === c) })).filter((g) => g.items.length > 0);

  return (
    <>
      <PlanNotice className="mb-6" />
      <div className="flex flex-col gap-4" data-testid="practice-filters">
        <ChipRadioGroup label="학습 단계" options={COURSE_OPTIONS} value={filter.course} onChange={(course) => update({ ...filter, course })} testId="filter-course" />
        <ChipRadioGroup
          label="관심 분야"
          options={CATEGORY_OPTIONS}
          value={filter.category}
          onChange={(category) => update({ ...filter, category })}
          testId="filter-category"
        />
        <ChipRadioGroup label="사용하는 AI" options={APP_OPTIONS} value={filter.app} onChange={(app) => update({ ...filter, app })} testId="filter-app" />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-b border-border pb-2">
        <p className="text-[15px] font-semibold text-fg" role="status" aria-live="polite" data-testid="practice-count">
          실습 <span className="tabular-nums">{shown.length}</span>개
        </p>
        {(filter.course !== "all" || filter.category !== "all" || filter.app !== "all") && (
          <button
            type="button"
            onClick={() => update(DEFAULT_HUB_FILTER)}
            className="inline-flex min-h-11 items-center rounded-full px-2 text-[14px] font-medium text-accent-ink underline underline-offset-4"
            data-testid="filter-reset"
          >
            필터 초기화
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border px-5 py-8 text-center" data-testid="practice-empty">
          <p className="text-[16px] font-semibold text-fg">조건에 맞는 실습이 아직 없어요</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-fg-muted">학습 단계나 사용하는 AI를 바꿔 보거나 필터를 처음으로 돌려 보세요.</p>
          <button
            type="button"
            onClick={() => update(DEFAULT_HUB_FILTER)}
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-[14px] font-semibold text-ink-fg transition-colors duration-200 hover:bg-ink-hover"
          >
            전체 실습 보기
          </button>
        </div>
      ) : (
        <div data-testid="practice-list">
          {groups.map((g) => (
            <section key={g.course} aria-labelledby={`hub-${g.course}`} className="mt-8" data-testid="practice-course-group" data-course={g.course}>
              <h2 id={`hub-${g.course}`} className="text-[19px] font-bold tracking-[-0.02em] text-fg" data-testid="step-heading">
                {stepHeading(g.course, COURSES.indexOf(g.course))}
              </h2>
              <p className="mt-1 text-[14px] leading-relaxed text-fg-muted" data-testid="step-description">
                {STEP_INFO[g.course].description}
              </p>
              {g.course === "user" && <ConceptCompare termIds={conceptTermIds} className="mt-4" />}
              <div className="mt-3 flex flex-col gap-3">
                {g.items.map((it) => (
                  <PracticeCardItem
                    key={it.card.id}
                    card={it.card}
                    courseLabel={COURSE_LABELS[it.card.course]}
                    defaultCategory={filter.category !== "all" ? filter.category : "work"}
                    lectures={it.lectures}
                    terms={it.terms}
                    next={it.next}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
