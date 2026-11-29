import type { Metadata } from "next";
import Link from "next/link";
import { LecturesBrowser, type LectureBrowseItem } from "@/components/LecturesBrowser";
import { SiteFooterLinks } from "@/components/SiteFooterLinks";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { credentialBadge, glossary, instructors, thumbnailFor, videos } from "@/components/catalog";
import { IconArrowRight, Slide } from "@/components/ui";
import { glossaryById, termsForVideo } from "@/lib/glossary";
import { parseLectureFilter } from "@/lib/lectures-browse";

export const metadata: Metadata = {
  title: "강의 모음",
  description: "AI 창업자 · 연구자 · 교수 · AI 기업 공식 채널의 엄선된 유튜브 강의를 입문 · 활용 · 응용 · 심화 과정별로 둘러보세요.",
};

export default async function LecturesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const byId = glossaryById(glossary);
  const instructorById = new Map(instructors.map((i) => [i.id, i]));
  const items: LectureBrowseItem[] = videos.flatMap((v) => {
    const ins = instructorById.get(v.instructorId);
    if (!ins) return [];
    return [
      {
        id: v.id,
        kind: v.kind,
        url: v.url,
        title: v.title,
        summary: v.summary,
        takeaways: v.takeaways,
        durationMin: v.durationMin,
        language: v.language,
        hasKoreanSubtitle: v.hasKoreanSubtitle,
        levels: v.levels,
        domains: v.domains,
        thumbnailUrl: thumbnailFor(v),
        instructor: { name: ins.name, title: ins.title, badge: credentialBadge(ins) },
        terms: termsForVideo(v, byId).map(({ id, term, short }) => ({ id, term, short })),
      },
    ];
  });
  const instructorCount = new Set(videos.map((v) => v.instructorId)).size;

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar />
        <div className="animate-fade-in pt-12 pb-12">
          <p className="eyebrow text-stage-muted">Curated lectures</p>
          <h1 className="display mt-4 text-[clamp(36px,11vw,52px)] text-stage-fg">강의 모음</h1>
          <p className="mt-5 text-[17px] leading-relaxed text-stage-muted">AI 전문가의 엄선된 유튜브 강의를 과정별로 둘러보세요.</p>
          <p className="mt-3 text-[14px] text-stage-muted tabular-nums" data-testid="lectures-total">
            강의 {items.length}개 · 강사 {instructorCount}명
          </p>
        </div>
      </Slide>

      <Slide tone="light" aria-labelledby="lectures-list-title" innerClassName="pt-8 pb-12">
        <h2 id="lectures-list-title" className="sr-only">
          강의 목록
        </h2>
        <LecturesBrowser items={items} initialFilter={parseLectureFilter(params)} />
      </Slide>

      <Slide tone="light" as="footer" className="border-t border-border" innerClassName="py-12 pb-[max(48px,env(safe-area-inset-bottom))]">
        <p className="text-[15px] leading-relaxed text-fg-muted">어떤 강의부터 볼지 고민된다면, 몇 가지 질문으로 나에게 맞는 순서를 찾아 드려요.</p>
        <Link
          href="/diagnosis"
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[15px] font-medium text-accent-ink underline underline-offset-4"
        >
          나에게 맞는 학습 찾기
          <IconArrowRight size={16} strokeWidth={2} />
        </Link>
        <SiteFooterLinks exclude={["lectures"]} className="mt-2" />
      </Slide>
    </main>
  );
}
