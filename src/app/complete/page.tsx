import type { Metadata } from "next";
import { CourseCompletionView } from "@/components/CourseCompletionView";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { Slide } from "@/components/ui";
import { isCourse } from "@/lib/course";

export const metadata: Metadata = {
  title: "과정 수료",
  // 사람마다 내용이 다르고 브라우저에만 저장된다
  robots: { index: false, follow: true },
};

/** 과정 수료 카드 (/complete?c=<과정>). 내용은 이 브라우저의 내 학습함 수료 기록 */
export default async function CompletePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.c) ? params.c[0] : params.c;
  const course = isCourse(raw) ? raw : "beginner";
  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <Slide tone="stage" as="header" className="border-b border-stage-border" innerClassName="pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar />
      </Slide>
      <Slide tone="light">
        <CourseCompletionView course={course} />
      </Slide>
    </main>
  );
}
