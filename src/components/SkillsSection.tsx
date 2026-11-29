import Link from "next/link";
import type { GlossaryTerm, Instructor, Video } from "@/types";
import { IconArrowRight, Slide } from "@/components/ui";
import type { TrendingSkill } from "@/lib/skills";
import { SkillCard } from "./SkillCard";
import { formatAsOf, latestAsOf, skillLectureLinks, skillTerms } from "./skill-links";

export { skillTerms } from "./skill-links";

/**
 * ④ 스킬: 요즘 주목받는 AI 스킬.
 * 입문 과정에는 이 단계 자체가 없다 (/learn/skills는 실습으로 보낸다).
 */
export function SkillsSection({
  skills,
  levelLabel,
  videosById,
  instructors,
  roadmapIds,
  termsById,
  level,
  lecturesHref,
  showHeading = true,
}: {
  skills: TrendingSkill[];
  levelLabel: string;
  videosById: ReadonlyMap<string, Video>;
  instructors: readonly Instructor[];
  roadmapIds: ReadonlySet<string>;
  termsById: Record<string, GlossaryTerm>;
  /** '스킬 전체 보기' 링크에 수준 필터를 붙인다 */
  level: string;
  /** 로드맵 강의 쪽 주소 (/learn/lectures?…) */
  lecturesHref: string;
  /** false면 쪽 머리말이 이미 있으니 제목을 숨긴다(스크린리더용으로만 둔다) */
  showHeading?: boolean;
}) {
  if (skills.length === 0) return null;
  const asOf = latestAsOf(skills);
  return (
    <Slide tone="light" aria-labelledby="skills-title" innerClassName={showHeading ? "pt-10 pb-10" : "pt-4 pb-10"}>
      <section data-testid="skills-section">
        {showHeading && <p className="eyebrow text-fg-muted">Trending skills</p>}
        <h2
          id="skills-title"
          className={showHeading ? "mt-2 text-[28px] font-bold tracking-[-0.03em] text-fg" : "sr-only"}
        >
          요즘 주목받는 AI 스킬
        </h2>
        {showHeading ? (
          <p className="mt-1.5 text-[15px] leading-relaxed text-fg-muted">
            {levelLabel} 학습자가 다음에 익히면 좋은 스킬 {skills.length}가지예요.
            {asOf && <span className="whitespace-nowrap"> {formatAsOf(asOf)}</span>}
          </p>
        ) : (
          // 단계 쪽에는 이미 머리말("익숙해졌다면, 한 단계 더 나아가 봐요.")이 있으니 기준 시점만 남긴다
          asOf && <p className="text-[14px] leading-relaxed text-fg-muted">{formatAsOf(asOf)}</p>
        )}
        <div className="mt-5 border-t border-border">
          {skills.map((s) => (
            <SkillCard
              key={s.id}
              skill={s}
              lectures={skillLectureLinks(s, videosById, instructors, roadmapIds, lecturesHref)}
              terms={skillTerms(s, termsById)}
            />
          ))}
        </div>
        <Link
          href={`/skills?l=${level}`}
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[15px] font-medium text-accent-ink"
        >
          AI 활용법 익히기
          <IconArrowRight size={16} strokeWidth={2} />
        </Link>
      </section>
    </Slide>
  );
}
