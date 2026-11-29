/**
 * 사이트 공통 상수. 메타데이터·sitemap·robots가 같은 주소를 쓰도록 한 곳에 둔다.
 *
 * 사이트 주소 우선순위
 *  1. NEXT_PUBLIC_SITE_URL (커스텀 도메인을 쓸 때 직접 지정)
 *  2. VERCEL_PROJECT_PRODUCTION_URL (Vercel이 자동 제공, 프로토콜 없음)
 *  3. 기본값 https://ai-lecture-guide.vercel.app
 */
/** 서비스 이름 (문장·카드·매니페스트). 로고 이미지는 소문자 aigu, 한글 표기는 에이구 */
export const SITE_NAME = "AIGU";
/** 기본 문서 제목 · OG 제목 */
export const SITE_TITLE = "AIGU | AI 학습 가이드";
export const SITE_TAGLINE = "AI, 나에게 맞는 방식으로 배우세요.";
export const SITE_DESCRIPTION =
  "AI 전문가의 엄선된 강의부터 직접 따라 하는 실습, 쉽게 풀어 쓴 AI 용어까지. 나의 수준과 목표에 맞춰 원하는 방식으로 시작하세요.";
export const OG_ALT = "AIGU | AI 학습 가이드. AI, 나에게 맞는 방식으로 배우세요.";
/**
 * 공유 미리보기 이미지 경로. 메신저(카카오톡 등)는 이미지 주소로 미리보기를 캐시하므로,
 * 이미지를 바꿀 때는 파일 이름을 바꿔야 새 이미지가 보인다. (/og.png는 예전 링크용 사본)
 */
export const OG_IMAGE_PATH = "/og-aigu.png";

export const DEFAULT_SITE_URL = "https://ai-lecture-guide.vercel.app";

/** "example.com"이나 "https://example.com/" 같은 값을 `https://example.com`으로 맞춘다. 잘못된 값이면 null */
export function normalizeSiteUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    return new URL(withProtocol).origin;
  } catch {
    return null;
  }
}

export function getSiteUrl(env: Record<string, string | undefined> = process.env): string {
  return (
    normalizeSiteUrl(env.NEXT_PUBLIC_SITE_URL) ??
    normalizeSiteUrl(env.VERCEL_PROJECT_PRODUCTION_URL) ??
    DEFAULT_SITE_URL
  );
}

export const REPO_URL = "https://github.com/iamunjoa-prog/ai-lecture-guide";
