import Link from "next/link";
import { glossary, videos } from "@/components/catalog";
import { PracticeCardDeck, type PracticeDeckEntry } from "@/components/PracticeCardDeck";
import { ConceptCompare, PlanNotice } from "@/components/PracticeCardView";
import { StepShell } from "@/components/steps/StepChrome";
import { IconArrowRight, Slide } from "@/components/ui";
import { deckKey } from "@/lib/card-deck";
import type { SearchParamsRecord } from "@/lib/diagnosis-state";
import { cardStepEntries, conceptTermIds, defaultCategory } from "@/lib/practice-cards-ui";
import { learnHref } from "@/lib/step-flow";
import { lectureAnchorId } from "@/lib/theory";
import { LearnEmpty, learnMetadata, loadCourse, shellProps } from "../shared";

export const metadata = learnMetadata("practice");

/** ③ 실습: 이 과정의 실습 카드 덱(기본) ↔ 전체 목록. 순서 = 카드 순서(1→1단계, 2→2단계, 3·4→3단계) */
export default async function PracticePage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const data = loadCourse(await searchParams);
  if (!data) return <LearnEmpty />;
  const { course, diagnosis, query, levelLabel, courseCards, roadmap, roadmapVideos, byId, starterTerms, theoryConcepts } = data;
  const lecturesHref = learnHref("lectures", query);
  const termsHref = learnHref("terms", query);
  const practiceHubHref = `/practice?c=${course}`;
  const hasPrep = starterTerms.length > 0 || theoryConcepts.length > 0;
  const roadmapIds = new Set(roadmapVideos.map((v) => v.id));
  const videoById = new Map(videos.map((v) => [v.id, v]));

  const entries: PracticeDeckEntry[] = cardStepEntries(
    courseCards,
    roadmap.steps.map((st) => st.label),
  ).map((e, i, all) => ({
    ...e,
    lectures: e.card.relatedLectureIds
      .map((id) => videoById.get(id))
      .filter((v) => v !== undefined)
      .map((v) =>
        roadmapIds.has(v.id)
          ? { id: v.id, title: v.title, href: `${lecturesHref}#${lectureAnchorId(v.id)}` }
          : { id: v.id, title: v.title, href: v.url, external: true },
      ),
    terms: (e.card.termIds ?? []).flatMap((id) => {
      const t = byId[id];
      return t ? [{ id: t.id, term: t.term }] : [];
    }),
    next: all[i + 1] ? { id: all[i + 1].card.id, title: all[i + 1].card.title } : undefined,
  }));

  return (
    <StepShell page="practice" {...shellProps(data)}>
      <Slide tone="light" innerClassName="pb-4">
        {entries.length === 0 ? (
          <p className="mt-6 text-[15px] leading-relaxed text-fg-muted">이 과정의 실습 카드는 아직 준비 중이에요. 강의부터 시작해 보세요.</p>
        ) : (
          <>
            <PlanNotice className="mt-5" />
            {course === "user" && <ConceptCompare termIds={conceptTermIds(new Set(glossary.map((t) => t.id)))} className="mt-4" />}
            <PracticeCardDeck
              storageKey={deckKey("practice", data.resultHref)}
              entries={entries}
              courseLabel={levelLabel}
              defaultCategory={defaultCategory(diagnosis.domains)}
              hubHref={practiceHubHref}
              links={[
                { href: lecturesHref, label: "강의에서 관련 강의 보기" },
                ...(hasPrep ? [{ href: termsHref, label: "기본 용어에서 용어와 개념 읽기" }] : []),
              ]}
            />
          </>
        )}
        <div className="mt-8 border-t border-border pt-4">
          <p className="text-[14px] leading-relaxed text-fg-muted">다른 과정의 실습도 관심 분야와 사용하는 AI별로 골라 해 볼 수 있어요.</p>
          <Link
            href={practiceHubHref}
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[15px] font-semibold text-accent-ink"
            data-testid="practice-all-link"
          >
            실습으로 배우기
            <IconArrowRight size={16} strokeWidth={2} />
          </Link>
        </div>
      </Slide>
    </StepShell>
  );
}
