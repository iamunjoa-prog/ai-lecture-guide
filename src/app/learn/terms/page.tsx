import { PrepDeck } from "@/components/PrepDeck";
import { StarterTerms } from "@/components/StarterTerms";
import { TheorySection } from "@/components/TheorySection";
import { StepShell } from "@/components/steps/StepChrome";
import { Slide } from "@/components/ui";
import { instructors, videos } from "@/components/catalog";
import { deckKey } from "@/lib/card-deck";
import type { SearchParamsRecord } from "@/lib/diagnosis-state";
import { theoryHref } from "@/lib/glossary-tabs";
import { INITIAL_TERMS } from "@/lib/glossary";
import { learnHref } from "@/lib/step-flow";
import { isTheoryStyle } from "@/lib/study-style";
import { LearnEmpty, learnMetadata, loadCourse, shellProps } from "../shared";

export const metadata = learnMetadata("terms");

/** ① 기본 용어 익히기: 시작 전 용어 카드 + 3분 이론 (카드 덱 ↔ 전체 목록) */
export default async function TermsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const data = loadCourse(await searchParams);
  if (!data) return <LearnEmpty />;
  const { diagnosis, style, query, levelLabel, byId, starterTerms, theoryConcepts, roadmapVideos, courseCards } = data;
  const lecturesHref = learnHref("lectures", query);
  const practiceHref = learnHref("practice", query);
  const hasPrep = starterTerms.length > 0 || theoryConcepts.length > 0;
  const theoryFirst = isTheoryStyle(style);
  const glossaryHref = `/glossary?l=${diagnosis.level}`;

  const starterBlock = <StarterTerms terms={starterTerms} byId={byId} glossaryHref={glossaryHref} roadmapHref={null} />;
  const theoryBlock = (
    <TheorySection
      concepts={theoryConcepts}
      roadmapVideos={roadmapVideos}
      allVideos={videos}
      instructors={instructors}
      levelLabel={levelLabel}
      theoryHref={theoryHref({ level: diagnosis.level })}
      roadmapHref={lecturesHref}
      leading={theoryFirst}
    />
  );
  // 전체 목록: 개념이 주인공이면 3분 이론 먼저, 아니면 용어 먼저. '이번 주 개념'은 덱의 첫 안 읽은 개념 카드가 맡는다
  const list = theoryFirst ? (
    <>
      {theoryBlock}
      {starterBlock}
    </>
  ) : (
    <>
      {starterBlock}
      {theoryBlock}
    </>
  );

  return (
    <StepShell page="terms" {...shellProps(data)}>
      {hasPrep ? (
        <PrepDeck
          storageKey={deckKey("prep", data.resultHref)}
          style={style}
          concepts={theoryConcepts}
          terms={starterTerms.slice(0, INITIAL_TERMS)}
          weeklyConcept={theoryFirst}
          glossaryHref={glossaryHref}
          theoryHref={theoryHref({ level: diagnosis.level })}
          links={[
            ...(courseCards.length > 0 ? [{ href: practiceHref, label: "실습에서 직접 해 보기" }] : []),
            { href: lecturesHref, label: "강의에서 강의 보기" },
          ]}
          list={list}
        />
      ) : (
        <Slide tone="light" innerClassName="py-12">
          <p className="text-[15px] leading-relaxed text-fg-muted">이 진단에는 미리 볼 용어와 개념이 따로 없어요. 강의부터 시작해 보세요.</p>
        </Slide>
      )}
    </StepShell>
  );
}
