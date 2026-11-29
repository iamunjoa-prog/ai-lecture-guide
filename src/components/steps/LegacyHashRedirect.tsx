"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { learnHref, legacyRedirect } from "@/lib/step-flow";
import type { Level } from "@/types";

/**
 * 예전 결과 화면 링크(`/result?…#practice` · `#lecture-<id>` · `#pcard-<id>` …)를 새 단계 쪽으로 옮긴다.
 * 서버는 해시를 볼 수 없어서 하이드레이션 뒤 클라이언트에서 한다 (진단 결과는 그동안 그대로 보인다).
 * 쿼리(l · d · g · ko · s)와 앵커는 그대로 가져간다. 해시가 없거나 모르는 해시면 아무것도 하지 않는다.
 */
export function LegacyHashRedirect({ course, query }: { course: Level; query: string }) {
  const router = useRouter();
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const go = () => {
      const target = legacyRedirect(window.location.hash, course);
      if (target) router.replace(learnHref(target.page, query, target.hash));
    };
    go();
    marker.current?.setAttribute("data-ready", "");
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [course, query, router]);

  return <span ref={marker} hidden data-testid="legacy-redirect" />;
}
