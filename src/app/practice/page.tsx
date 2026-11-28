import type { Metadata } from "next";
import Link from "next/link";
import { PracticeHub, type PracticeHubItem } from "@/components/PracticeHub";
import { SiteFooterLinks } from "@/components/SiteFooterLinks";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { practiceCards, videos } from "@/components/catalog";
import { Slide } from "@/components/ui";
import { COURSES } from "@/lib/course";
import { cardsForCourse, nextCardOf, parseHubFilter } from "@/lib/practice-cards-ui";
import { DIAGNOSIS_MINUTES } from "@/lib/questions";

export const metadata: Metadata = {
  title: "실습 모음",
  description: "입문 · 활용 · 실무 · 심화 과정별 AI 실습을 생활 분야와 앱에 맞춰 골라 보세요. 강의를 보지 않아도 바로 해 볼 수 있어요.",
};

export default async function PracticePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const byId = new Map(videos.map((v) => [v.id, v]));
  const items: PracticeHubItem[] = COURSES.flatMap((c) => cardsForCourse(practiceCards, c)).map((card) => {
    const next = nextCardOf(practiceCards, card);
    return {
      card,
      lectures: card.relatedLectureIds
        .map((id) => byId.get(id))
        .filter((v) => v !== undefined)
        .map((v) => ({ id: v.id, title: v.title, href: v.url, external: true })),
      next: next ? { id: next.id, title: next.title } : undefined,
    };
  });

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar current="practice" />
        <div className="animate-fade-in pt-12 pb-12">
          <p className="eyebrow text-stage-muted">Hands-on practice</p>
          <h1 className="display mt-4 text-[clamp(36px,11vw,52px)] text-stage-fg">실습 모음</h1>
          <p className="mt-5 text-[17px] leading-relaxed text-stage-muted">
            과정별로 하나씩 따라 해 보는 AI 실습이에요. 쓰는 앱(ChatGPT, Claude, Gemini 등)과 생활 분야를 고르면 그에 맞게 바뀌어요.
          </p>
          <p className="mt-3 text-[14px] text-stage-muted tabular-nums">실습 {items.length}개 · 입문 → 활용 → 실무 → 심화</p>
        </div>
      </Slide>

      <Slide tone="light" aria-labelledby="practice-list-title" innerClassName="pt-8 pb-12">
        <h2 id="practice-list-title" className="sr-only">
          실습 목록
        </h2>
        <PracticeHub items={items} initialFilter={parseHubFilter(params)} />
      </Slide>

      <Slide tone="light" as="footer" className="border-t border-border" innerClassName="py-12 pb-[max(48px,env(safe-area-inset-bottom))]">
        <p className="text-[15px] leading-relaxed text-fg-muted">
          어느 과정부터 시작하면 좋을지 궁금하다면 {DIAGNOSIS_MINUTES}분 진단을 받아 보세요.
        </p>
        <Link
          href="/diagnosis"
          className="mt-3 inline-flex min-h-11 items-center rounded-full text-[15px] font-medium text-accent-ink underline underline-offset-4"
        >
          {DIAGNOSIS_MINUTES}분 진단 시작하기
        </Link>
        <SiteFooterLinks exclude={["practice"]} className="mt-2" />
      </Slide>
    </main>
  );
}
