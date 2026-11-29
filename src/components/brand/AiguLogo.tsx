import type { CSSProperties } from "react";

/**
 * AIGU 로고 (소문자 aigu, 모노라인). i의 점은 마리골드 짧은 위쪽 획이다.
 * - default: 밝은 면 위 (딥 그린 + 마리골드)
 * - inverse: 어두운 무대 위 (밝은 글자 + 마리골드)
 * - mono: 한 가지 색(currentColor). 인쇄·워터마크용
 * 높이 32px 미만에서는 획을 7 → 8로 굵게 한다.
 * `decorative`: 옆에 같은 이름의 글자가 있거나 링크가 이름을 갖고 있으면 true (스크린리더에서 숨김)
 */
export type AiguLogoTone = "default" | "inverse" | "mono";

const INK: Record<AiguLogoTone, string> = {
  default: "#1F4D43",
  inverse: "#EEF2EF",
  mono: "currentColor",
};
const ACCENT: Record<AiguLogoTone, string> = {
  default: "#F2B33D",
  inverse: "#F2B33D",
  mono: "currentColor",
};

export function AiguLogo({
  height = 28,
  tone = "default",
  decorative = false,
  className,
  style,
}: {
  height?: number;
  tone?: AiguLogoTone;
  decorative?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const sw = height < 32 ? 8 : 7;
  const ink = INK[tone];
  const accent = ACCENT[tone];
  return (
    <svg
      viewBox="0 0 152 76"
      height={height}
      width={(height * 152) / 76}
      className={className}
      style={style}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "AIGU" })}
      focusable="false"
      data-testid="aigu-logo"
    >
      <g fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="20" cy="40" r="15" />
        <path d="M35 25 V55" />
        <path d="M52 25 V55" />
        <circle cx="84" cy="40" r="15" />
        <path d="M99 25 V57 C99 68 92 72 84 72 C78 72 74 70 71 67" />
        <path d="M118 25 V43 Q118 56 131 56 Q144 56 144 43 M144 25 V55" />
      </g>
      <path d="M49 17 L57 7" stroke={accent} strokeWidth={sw} strokeLinecap="round" />
    </svg>
  );
}
