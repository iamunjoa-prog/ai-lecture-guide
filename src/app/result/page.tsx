import type { Metadata } from "next";
import Link from "next/link";
import { AppShell, cn, IconArrowRight, LectureCard, ResultHero, Slide, type ResultHeroChipGroup } from "@/components/ui";
import { AdSlot } from "@/components/ads/AdSlot";
import { AffiliateBlock } from "@/components/AffiliateBlock";
import { CriteriaSheet } from "@/components/CriteriaSheet";
import { ResultHeroActions } from "@/components/ResultHeroActions";
import { LearningJourney } from "@/components/LearningJourney";
import { ResultEmptyState } from "@/components/ResultEmptyState";
import { StarterTerms } from "@/components/StarterTerms";
import { ResultTabs, type ResultTab } from "@/components/ResultTabs";
import { TheorySection } from "@/components/TheorySection";
import { PracticeCardDeck, type PracticeDeckEntry } from "@/components/PracticeCardDeck";
import { ConceptCompare, PlanNotice } from "@/components/PracticeCardView";
import { PrepDeck } from "@/components/PrepDeck";
import { CourseMap } from "@/components/CourseMap";
import { AdoptCurrentCourse, CoursePreviewNote, ResultEyebrow } from "@/components/CurrentCourse";
import { deckKey } from "@/lib/card-deck";
import { credentialBadge, glossary, instructors, practiceCards, skills, theory, thumbnailFor, videos } from "@/components/catalog";
import { SkillsSection } from "@/components/SkillsSection";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { LectureDoneToggle, SaveToggle } from "@/components/saved/SaveToggle";
import { RememberDiagnosis } from "@/components/saved/RememberDiagnosis";
import { decodeDiagnosis, diagnosisHref, type SearchParamsRecord } from "@/lib/diagnosis-state";
import { cardsForCourse, cardStepEntries, conceptTermIds, defaultCategory, practiceCardAnchorId } from "@/lib/practice-cards-ui";
import { COURSE_LABELS, COURSES, courseHref, nextCourse } from "@/lib/course";
import { indexVideos, selectSkills } from "@/lib/skills";
import { DOMAIN_LABELS, GOAL_LABELS, STUDY_STYLE_LABELS } from "@/lib/questions";
import { isTheoryStyle, prepTabLabel, styleLine, tabOrder, theoryCountFor, type ResultTabKey } from "@/lib/study-style";
import { buildConclusion } from "@/lib/conclusion";
import { glossaryById, INITIAL_TERMS, selectStarterTerms, termsForVideo } from "@/lib/glossary";
import { selectAffiliate, type AffiliateItem } from "@/lib/affiliate";
import affiliateJson from "@data/affiliate.json";
import { buildRoadmap } from "@/lib/recommend";
import { findCoverageGaps } from "@/lib/coverage";
import { lectureAnchorId, selectTheory } from "@/lib/theory";
import { theoryHref } from "@/lib/glossary-tabs";
import { journeyInputs, STEP_SUMMARIES, stepAnchorId, summaryLine } from "@/lib/journey";
import type { Level } from "@/types";

export const metadata: Metadata = {
  title: "맞춤 학습 로드맵",
  // 진단 결과마다 주소가 달라 검색에 노출할 필요가 없다
  robots: { index: false, follow: true },
};

export default async function ResultPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const diagnosis = decodeDiagnosis(await searchParams);

  if (!diagnosis) {
    return (
      <AppShell>
        <ResultEmptyState />
      </AppShell>
    );
  }

  const style = diagnosis.studyStyle;
  const course = diagnosis.level;
  // 이 과정의 실습 2.0 카드 (순서대로). 강의와 분리되어 있고, 관련 강의는 '더 알고 싶다면'에만 잇는다
  const courseCards = cardsForCourse(practiceCards, course);
  // 실습 위주 공부 방법의 동점 정리: 이 과정 실습 카드의 관련 강의 먼저
  const easyPracticeIds = new Set(courseCards.flatMap((c) => c.relatedLectureIds));
  const roadmap = buildRoadmap(diagnosis, videos, instructors, { easyPracticeIds });
  const coverageGaps = findCoverageGaps(diagnosis, videos);
  const levelLabel = COURSE_LABELS[course];
  const byId = glossaryById(glossary);
  const roadmapVideos = roadmap.steps.flatMap((st) => st.items.map((it) => it.video));
  const starterTerms = selectStarterTerms(diagnosis, glossary, roadmapVideos);
  const theoryConcepts = selectTheory(diagnosis, theory, theoryCountFor(style));

  const affiliateItems = selectAffiliate(diagnosis, affiliateJson as unknown as AffiliateItem[], 2);

  const chipGroups: ResultHeroChipGroup[] = [
    { label: "과정", chips: [{ label: levelLabel }] },
    {
      label: "분야",
      chips:
        diagnosis.domains.length > 0 ? diagnosis.domains.map((d) => ({ label: DOMAIN_LABELS[d] })) : [{ label: "분야 미정" }],
    },
    // 목표는 고른 순서(우선순위)대로 하나씩. 목표가 여럿이면 첫 목표에 '1순위'
    {
      label: "목표",
      chips: diagnosis.goals.map((g, i) => ({
        label: GOAL_LABELS[g],
        badge: i === 0 && diagnosis.goals.length > 1 ? "1순위" : undefined,
      })),
    },
  ];
  chipGroups.push({ label: "공부 방법", chips: [{ label: STUDY_STYLE_LABELS[style] }] });
  if (diagnosis.preferKorean) chipGroups.push({ label: "언어", chips: [{ label: "한국어 우선" }] });
  const conclusion = buildConclusion(diagnosis);

  const resultHref = diagnosisHref(diagnosis);

  // 요즘 주목받는 AI 스킬: 입문 과정에는 보여 주지 않는다 (기본 용어·개념·강의·실습에 집중)
  const isBeginner = course === "beginner";
  const pickedSkills = isBeginner ? [] : selectSkills(diagnosis, skills);
  const showSkills = pickedSkills.length > 0;
  const roadmapIds = new Set(roadmapVideos.map((v) => v.id));
  const hasPrep = starterTerms.length > 0 || theoryConcepts.length > 0;

  // 내 학습 여정: 1단계 용어 = 준비 탭에서 처음 보이는 시작 전 용어. 실습 카드·개념은 순서로 단계에 놓는다
  const journeySteps = journeyInputs(
    roadmap.steps,
    courseCards,
    starterTerms.slice(0, INITIAL_TERMS).map((t) => t.id),
    theoryConcepts.map((c) => c.id),
  );
  const next = nextCourse(course);
  const courseHrefs = Object.fromEntries(COURSES.map((c) => [c, courseHref(diagnosis, c)])) as Record<Level, string>;
  const titles: Record<string, string> = Object.fromEntries([
    ...courseCards.map((c) => [c.id, c.title] as const),
    ...roadmapVideos.map((v) => [v.id, v.title] as const),
  ]);

  // 탭 순서·기본 탭·여정 위치는 공부 방법이 정한다 (lib/study-style.ts). 과정 지도는 첫 탭 맨 위
  const order = tabOrder(style, false);
  const journeyHome: ResultTabKey = roadmap.steps.length === 0 ? "lectures" : order[0];
  const courseMap = <CourseMap course={course} hrefs={courseHrefs} />;
  const journey =
    roadmap.steps.length > 0 ? (
      <LearningJourney
        course={course}
        steps={journeySteps}
        studyStyle={style}
        resultHref={resultHref}
        nextHref={next ? courseHrefs[next] : undefined}
        titles={titles}
      />
    ) : null;
  const practiceHubHref = `/practice?c=${course}`;

  const lecturesPanel = (
    <Slide tone="light" id="roadmap" className="scroll-mt-16" innerClassName="pb-10">
      {journeyHome === "lectures" && courseMap}
      {roadmap.steps.length === 0 ? (
        <p className="mt-6 rounded-xl border border-border p-6 text-center text-fg-muted">
          아직 꼭 맞는 강의를 찾지 못했습니다. 다른 분야나 목표로 다시 진단해 보세요.
        </p>
      ) : (
        <>
          {journeyHome === "lectures" && journey}
          {coverageGaps.length > 0 && (
            <p
              data-testid="coverage-note"
              className="mt-5 rounded-xl border border-border bg-surface-2 px-4 py-3 text-[14px] leading-relaxed text-fg-muted"
            >
              <span className="font-semibold text-fg">비고</span> ·{" "}
              {coverageGaps
                .map((g) => `‘${DOMAIN_LABELS[g.domain]} × ${GOAL_LABELS[g.goal]}’`)
                .join(", ")}
              에 맞는 {levelLabel}용 공식 강의는 아직 찾지 못했어요. 가장 가까운 강의로 채웠고, 검증된
              강의를 찾는 대로 추가할게요.
            </p>
          )}
          <ol aria-label="단계별 강의" data-testid="roadmap-steps">
            {roadmap.steps.map((step, i) => (
              <li
                key={step.label}
                id={stepAnchorId(i + 1)}
                aria-labelledby={`step-title-${i + 1}`}
                className={cn("scroll-mt-20 pt-7", i > 0 && "mt-5 border-t border-border")}
                data-testid="roadmap-step"
              >
                <h2 id={`step-title-${i + 1}`} className="text-[19px] font-bold tracking-[-0.02em] text-fg">
                  {i + 1}단계 · {step.label}
                </h2>
                {STEP_SUMMARIES[step.label] && (
                  <p className="mt-0.5 text-[14px] leading-relaxed text-fg-muted">{STEP_SUMMARIES[step.label]}</p>
                )}
                <div className="mt-4 flex flex-col gap-4">
                  {step.items.map(({ video, instructor, reason }, idx) => {
                    const card = courseCards.find((c) => c.relatedLectureIds.includes(video.id));
                    return (
                      <div key={video.id} id={lectureAnchorId(video.id)} className="scroll-mt-20">
                        <LectureCard
                          instructorName={instructor.name}
                          instructorTitle={instructor.title}
                          instructorBadge={credentialBadge(instructor)}
                          reason={reason}
                          videoTitle={video.title}
                          durationMin={video.durationMin}
                          language={video.language}
                          hasKoreanSubtitle={video.hasKoreanSubtitle}
                          takeaways={video.takeaways}
                          url={video.url}
                          thumbnailUrl={thumbnailFor(video)}
                          kind={video.kind}
                          fullReason={idx === 0}
                          startHere={i === 0 && idx === 0}
                          terms={termsForVideo(video, byId).map(({ id, term, short }) => ({
                            id,
                            term,
                            short,
                            action: <SaveToggle kind="term" id={id} label={`용어 저장: ${term}`} />,
                          }))}
                          headerAction={<SaveToggle kind="lecture" id={video.id} label={`강의 저장: ${video.title}`} />}
                          actions={
                            <>
                              <LectureDoneToggle videoId={video.id} title={video.title} />
                              {card && (
                                <a
                                  href={`#${practiceCardAnchorId(card.id)}`}
                                  aria-label={`실습하기: ${card.title}`}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[14px] font-semibold text-accent-ink"
                                  data-testid="lecture-practice-link"
                                >
                                  실습하기
                                  <IconArrowRight size={15} strokeWidth={2} />
                                </a>
                              )}
                            </>
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          {/* 광고·제휴는 마지막 강의 카드 아래, 선별 기준 안내 위에만 둔다 */}
          <AdSlot placement="result-bottom" />
          <AffiliateBlock items={affiliateItems} />
        </>
      )}

      <section className="mt-8 rounded-xl bg-surface-2 px-6 py-6">
        <p className="eyebrow text-fg-muted">Selection</p>
        <p className="mt-2 text-[15px] leading-relaxed text-fg">
          AI 기업 창업자·핵심 연구자·대학 교수·AI 기업 공식 채널의 유튜브 강의만 선별했습니다. 모든 링크는 직접 확인했습니다.
        </p>
        <CriteriaSheet className="mt-2" />
      </section>
      <p className="mt-6 flex flex-wrap gap-x-5 text-[13px] text-fg-muted">
        <Link href="/lectures" className="inline-flex min-h-11 items-center underline underline-offset-4">
          강의로 배우기
        </Link>
        <Link href={practiceHubHref} className="inline-flex min-h-11 items-center underline underline-offset-4">
          실습으로 배우기
        </Link>
        <Link href="/glossary" className="inline-flex min-h-11 items-center underline underline-offset-4">
          용어로 이해하기
        </Link>
        <Link href="/saved" className="inline-flex min-h-11 items-center underline underline-offset-4">
          내 학습함
        </Link>
        {showSkills && (
          <Link href={`/skills?l=${diagnosis.level}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
            AI 활용법 익히기
          </Link>
        )}
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">
          개인정보 처리방침
        </Link>
      </p>
    </Slide>
  );

  // 실습 탭: 이 과정의 실습 카드 덱(기본) ↔ 전체 목록. 순서 = 카드 순서(1→1단계, 2→2단계, 3·4→3단계)
  const roadmapIds0 = new Set(roadmapVideos.map((v) => v.id));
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
        roadmapIds0.has(v.id)
          ? { id: v.id, title: v.title, href: `#${lectureAnchorId(v.id)}` }
          : { id: v.id, title: v.title, href: v.url, external: true },
      ),
    terms: (e.card.termIds ?? []).flatMap((id) => {
      const t = byId[id];
      return t ? [{ id: t.id, term: t.term }] : [];
    }),
    next: all[i + 1] ? { id: all[i + 1].card.id, title: all[i + 1].card.title } : undefined,
  }));
  const prepLabel = prepTabLabel(style);

  const practicePanel = (
    <Slide tone="light" innerClassName="pb-12">
      {journeyHome === "practice" && courseMap}
      {entries.length === 0 ? (
        <>
          {journeyHome === "practice" && journey}
          <p className="mt-6 text-[15px] leading-relaxed text-fg-muted">이 과정의 실습 카드는 아직 준비 중이에요. 강의부터 시작해 보세요.</p>
        </>
      ) : (
        <>
          <PlanNotice className="mt-5" />
          {course === "user" && <ConceptCompare termIds={conceptTermIds(new Set(glossary.map((t) => t.id)))} className="mt-4" />}
          <PracticeCardDeck
            storageKey={deckKey("practice", resultHref)}
            entries={entries}
            courseLabel={levelLabel}
            defaultCategory={defaultCategory(diagnosis.domains)}
            hubHref={practiceHubHref}
            links={[
              { href: "#lectures", label: "강의 탭에서 관련 강의 보기" },
              ...(hasPrep ? [{ href: "#prep", label: `${prepLabel} 탭에서 용어·개념 읽기` }] : []),
            ]}
            journey={journeyHome === "practice" ? journey : undefined}
          />
        </>
      )}
      <div className="mt-8 border-t border-border pt-4">
        <p className="text-[14px] leading-relaxed text-fg-muted">다른 과정의 실습도 관심 분야·사용하는 AI별로 골라 해 볼 수 있어요.</p>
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
  );

  const theoryFirst = isTheoryStyle(style);
  const starterBlock = (
    <StarterTerms terms={starterTerms} byId={byId} glossaryHref={`/glossary?l=${diagnosis.level}`} roadmapHref={null} />
  );
  const theoryBlock = (
    <TheorySection
      concepts={theoryConcepts}
      roadmapVideos={roadmapVideos}
      allVideos={videos}
      instructors={instructors}
      levelLabel={levelLabel}
      theoryHref={theoryHref({ level: diagnosis.level })}
      leading={theoryFirst}
    />
  );
  // 준비/개념 탭: 카드 덱(기본) ↔ 전체 목록(시작 전 용어 · 3분 이론). '이번 주 개념'은 덱의 첫 안 읽은 개념 카드가 맡는다
  const prepList = theoryFirst ? (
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
  const prepJourney = journeyHome === "prep" ? journey : undefined;
  const prepPanel = hasPrep ? (
    <PrepDeck
      storageKey={deckKey("prep", resultHref)}
      style={style}
      concepts={theoryConcepts}
      terms={starterTerms.slice(0, INITIAL_TERMS)}
      weeklyConcept={theoryFirst}
      glossaryHref={`/glossary?l=${diagnosis.level}`}
      theoryHref={theoryHref({ level: diagnosis.level })}
      links={[
        ...(entries.length > 0 ? [{ href: "#practice", label: "실습 탭에서 직접 해 보기" }] : []),
        { href: "#lectures", label: "강의 탭에서 강의 보기" },
      ]}
      list={prepList}
      journey={prepJourney}
      before={journeyHome === "prep" ? courseMap : undefined}
    />
  ) : (
    <>
      {prepJourney && (
        <Slide tone="light" innerClassName="pb-4">
          {courseMap}
          {prepJourney}
        </Slide>
      )}
      <Slide tone="light" innerClassName="py-12">
        <p className="text-[15px] leading-relaxed text-fg-muted">이 진단에는 미리 볼 용어와 개념이 따로 없어요. 강의부터 시작해 보세요.</p>
      </Slide>
    </>
  );

  const panels: Record<Exclude<ResultTabKey, "skills">, ResultTab> = {
    lectures: { id: "lectures", label: "강의", content: lecturesPanel },
    practice: { id: "practice", label: "실습", content: practicePanel },
    prep: { id: "prep", label: prepLabel, content: prepPanel },
  };
  const tabs: ResultTab[] = order.map((id) => panels[id as Exclude<ResultTabKey, "skills">]);
  if (showSkills) {
    tabs.push({
      id: "skills",
      label: "스킬",
      content: (
        <SkillsSection
          skills={pickedSkills}
          levelLabel={levelLabel}
          videosById={indexVideos(videos)}
          instructors={instructors}
          roadmapIds={roadmapIds}
          termsById={byId}
          level={diagnosis.level}
        />
      ),
    });
  }

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <RememberDiagnosis href={resultHref} />
      <AdoptCurrentCourse course={course} href={resultHref} />
      {/* 키노트 히어로 */}
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar showSkills={!isBeginner} />
        <ResultHero
          eyebrow={<ResultEyebrow course={course} />}
          title={
            <>
              <span className="text-accent">{levelLabel}</span> 맞춤 로드맵
            </>
          }
          notice={<CoursePreviewNote course={course} hrefs={courseHrefs} />}
          conclusion={conclusion}
          styleNote={styleLine(style)}
          summary={summaryLine(
            levelLabel,
            diagnosis.domains.map((d) => DOMAIN_LABELS[d]),
            diagnosis.goals.length,
          )}
          chipGroups={chipGroups}
          actions={<ResultHeroActions />}
        />
      </Slide>

      <ResultTabs tabs={tabs} label="결과 보기" />
    </main>
  );
}
