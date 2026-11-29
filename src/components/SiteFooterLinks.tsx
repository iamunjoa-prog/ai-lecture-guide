import Link from "next/link";
import { cn } from "@/components/ui";

export type FooterLinkId = "lectures" | "practice" | "glossary" | "theory" | "skills" | "saved" | "home" | "privacy";

/** 바닥글 링크 이름은 '무엇을 할지'로 쓴다 (페이지 제목은 강의 모음 · 실습 모음 · 용어집 · AI 스킬 그대로) */
export const FOOTER_LINKS: Record<FooterLinkId, { href: string; label: string }> = {
  lectures: { href: "/lectures", label: "강의로 배우기" },
  practice: { href: "/practice", label: "실습으로 배우기" },
  glossary: { href: "/glossary", label: "용어로 이해하기" },
  theory: { href: "/glossary?tab=theory", label: "개념 이해하기" },
  skills: { href: "/skills", label: "AI 활용법 익히기" },
  saved: { href: "/saved", label: "내 학습함" },
  home: { href: "/", label: "처음 화면으로" },
  privacy: { href: "/privacy", label: "개인정보 처리방침" },
};

const ORDER: FooterLinkId[] = ["lectures", "practice", "glossary", "theory", "skills", "saved", "home", "privacy"];

/**
 * 바닥글의 작은 링크 줄 (지금 페이지는 `exclude`로 뺀다). 모든 화면에서 같은 순서.
 * `onStage`: 어두운 무대(랜딩 마지막 슬라이드) 위에 둘 때
 */
export function SiteFooterLinks({
  exclude = [],
  onStage = false,
  className,
}: {
  exclude?: FooterLinkId[];
  onStage?: boolean;
  className?: string;
}) {
  return (
    <nav aria-label="바닥글" className={cn("flex flex-wrap items-center gap-x-5", className)} data-testid="site-footer-links">
      {ORDER.filter((id) => !exclude.includes(id)).map((id) => (
        <Link
          key={id}
          href={FOOTER_LINKS[id].href}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full text-[14px]",
            onStage ? "text-stage-muted transition-colors duration-200 hover:text-stage-fg" : "text-fg-muted underline underline-offset-4",
          )}
        >
          {FOOTER_LINKS[id].label}
        </Link>
      ))}
    </nav>
  );
}
