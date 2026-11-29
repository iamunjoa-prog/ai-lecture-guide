import Link from "next/link";
import { AiguLogo } from "@/components/brand/AiguLogo";
import { Button, IconArrowRight, IconCheck, IconChevronRight, Reveal, Slide } from "@/components/ui";
import { CriteriaSheet } from "@/components/CriteriaSheet";
import { credentialBadge, instructors, videos } from "@/components/catalog";
import { SiteFooterLinks } from "@/components/SiteFooterLinks";
import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { CRITERIA, EXCLUDED_NOTE } from "@/components/criteria";
import { DIAGNOSIS_MINUTES, QUESTION_COUNT_TEXT } from "@/lib/questions";

/** 진단 없이 바로 가는 세 갈래 (순서 고정) */
const PATHS = [
  { href: "/lectures", title: "강의로 배우기", desc: "AI 전문가의 엄선된 유튜브 강의" },
  { href: "/practice", title: "실습으로 배우기", desc: "직접 따라 하며 익히는 AI 활용법" },
  { href: "/glossary", title: "용어로 이해하기", desc: "어려운 AI 용어와 개념을 쉽게" },
] as const;

export default function Home() {
  const instructorCount = instructors.length;
  const videoCount = videos.length;

  return (
    <main className="flex min-h-dvh flex-col">
      {/* 1. 히어로 — 어두운 키노트 슬라이드. 390×844에서 CTA까지 첫 화면에 들어온다 */}
      <Slide tone="stage" as="header" innerClassName="flex min-h-[86svh] flex-col pt-[env(safe-area-inset-top)]">
        <SiteHeaderBar home />
        <div className="flex flex-1 flex-col justify-center pt-10 pb-14">
          <p className="eyebrow animate-fade-in text-stage-muted">AI LEARNING GUIDE</p>
          <h1 className="display mt-5 animate-fade-in text-[clamp(30px,10.2vw,52px)] text-stage-fg [animation-delay:80ms]">
            <span className="whitespace-nowrap">
              AI, <span className="text-accent">나에게 맞는</span>
            </span>{" "}
            <br />
            <span className="whitespace-nowrap">
              <span className="text-accent">방식으로</span> 배우세요.
            </span>
          </h1>
          <p className="mt-6 animate-fade-in text-[17px] leading-relaxed text-stage-muted [animation-delay:160ms]">
            AI 전문가의 엄선된 강의부터 직접 따라 하는 실습, 쉽게 풀어 쓴 AI 용어까지.
          </p>
          <p className="mt-3 animate-fade-in text-[17px] leading-relaxed text-stage-muted [animation-delay:160ms]">
            나의 수준과 목표에 맞춰 원하는 방식으로 시작하세요.
          </p>
          <div className="mt-9 flex animate-fade-in flex-col items-start gap-3.5 [animation-delay:240ms]">
            <Button href="/diagnosis" variant="accent" size="lg" trailingIcon={<IconArrowRight size={18} strokeWidth={2} />}>
              나에게 맞는 학습 찾기
            </Button>
            <p className="text-[14px] text-stage-muted tabular-nums" data-testid="hero-note">
              {QUESTION_COUNT_TEXT}개 질문 / 약 {DIAGNOSIS_MINUTES}분 / 회원가입 없이 시작
            </p>
          </div>
        </div>
      </Slide>

      {/* 2. 원하는 학습부터 — 진단 없이 바로 가는 세 갈래 */}
      <Slide tone="light" aria-labelledby="paths-title" innerClassName="py-20">
        <Reveal>
          <h2 id="paths-title" className="display text-[clamp(28px,8vw,40px)] text-fg text-balance">
            원하는 학습부터 바로 시작해 보세요.
          </h2>
        </Reveal>
        <ul className="mt-9 flex flex-col gap-3" data-testid="landing-paths">
          {PATHS.map((p, i) => (
            <Reveal as="li" key={p.href} delay={i * 60}>
              <Link
                href={p.href}
                className="group flex min-h-11 items-center gap-4 rounded-xl border border-border bg-surface px-5 py-5 transition-colors duration-200 hover:border-border-strong hover:bg-surface-2"
                data-testid="landing-path"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[19px] font-bold tracking-[-0.02em] text-fg">{p.title}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-fg-muted">{p.desc}</span>
                </span>
                <span aria-hidden="true" className="flex shrink-0 text-fg-muted transition-transform duration-200 group-hover:translate-x-0.5">
                  <IconChevronRight size={22} strokeWidth={1.75} />
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </Slide>

      {/* 3. 누구에게 배우는지 — 선별 기준 · 숫자 */}
      <Slide tone="muted" aria-labelledby="criteria-title" innerClassName="py-20">
        <Reveal>
          <p className="eyebrow text-fg-muted">Selection</p>
          <h2 id="criteria-title" className="display mt-4 text-[clamp(28px,8vw,40px)] text-fg text-balance">
            누구에게 배우는지도 중요하니까.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-fg-muted">
            AI 창업자, 연구자, 교수, AI 기업 공식 채널의 강의 중 출처와 전문성을 확인한 콘텐츠만 엄선했습니다.
          </p>
        </Reveal>
        <Reveal as="div" className="mt-8">
          <dl className="grid grid-cols-2 border-y border-border py-5" data-testid="landing-stats">
            <div>
              <dt className="text-[14px] text-fg-muted">엄선된 AI 강사진</dt>
              <dd className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-fg tabular-nums">{instructorCount}명</dd>
            </div>
            <div>
              <dt className="text-[14px] text-fg-muted">선별된 무료 강의</dt>
              <dd className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-fg tabular-nums">{videoCount}개</dd>
            </div>
          </dl>
        </Reveal>
        <ul className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border">
          {CRITERIA.map((c, i) => (
            <Reveal as="li" key={c.title} delay={i * 60} className="flex items-start gap-3.5 bg-bg px-5 py-5">
              <span aria-hidden="true" className="mt-[3px] flex shrink-0 text-brand">
                <IconCheck size={18} strokeWidth={2} />
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-semibold tracking-[-0.015em] text-fg">{c.title}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-fg-muted">{c.desc}</span>
              </span>
            </Reveal>
          ))}
        </ul>
        <Reveal className="mt-8">
          <p className="text-[15px] leading-relaxed text-fg-muted">
            {EXCLUDED_NOTE} 등록된 모든 링크는 직접 열어 확인했습니다.
          </p>
          <CriteriaSheet className="mt-3" />
        </Reveal>
      </Slide>

      {/* 4. 강사 목록 (정적) */}
      <Slide tone="light" aria-labelledby="instructors-title" innerClassName="py-20">
        <Reveal>
          <p className="eyebrow text-fg-muted">Instructors</p>
          <h2 id="instructors-title" className="display mt-4 text-[clamp(28px,8vw,40px)] text-fg">
            엄선된 AI 강사진
          </h2>
        </Reveal>
        <ul className="mt-8 border-t border-border">
          {instructors.map((ins) => (
            <li key={ins.id} className="flex flex-col gap-0.5 border-b border-border py-3.5">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-[16px] font-semibold tracking-[-0.015em] text-fg">{ins.name}</span>
                <span className="eyebrow-ko shrink-0 text-[11px] text-fg-muted">{credentialBadge(ins)}</span>
              </p>
              <p className="text-[14px] leading-relaxed text-fg-muted">{ins.title}</p>
            </li>
          ))}
        </ul>
        <Link
          href="/lectures"
          className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[15px] font-semibold text-brand"
          data-testid="instructors-lectures-link"
        >
          강의로 배우기
          <IconArrowRight size={16} strokeWidth={2} />
        </Link>
      </Slide>

      {/* 5. 마무리 CTA — 어두운 슬라이드 */}
      <Slide tone="stage" as="footer" innerClassName="py-24 pb-[max(48px,env(safe-area-inset-bottom))]">
        <Reveal>
          <h2 className="display text-[clamp(32px,10vw,50px)] text-stage-fg">
            AI를 배우는
            <br />
            <span className="text-accent">나만의 방법.</span>
          </h2>
          <p className="mt-6 text-[17px] leading-relaxed text-stage-muted">모든 강의는 유튜브에서 무료로 볼 수 있어요.</p>
          <Button
            href="/diagnosis"
            variant="accent"
            size="lg"
            className="mt-9"
            trailingIcon={<IconArrowRight size={18} strokeWidth={2} />}
          >
            나의 AI 학습 시작하기
          </Button>
        </Reveal>
        <div className="mt-20 border-t border-stage-border pt-6 text-[14px] text-stage-muted">
          <p className="flex items-center gap-3">
            <AiguLogo height={24} tone="inverse" decorative />
            <span>AIGU | AI 학습 가이드</span>
          </p>
          <SiteFooterLinks onStage exclude={["saved", "home"]} className="mt-1 gap-x-4" />
        </div>
      </Slide>
    </main>
  );
}
