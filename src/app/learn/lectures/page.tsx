import Link from "next/link";
import { AdSlot } from "@/components/ads/AdSlot";
import { AffiliateBlock } from "@/components/AffiliateBlock";
import { credentialBadge, thumbnailFor } from "@/components/catalog";
import { CriteriaSheet } from "@/components/CriteriaSheet";
import { LearningJourney } from "@/components/LearningJourney";
import { LectureDoneToggle, SaveToggle } from "@/components/saved/SaveToggle";
import { StepShell } from "@/components/steps/StepChrome";
import { cn, IconArrowRight, LectureCard, Slide } from "@/components/ui";
import type { SearchParamsRecord } from "@/lib/diagnosis-state";
import { DOMAIN_LABELS, GOAL_LABELS } from "@/lib/questions";
import { termsForVideo } from "@/lib/glossary";
import { STEP_SUMMARIES, stepAnchorId } from "@/lib/journey";
import { practiceCardAnchorId } from "@/lib/practice-cards-ui";
import { learnHref } from "@/lib/step-flow";
import { lectureAnchorId } from "@/lib/theory";
import { LearnEmpty, learnMetadata, loadCourse, shellProps } from "../shared";

export const metadata = learnMetadata("lectures");

/** ② 강의: 내 학습 여정 · 단계별 강의 · 비고 · 광고/제휴 자리 · 선별 기준 */
export default async function LecturesPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const data = loadCourse(await searchParams);
  if (!data) return <LearnEmpty />;
  const { course, roadmap, courseCards, coverageGaps, levelLabel, byId, journeySteps, style, query, next, courseHrefs, affiliateItems } = data;
  const practiceHref = learnHref("practice", query);

  return (
    <StepShell page="lectures" {...shellProps(data)}>
      <Slide tone="light" id="roadmap" className="scroll-mt-16" innerClassName="pb-10">
        {roadmap.steps.length === 0 ? (
          <p className="mt-6 rounded-xl border border-border p-6 text-center text-fg-muted">
            아직 꼭 맞는 강의를 찾지 못했습니다. 다른 분야나 목표로 다시 진단해 보세요.
          </p>
        ) : (
          <>
            <LearningJourney
              course={course}
              steps={journeySteps}
              studyStyle={style}
              practiceHref={practiceHref}
              nextHref={next ? courseHrefs[next] : undefined}
            />
            {coverageGaps.length > 0 && (
              <p
                data-testid="coverage-note"
                className="mt-5 rounded-xl border border-border bg-surface-2 px-4 py-3 text-[14px] leading-relaxed text-fg-muted"
              >
                <span className="font-semibold text-fg">비고</span> ·{" "}
                {coverageGaps.map((g) => `‘${DOMAIN_LABELS[g.domain]} × ${GOAL_LABELS[g.goal]}’`).join(", ")}
                에 맞는 {levelLabel}용 공식 강의는 아직 찾지 못했어요. 가장 가까운 강의로 채웠고, 검증된 강의를 찾는 대로 추가할게요.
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
                                  <Link
                                    href={`${practiceHref}#${practiceCardAnchorId(card.id)}`}
                                    aria-label={`실습하기: ${card.title}`}
                                    className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[14px] font-semibold text-accent-ink"
                                    data-testid="lecture-practice-link"
                                  >
                                    실습하기
                                    <IconArrowRight size={15} strokeWidth={2} />
                                  </Link>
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
      </Slide>
    </StepShell>
  );
}
