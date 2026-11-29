import type { Metadata } from "next";
import Link from "next/link";
import { PracticeHub, type PracticeHubItem } from "@/components/PracticeHub";
import { SiteFooterLinks } from "@/components/SiteFooterLinks";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { glossary, practiceCards, videos } from "@/components/catalog";
import { Slide } from "@/components/ui";
import { COURSES } from "@/lib/course";
import { cardsForCourse, conceptTermIds, nextCardOf, parseHubFilter, PRACTICE_PAGE_COPY } from "@/lib/practice-cards-ui";

export const metadata: Metadata = {
  title: "실습 모음",
  description: "AI에게 처음 질문하는 것부터 나만의 도구를 만드는 것까지, 입문 · 활용 · 응용 · 심화 과정별 실습을 내가 사용하는 AI와 관심 분야에 맞춰 따라 해 보세요.",
};

export default async function PracticePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const byId = new Map(videos.map((v) => [v.id, v]));
  const termById = new Map(glossary.map((t) => [t.id, t]));
  const items: PracticeHubItem[] = COURSES.flatMap((c) => cardsForCourse(practiceCards, c)).map((card) => {
    const next = nextCardOf(practiceCards, card);
    return {
      card,
      lectures: card.relatedLectureIds
        .map((id) => byId.get(id))
        .filter((v) => v !== undefined)
        .map((v) => ({ id: v.id, title: v.title, href: v.url, external: true })),
      terms: (card.termIds ?? []).flatMap((id) => {
        const t = termById.get(id);
        return t ? [{ id: t.id, term: t.term }] : [];
      }),
      next: next ? { id: next.id, title: next.title } : undefined,
    };
  });

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar current="practice" />
        <div className="animate-fade-in pt-12 pb-12">
          <p className="eyebrow text-stage-muted">Hands-on practice</p>
          <h1 className="display mt-4 text-[clamp(32px,9.5vw,52px)] text-stage-fg">{PRACTICE_PAGE_COPY.title}</h1>
          <div className="mt-5 flex flex-col gap-1.5 text-[17px] leading-relaxed text-stage-muted">
            {PRACTICE_PAGE_COPY.description.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-stage-muted tabular-nums">실습 {items.length}개 · 입문 → 활용 → 응용 → 심화</p>
        </div>
      </Slide>

      <Slide tone="light" aria-labelledby="practice-list-title" innerClassName="pt-8 pb-12">
        <h2 id="practice-list-title" className="sr-only">
          실습 목록
        </h2>
        <PracticeHub items={items} initialFilter={parseHubFilter(params)} conceptTermIds={conceptTermIds(new Set(glossary.map((t) => t.id)))} />
      </Slide>

      <Slide tone="light" as="footer" className="border-t border-border" innerClassName="py-12 pb-[max(48px,env(safe-area-inset-bottom))]">
        <p className="text-[15px] leading-relaxed text-fg-muted">
          어느 과정부터 시작하면 좋을지 궁금하다면 몇 가지 질문으로 나에게 맞는 순서를 찾아 드려요.
        </p>
        <Link
          href="/diagnosis"
          className="mt-3 inline-flex min-h-11 items-center rounded-full text-[15px] font-medium text-accent-ink underline underline-offset-4"
        >
          나에게 맞는 학습 찾기
        </Link>
        <SiteFooterLinks exclude={["practice"]} className="mt-2" />
      </Slide>
    </main>
  );
}
