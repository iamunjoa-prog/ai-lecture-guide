/**
 * 용어집에서 실습으로 돌아가는 주소(`/glossary?from=...`) 처리. 순수 함수만 있다.
 * 열린 리다이렉트를 막으려고 /practice, /result, /learn 아래의 같은 사이트 경로만 받는다.
 */
const ALLOWED_PREFIXES = ["/practice", "/result", "/learn"] as const;
const MAX_LENGTH = 1000;

/** `from` 쿼리 값 → 안전한 내부 경로 (아니면 null). 배열이면 첫 값. */
export function safeReturnPath(from: string | string[] | undefined | null): string | null {
  const raw = Array.isArray(from) ? from[0] : from;
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) return null;
  // 제어문자·공백·역슬래시 금지 (브라우저가 "/\evil.com"을 "//evil.com"으로 읽는다)
  if (/[\u0000- \u007f\\]/.test(raw)) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  const hit = ALLOWED_PREFIXES.some((p) => raw === p || (raw.startsWith(p) && "/?#".includes(raw[p.length])));
  if (!hit) return null;
  // 경로 부분에 스킴 흉내(`:`)·상위 경로가 들어오면 거절
  const pathOnly = raw.split(/[?#]/)[0];
  if (pathOnly.includes("//") || pathOnly.split("/").some((s) => s === "." || s === "..")) return null;
  try {
    const u = new URL(raw, "http://internal.invalid");
    if (u.origin !== "http://internal.invalid") return null;
  } catch {
    return null;
  }
  return raw;
}

/** 용어집 링크 (돌아올 곳을 `from`에 담는다). 돌아올 곳이 없으면 그냥 /glossary#id */
export function glossaryHrefWithReturn(termId: string, returnPath: string | null): string {
  const safe = safeReturnPath(returnPath);
  return safe ? `/glossary?from=${encodeURIComponent(safe)}#${termId}` : `/glossary#${termId}`;
}
