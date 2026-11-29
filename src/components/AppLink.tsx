import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * 강의·실습·스킬 카드의 '관련 강의' 같은 링크.
 *  - external: 새 탭 (유튜브 등)
 *  - 같은 쪽 앵커(#…): 일반 링크
 *  - 다른 쪽(/learn/…): next/link (쪽 이동 + 앵커 위치로)
 */
export function AppLink({
  href,
  external = false,
  children,
  ...rest
}: { href: string; external?: boolean; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "target" | "rel">) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    );
  }
  if (href.startsWith("/")) {
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
