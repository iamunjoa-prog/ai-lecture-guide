import { redirect } from "next/navigation";
import { instructors, videos } from "@/components/catalog";
import { SkillsSection } from "@/components/SkillsSection";
import { StepShell } from "@/components/steps/StepChrome";
import { Slide } from "@/components/ui";
import type { SearchParamsRecord } from "@/lib/diagnosis-state";
import { indexVideos } from "@/lib/skills";
import { learnHref } from "@/lib/step-flow";
import { LearnEmpty, learnMetadata, loadCourse, shellProps } from "../shared";

export const metadata = learnMetadata("skills");

/** ④ 스킬: 요즘 주목받는 AI 스킬. 입문 과정에는 없는 단계라 실습으로 보낸다 */
export default async function SkillsStepPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const data = loadCourse(await searchParams);
  if (!data) return <LearnEmpty />;
  if (data.isBeginner) redirect(learnHref("practice", data.query));
  const { pickedSkills, byId, roadmapVideos, levelLabel, diagnosis, query } = data;
  return (
    <StepShell page="skills" {...shellProps(data)}>
      {pickedSkills.length > 0 ? (
        <SkillsSection
          skills={pickedSkills}
          levelLabel={levelLabel}
          videosById={indexVideos(videos)}
          instructors={instructors}
          roadmapIds={new Set(roadmapVideos.map((v) => v.id))}
          termsById={byId}
          level={diagnosis.level}
          lecturesHref={learnHref("lectures", query)}
          showHeading={false}
        />
      ) : (
        <Slide tone="light" innerClassName="py-8">
          <p className="text-[15px] leading-relaxed text-fg-muted">이 진단에 맞는 스킬은 아직 없어요. 학습 정리로 넘어가 보세요.</p>
        </Slide>
      )}
    </StepShell>
  );
}
