"use client";

import { useId, useState, type ReactNode } from "react";
import { cn, IconArrowRight, IconArrowUpRight, IconCheck, IconChevronDown, IconInfo } from "@/components/ui";
import {
  APP_LABELS,
  CATEGORY_LABELS,
  categoriesOf,
  cardMetaLine,
  MONEY_NOTE,
  pickApp,
  PLAN_BASIS,
  pickCategory,
  practiceCardAnchorId,
  rememberApp,
  resolveCard,
} from "@/lib/practice-cards-ui";
import { placeholdersOf } from "@/lib/practice";
import type { LifeCategory, PracticeApp, PracticeCard } from "@/types";
import { ChipRadioGroup } from "./ChipRadioGroup";
import { CopyButton, PromptText } from "./saved/CopyPrompt";
import { PracticeDoneToggle } from "./saved/SaveToggle";
import { updatePracticePrefs, usePracticePrefs } from "./use-practice-prefs";
import { useLocationHash } from "./use-location-hash";

export interface PracticeCardLecture {
  id: string;
  title: string;
  /** 같은 화면 강의 카드(#lecture-…)면 그대로, 유튜브면 새 탭 */
  href: string;
  external?: boolean;
}

export interface PracticeCardLink {
  id: string;
  title: string;
}

export interface PracticeCardProps {
  card: PracticeCard;
  courseLabel: string;
  /** 앱·분야를 아직 고르지 않았을 때의 기본 분야 (진단 분야에서) */
  defaultCategory?: LifeCategory;
  lectures: PracticeCardLecture[];
  next?: PracticeCardLink;
  /** 과정·유형·시간과 얻는 것을 위(접힌 머리)에 이미 보여 줬으면 true */
  hideIntro?: boolean;
}

/** 단계 이름 (① ② ③) */
function Section({ mark, title, children, testId }: { mark: string; title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="mt-5" data-testid={testId}>
      <h4 className="flex items-center gap-2 text-[15px] font-bold text-fg">
        <span aria-hidden="true" className="text-accent-ink">
          {mark}
        </span>
        {title}
      </h4>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

/**
 * 실습 2.0 카드 본문 (오너 승인 형식, 제목 아래부터):
 * 과정·유형·시간 · 얻는 것 · 앱 고르기 · 생활 분야 고르기 · ① 가는 길 · 순서 · ② 보낼 말(복사) · ③ 확인 · ✅ 성공 · ⚠️ 주의
 * · 공식 도움말 · 더 알고 싶다면 · 다음 실습.
 * 고른 앱·분야는 모든 카드에 함께 기억된다(localStorage). 서버·하이드레이션 중에는 카드의 첫 앱과 기본 분야.
 */
export function PracticeCardBody({ card, courseLabel, defaultCategory = "work", lectures, next, hideIntro = false }: PracticeCardProps) {
  const prefs = usePracticePrefs();
  const app = pickApp(card, prefs);
  const category = pickCategory(card, prefs?.category, defaultCategory);
  const r = resolveCard(card, app, category);
  const cats = categoriesOf(card);
  const hasHole = r.send ? placeholdersOf(r.send).length > 0 : false;

  const chooseApp = (a: PracticeApp) => updatePracticePrefs((p) => rememberApp(p, a));
  const chooseCategory = (c: LifeCategory) => updatePracticePrefs((p) => ({ ...p, category: c }));

  return (
    <div data-testid="practice-card-body" data-app={app} data-category={category ?? undefined}>
      {!hideIntro && (
        <>
          <p className="text-[13px] font-medium text-fg-muted" data-testid="practice-card-meta">
            {cardMetaLine(card, courseLabel)}
          </p>
          <p className="mt-2 text-[15px] leading-relaxed text-fg">
            <span className="font-semibold">이 실습으로 얻는 것</span> · {card.outcome}
          </p>
        </>
      )}

      <div className={cn("flex flex-col gap-3 rounded-lg bg-surface-2 px-3.5 py-3", !hideIntro && "mt-4")}>
        <ChipRadioGroup
          label="앱 고르기"
          options={card.apps.map((a) => ({ value: a, label: APP_LABELS[a] }))}
          value={app}
          onChange={chooseApp}
          testId="app-chips"
        />
        <PlanBasisNote advanced={card.course === "developer"} />
        {cats.length > 1 && category && (
          <ChipRadioGroup
            label="생활 분야 고르기"
            options={cats.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            value={category}
            onChange={chooseCategory}
            testId="category-chips"
          />
        )}
      </div>

      <Section mark="①" title={`가는 길 · ${r.appLabel}`} testId="practice-guide">
        {r.guide && !r.guide.available ? (
          <div className="rounded-md border border-border px-3.5 py-3 text-[14px] leading-relaxed" data-testid="app-unavailable">
            <p className="flex gap-2 font-semibold text-fg">
              <span aria-hidden="true" className="mt-[3px] flex shrink-0 text-fg-muted">
                <IconInfo size={16} />
              </span>
              <span>{r.guide.note ?? `${r.appLabel}에서는 이 실습을 바로 하기 어려워요.`}</span>
            </p>
            {r.guide.alternative && (
              <p className="mt-1.5 text-fg" data-testid="app-alternative">
                <span className="font-semibold">대신</span> · {r.guide.alternative}
              </p>
            )}
            <p className="mt-1.5 text-[13px] text-fg-muted">되는 경우 가는 길 · {r.guide.path}</p>
          </div>
        ) : r.guide ? (
          <>
            <p className="text-[15px] leading-relaxed text-fg" data-testid="guide-path">
              {r.guide.path}
            </p>
            {r.guide.note && <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{r.guide.note}</p>}
          </>
        ) : (
          <p className="text-[14px] text-fg-muted">이 앱의 가는 길은 아직 정리하지 못했어요. 아래 공식 도움말을 봐 주세요.</p>
        )}
        <p className="mt-1.5 text-[12px] leading-relaxed text-fg-muted">앱마다 메뉴 이름이 바뀔 수 있어요. 안 보이면 공식 도움말을 눌러 주세요.</p>
      </Section>

      <ol className="mt-4 flex flex-col gap-2" aria-label="해 보는 순서">
        {card.steps.map((s, i) => (
          <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-fg">
            <span
              aria-hidden="true"
              className="mt-[3px] flex size-5 shrink-0 items-center justify-center rounded-full border border-border-strong text-[12px] font-semibold text-fg-muted tabular-nums"
            >
              {i + 1}
            </span>
            <span className="min-w-0">{s}</span>
          </li>
        ))}
      </ol>

      {r.send && (
        <Section mark="②" title="보낼 말" testId="practice-send">
          <div className="rounded-md border border-border bg-surface-2 px-4 pt-3 pb-3" data-testid="prompt-box">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-[13px] font-semibold text-fg">
                AI에게 보낼 말{category && <span className="font-normal text-fg-muted"> · {CATEGORY_LABELS[category]}</span>}
              </p>
              <CopyButton text={r.send} label="AI에게 보낼 말 복사" className="-mr-1" />
            </div>
            <p className="mt-1.5 text-[15px] leading-[1.7] break-words whitespace-pre-line text-fg" data-testid="prompt-text">
              <PromptText text={r.send} />
            </p>
            {hasHole && (
              <p className="mt-2 text-[12px] leading-relaxed text-fg-muted" data-testid="placeholder-hint">
                주황색 칸은 내 이야기로 바꿔서 보내 주세요.
              </p>
            )}
            {r.moneyNote && <p className="mt-1.5 text-[12px] leading-relaxed text-fg-muted">※ {MONEY_NOTE}</p>}
          </div>
        </Section>
      )}

      <Section mark="③" title="확인" testId="practice-check">
        <p className="text-[15px] leading-relaxed text-fg">{r.check}</p>
      </Section>

      <p className="mt-4 flex gap-2 text-[15px] leading-relaxed text-fg" data-testid="practice-success">
        <span aria-hidden="true" className="mt-[3px] flex shrink-0 text-accent-ink">
          <IconCheck size={16} strokeWidth={2.25} />
        </span>
        <span>
          <span className="font-semibold">이렇게 되면 성공</span> · {r.success}
        </span>
      </p>

      {card.cautions.length > 0 && (
        <div className="mt-3 rounded-md border border-border px-3.5 py-3 text-[14px] leading-relaxed text-fg-muted" data-testid="practice-cautions">
          <p className="flex items-center gap-2 font-semibold text-fg">
            <span aria-hidden="true" className="flex shrink-0">
              <IconInfo size={16} />
            </span>
            주의
          </p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
            {card.cautions.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 border-t border-border">
        {r.helpUrl && (
          <a
            href={r.helpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-2 border-b border-border py-2 text-[14px] text-fg"
            data-testid="practice-help"
          >
            <span className="min-w-0 flex-1">
              공식 도움말 · <span className="font-medium underline decoration-border-strong underline-offset-4">{r.appLabel}</span>
              <span className="sr-only"> (새 탭)</span>
            </span>
            <IconArrowUpRight size={15} strokeWidth={2} className="shrink-0 text-fg-muted" />
          </a>
        )}
        {lectures.length > 0 && (
          <div className="border-b border-border py-2" data-testid="practice-lectures">
            <p className="text-[13px] text-fg-muted">더 알고 싶다면: 관련 강의</p>
            <ul>
              {lectures.map((l) => (
                <li key={l.id}>
                  <a
                    href={l.href}
                    {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="flex min-h-11 items-center gap-2 text-[14px] leading-snug text-fg"
                    data-testid="practice-lecture-link"
                  >
                    <span className="min-w-0 flex-1 underline decoration-border-strong underline-offset-4">{l.title}</span>
                    {l.external ? (
                      <>
                        <span className="sr-only">(유튜브, 새 탭)</span>
                        <IconArrowUpRight size={15} strokeWidth={2} className="shrink-0 text-fg-muted" />
                      </>
                    ) : (
                      <IconArrowRight size={15} strokeWidth={2} className="shrink-0 text-fg-muted" />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {next && (
          <a
            href={`#${practiceCardAnchorId(next.id)}`}
            className="flex min-h-12 items-center gap-2 py-2 text-[15px] font-semibold text-accent-ink"
            data-testid="practice-next"
          >
            <span className="min-w-0 flex-1">
              다음 실습 · <span className="text-fg">{next.title}</span>
            </span>
            <IconArrowRight size={16} strokeWidth={2} className="shrink-0" />
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * 목록용 실습 카드 (기본은 접힘: 제목 · 과정·유형·시간 · 얻는 것 · 완료 · '하는 방법 보기').
 * 주소 해시가 #pcard-<id>이면 펼친다.
 */
export function PracticeCardItem(props: PracticeCardProps & { titleAs?: "h3" | "h4" }) {
  const { card, courseLabel, titleAs: Title = "h3" } = props;
  const uid = useId();
  const anchor = practiceCardAnchorId(card.id);
  const hash = useLocationHash();
  const hashOpen = hash === `#${anchor}`;
  const [open, setOpen] = useState(false);
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if (hashOpen && openedFor !== hash) {
    setOpenedFor(hash);
    setOpen(true);
  } else if (!hashOpen && openedFor !== null) {
    setOpenedFor(null);
  }
  return (
    <section
      id={anchor}
      aria-labelledby={`${uid}-title`}
      className="scroll-mt-20 rounded-xl border border-border bg-surface p-5"
      data-testid="practice-card-item"
      data-id={card.id}
      data-open={open ? "" : undefined}
    >
      <p className="text-[13px] font-medium text-fg-muted" data-testid="practice-card-meta">
        {cardMetaLine(card, courseLabel)}
      </p>
      <Title id={`${uid}-title`} className="mt-0.5 text-[17px] font-semibold leading-snug tracking-[-0.015em] text-fg">
        {card.title}
      </Title>
      <p className="mt-1 text-[15px] leading-relaxed text-fg">
        <span className="font-semibold">이 실습으로 얻는 것</span> · {card.outcome}
      </p>
      <PracticeDoneToggle cardId={card.id} title={card.title} className="mt-2" />
      <div className="mt-3 border-t border-border pt-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${uid}-body`}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between text-[15px] font-medium text-fg"
          data-testid="practice-more"
        >
          <span>{open ? "접기" : "하는 방법 보기"}</span>
          <span aria-hidden="true" className={cn("flex text-fg-muted transition-transform duration-300", open && "rotate-180")}>
            <IconChevronDown size={18} />
          </span>
        </button>
      </div>
      <div id={`${uid}-body`} hidden={!open} className="pt-2">
        {open && <PracticeCardBody {...props} hideIntro />}
      </div>
    </section>
  );
}

/** 카드 안 작은 '유료 요금제 기준' 줄 (누르면 자세히). 심화 과정은 API 사용료 안내를 함께 */
export function PlanBasisNote({ advanced = false }: { advanced?: boolean }) {
  return (
    <details className="group -mt-1 text-[13px] leading-relaxed text-fg-muted" data-testid="plan-basis">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold [&::-webkit-details-marker]:hidden">
        <IconInfo size={14} />
        {PLAN_BASIS.label}
        <span className="font-normal underline underline-offset-4">자세히</span>
      </summary>
      <p className="pb-1">{PLAN_BASIS.detail}</p>
      {advanced && (
        <p className="pb-1 font-medium text-fg" data-testid="plan-basis-advanced">
          {PLAN_BASIS.advanced}
        </p>
      )}
    </details>
  );
}

/** 실습 목록·탭 맨 위에 한 번: 요금제 기준 안내 */
export function PlanBasisBanner({ advanced = false, className }: { advanced?: boolean; className?: string }) {
  return (
    <div className={cn("flex gap-2 rounded-md border border-border px-3.5 py-3 text-[13px] leading-relaxed text-fg-muted", className)} data-testid="plan-basis-banner">
      <span aria-hidden="true" className="mt-[3px] flex shrink-0">
        <IconInfo size={15} />
      </span>
      <span>
        <span className="font-semibold text-fg">{PLAN_BASIS.label}</span> · {PLAN_BASIS.detail}
        {advanced && <span className="mt-1 block font-medium text-fg">{PLAN_BASIS.advanced}</span>}
      </span>
    </div>
  );
}
