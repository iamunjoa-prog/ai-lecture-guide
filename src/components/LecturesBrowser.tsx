"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconArrowRight, LectureCard } from "@/components/ui";
import { COURSE_LABELS, COURSE_SHORT_LABELS, COURSES } from "@/lib/course";
import {
  DEFAULT_LECTURE_FILTER,
  filterLectures,
  groupLectures,
  isFiltered,
  lectureQuery,
  parseLectureFilter,
  type LectureFilter,
} from "@/lib/lectures-browse";
import { DOMAIN_LABELS, DOMAINS } from "@/lib/questions";
import { lectureAnchorId } from "@/lib/theory";
import type { Domain, Language, Level } from "@/types";
import { ChipRadioGroup, type ChipOption } from "./ChipRadioGroup";
import { SaveToggle } from "./saved/SaveToggle";
import { HASH_EVENT, useLocationHash } from "./use-location-hash";

/** 강의 모음 카드 한 장에 필요한 것 (서버에서 데이터로 만들어 넘긴다) */
export interface LectureBrowseItem {
  id: string;
  kind: "video" | "playlist";
  url: string;
  title: string;
  summary: string;
  takeaways: readonly string[];
  durationMin: number;
  language: Language;
  hasKoreanSubtitle: boolean;
  levels: Level[];
  domains: Domain[];
  thumbnailUrl?: string;
  instructor: { name: string; title: string; badge: string };
  terms: { id: string; term: string; short: string }[];
}

const COURSE_OPTIONS: ChipOption<Level | "all">[] = [
  { value: "all", label: "전체" },
  ...COURSES.map((c) => ({ value: c, label: COURSE_SHORT_LABELS[c] })),
];
const DOMAIN_OPTIONS: ChipOption<Domain | "all">[] = [
  { value: "all", label: "전체" },
  ...DOMAINS.map((d) => ({ value: d, label: DOMAIN_LABELS[d] })),
];
const LANG_OPTIONS: ChipOption<LectureFilter["lang"]>[] = [
  { value: "all", label: "전체" },
  { value: "ko", label: "한국어로 들을 수 있는 강의" },
];

/**
 * /lectures 강의 모음: 과정 · 분야 · 언어 필터(주소 `?c=&d=&lang=`와 맞춤, 바꿀 때마다 방문 기록) + 과정별 강의 카드.
 * 진단 없이 둘러보는 곳이라 '다 봤어요'(로드맵 진행)는 두지 않고 저장만 둔다.
 */
export function LecturesBrowser({ items, initialFilter }: { items: LectureBrowseItem[]; initialFilter: LectureFilter }) {
  const [filter, setFilterState] = useState<LectureFilter>(initialFilter);

  useEffect(() => {
    const onPop = () => setFilterState(parseLectureFilter(Object.fromEntries(new URLSearchParams(window.location.search))));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const update = (next: LectureFilter) => {
    setFilterState(next);
    window.history.pushState(null, "", `${window.location.pathname}${lectureQuery(next)}`);
    window.dispatchEvent(new Event(HASH_EVENT));
  };

  // #lecture-<id>가 가리키는 강의가 필터에 걸렸으면 필터를 풀어 보여 준다 (하이드레이션 중에는 hash가 "")
  const hash = useLocationHash();
  const hashId = hash.startsWith("#lecture-") ? decodeURIComponent(hash.slice("#lecture-".length)) : null;
  const filtered = filterLectures(items, filter);
  const unfiltered = Boolean(hashId && !filtered.some((v) => v.id === hashId) && items.some((v) => v.id === hashId));
  const effective = unfiltered ? DEFAULT_LECTURE_FILTER : filter;
  const shown = unfiltered ? items : filtered;
  const groups = groupLectures(shown, effective);
  useEffect(() => {
    if (!hashId) return;
    const el = document.getElementById(lectureAnchorId(hashId));
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.6) el.scrollIntoView({ block: "start" });
  }, [hashId]);

  return (
    <>
      <Link
        href="/diagnosis"
        className="group mb-7 flex items-center gap-3 rounded-xl border border-border px-4 py-3 transition-colors duration-200 hover:bg-surface-2"
        data-testid="lectures-diagnosis-banner"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] leading-snug text-fg-muted">나에게 맞는 순서로 보고 싶다면</span>
          <span className="mt-0.5 block text-[15px] font-semibold leading-snug text-accent-ink">나에게 맞는 학습 찾기</span>
        </span>
        <span aria-hidden="true" className="flex shrink-0 text-accent-ink transition-transform duration-200 group-hover:translate-x-0.5">
          <IconArrowRight size={18} strokeWidth={2} />
        </span>
      </Link>

      <div className="flex flex-col gap-4" data-testid="lecture-filters">
        <ChipRadioGroup label="과정" options={COURSE_OPTIONS} value={filter.course} onChange={(course) => update({ ...filter, course })} testId="filter-course" />
        <ChipRadioGroup label="분야" options={DOMAIN_OPTIONS} value={filter.domain} onChange={(domain) => update({ ...filter, domain })} testId="filter-domain" />
        <ChipRadioGroup label="언어" options={LANG_OPTIONS} value={filter.lang} onChange={(lang) => update({ ...filter, lang })} testId="filter-lang" />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-b border-border pb-2">
        <p className="text-[15px] font-semibold text-fg" role="status" aria-live="polite" data-testid="lectures-count">
          강의 <span className="tabular-nums">{shown.length}</span>개
        </p>
        {isFiltered(filter) && (
          <button
            type="button"
            onClick={() => update(DEFAULT_LECTURE_FILTER)}
            className="inline-flex min-h-11 items-center rounded-full px-2 text-[14px] font-medium text-accent-ink underline underline-offset-4"
            data-testid="filter-reset"
          >
            필터 초기화
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border px-5 py-8 text-center" data-testid="lectures-empty">
          <p className="text-[16px] font-semibold text-fg">조건에 맞는 강의가 아직 없어요</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-fg-muted">과정이나 분야를 바꿔 보거나 필터를 처음으로 돌려 보세요.</p>
          <button
            type="button"
            onClick={() => update(DEFAULT_LECTURE_FILTER)}
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-[14px] font-semibold text-ink-fg transition-colors duration-200 hover:bg-ink-hover"
          >
            전체 강의 보기
          </button>
        </div>
      ) : (
        <div data-testid="lectures-list">
          {groups.map((g) => (
            <section key={g.course} aria-labelledby={`lectures-${g.course}`} className="mt-7" data-testid="lecture-course-group" data-course={g.course}>
              <h2 id={`lectures-${g.course}`} className="flex items-baseline justify-between gap-3 text-[19px] font-bold tracking-[-0.02em] text-fg">
                {COURSE_LABELS[g.course]}
                <span className="text-[14px] font-medium text-fg-muted tabular-nums">{g.items.length}개</span>
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                {g.items.map((v) => (
                  <div key={v.id} id={lectureAnchorId(v.id)} className="scroll-mt-4" data-testid="lecture-item">
                    <LectureCard
                      instructorName={v.instructor.name}
                      instructorTitle={v.instructor.title}
                      instructorBadge={v.instructor.badge}
                      reason={v.summary}
                      plainReason
                      videoTitle={v.title}
                      durationMin={v.durationMin}
                      language={v.language}
                      hasKoreanSubtitle={v.hasKoreanSubtitle}
                      takeaways={v.takeaways}
                      url={v.url}
                      thumbnailUrl={v.thumbnailUrl}
                      kind={v.kind}
                      terms={v.terms.map((t) => ({ ...t, action: <SaveToggle kind="term" id={t.id} label={`용어 저장: ${t.term}`} /> }))}
                      headerAction={<SaveToggle kind="lecture" id={v.id} label={`강의 저장: ${v.title}`} />}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
