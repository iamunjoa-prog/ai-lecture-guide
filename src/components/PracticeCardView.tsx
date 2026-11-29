"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type MouseEvent, type ReactNode } from "react";
import { cn, IconArrowRight, IconArrowUpRight, IconCheck, IconChevronDown, IconInfo } from "@/components/ui";
import {
  ADVANCED_COST_NOTE,
  APP_LABELS,
  CATEGORY_LABELS,
  categoriesOf,
  cardMetaLine,
  CONCEPT_COMPARE,
  conditionsOf,
  CONDITION_LABELS,
  glossaryTermHref,
  MONEY_NOTE,
  pickApp,
  PRACTICE_PAGE_COPY,
  pickCategory,
  practiceCardAnchorId,
  rememberApp,
  resolveCard,
  resultOf,
  summaryOf,
} from "@/lib/practice-cards-ui";
import { placeholdersOf } from "@/lib/practice";
import { glossaryHrefWithReturn } from "@/lib/return-path";
import type { LifeCategory, PracticeApp, PracticeCard, PracticeCondition } from "@/types";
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

export interface PracticeCardTerm {
  id: string;
  term: string;
}

export interface PracticeCardProps {
  card: PracticeCard;
  /** 카드에 연결된 용어집 용어 (이름은 용어집에서) */
  terms?: PracticeCardTerm[];
  courseLabel: string;
  /** 앱·분야를 아직 고르지 않았을 때의 기본 분야 (진단 분야에서) */
  defaultCategory?: LifeCategory;
  lectures: PracticeCardLecture[];
  next?: PracticeCardLink;
  /** 과정·유형·시간과 얻는 것을 위(접힌 머리)에 이미 보여 줬으면 true */
  hideIntro?: boolean;
}

/** 번호 붙은 안내 구역 (1. 무엇을 배우나요? …) */
function Section({ n, title, children, testId }: { n: number; title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="mt-5" data-testid={testId}>
      <h4 className="text-[15px] font-bold text-fg">
        <span className="tabular-nums text-accent-ink">{n}.</span> {title}
      </h4>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

/** 이용 조건 배지 (고른 앱의 conditions만. 데이터가 없으면 아무것도 그리지 않는다) */
export function ConditionBadges({ conditions, advanced = false }: { conditions: PracticeCondition[]; advanced?: boolean }) {
  if (conditions.length === 0 && !advanced) return null;
  return (
    <div className="flex flex-col gap-1.5" data-testid="practice-conditions">
      {conditions.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="이용 조건">
          {conditions.map((c) => (
            <li
              key={c}
              data-condition={c}
              className="rounded-full border border-border px-2.5 py-0.5 text-[12px] font-medium text-fg-muted"
            >
              {CONDITION_LABELS[c]}
            </li>
          ))}
        </ul>
      )}
      {advanced && (
        <p className="text-[12px] leading-relaxed text-fg-muted" data-testid="practice-cost-note">
          {ADVANCED_COST_NOTE}
        </p>
      )}
    </div>
  );
}

/** 제목 아래 설명 + "실습을 마치면" 결과물 (접힌 목록과 덱 카드 공통) */
function CardIntro({ card, category }: { card: PracticeCard; category: LifeCategory | null }) {
  return (
    <>
      <p className="mt-1 text-[15px] leading-relaxed text-fg" data-testid="practice-summary">
        {summaryOf(card)}
      </p>
      <div className="mt-2.5 rounded-md bg-surface-2 px-3 py-2" data-testid="practice-result">
        <p className="text-[12px] font-semibold text-fg-muted">실습을 마치면</p>
        <p className="mt-0.5 text-[14px] leading-snug text-fg">{resultOf(card, category)}</p>
      </div>
    </>
  );
}

/**
 * 용어집 링크 클릭 처리: 돌아올 곳(현재 주소 + 앵커)을 `from`에 담아 이동한다.
 * 주소는 클릭 시점에 읽는다 (필터가 바뀌어도 맞도록). 새 탭·보조 클릭이면 href만 바꿔 둔다.
 */
function useGlossaryLink(termId: string, anchor: string | null) {
  const router = useRouter();
  return (e: MouseEvent<HTMLAnchorElement>) => {
    let href = glossaryTermHref(termId);
    try {
      const { pathname, search } = window.location;
      const here = `${pathname}${search}${anchor ?? ""}`;
      href = glossaryHrefWithReturn(termId, here);
      // 뒤로 가기로도 이 카드 위치로 오도록 현재 주소에 앵커를 남긴다
      if (anchor && window.location.hash !== anchor) window.history.replaceState(window.history.state, "", `${pathname}${search}${anchor}`);
    } catch {
      /* 주소를 못 바꿔도 링크는 그대로 간다 */
    }
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      e.currentTarget.setAttribute("href", href);
      return;
    }
    e.preventDefault();
    router.push(href);
  };
}

function TermLink({ cardId, term }: { cardId: string; term: PracticeCardTerm }) {
  const onClick = useGlossaryLink(term.id, `#${practiceCardAnchorId(cardId)}`);
  return (
    <Link
      href={glossaryTermHref(term.id)}
      onClick={onClick}
      className="inline-flex min-h-8 items-center rounded-full border border-border-strong px-2.5 text-[13px] font-medium text-fg underline-offset-4 hover:underline"
      data-testid="practice-term-link"
      data-term={term.id}
    >
      {term.term}
    </Link>
  );
}

/** 용어 알아보기 링크 (같은 탭) */
function TermLinks({ cardId, terms }: { cardId: string; terms: PracticeCardTerm[] }) {
  if (terms.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1" data-testid="practice-terms">
      <span className="text-[13px] font-semibold text-fg-muted">용어 알아보기</span>
      {terms.map((t) => (
        <TermLink key={t.id} cardId={cardId} term={t} />
      ))}
    </div>
  );
}

/**
 * 실습 2.0 카드 본문 (제목 아래부터):
 * 사용하는 AI 고르기 · 관심 분야 고르기 · 이용 조건 · 1. 무엇을 배우나요? · 2. 시작하기 전에 무엇이 필요한가요?
 * · 3. 순서대로 따라 해 보세요(① 가는 길 + 순서) · 4. 이렇게 질문해 보세요(복사) · 5. 결과를 확인해 보세요
 * · 6. 다른 상황에도 활용해 보세요 · 막히면 · 주의 · 용어 알아보기 · 공식 도움말 · 관련 강의 · 다음 실습.
 * 없는 선택 필드는 그 구역을 건너뛴다. 고른 앱·분야는 모든 카드에 함께 기억된다(localStorage).
 */
export function PracticeCardBody({ card, courseLabel, defaultCategory = "work", lectures, next, hideIntro = false, terms = [] }: PracticeCardProps) {
  const prefs = usePracticePrefs();
  const app = pickApp(card, prefs);
  const category = pickCategory(card, prefs?.category, defaultCategory);
  const r = resolveCard(card, app, category);
  const cats = categoriesOf(card);
  const hasHole = r.send ? placeholdersOf(r.send).length > 0 : false;
  const advanced = card.course === "developer";
  const conditions = r.guide && r.guide.available ? conditionsOf(card, app) : [];
  const cautions = card.cautions.filter((c) => !(advanced && c.includes("API 이용료") && c.includes("별개")));

  const chooseApp = (a: PracticeApp) => updatePracticePrefs((p) => rememberApp(p, a));
  const chooseCategory = (c: LifeCategory) => updatePracticePrefs((p) => ({ ...p, category: c }));

  let n = 0;

  return (
    <div data-testid="practice-card-body" data-app={app} data-category={category ?? undefined}>
      {!hideIntro && (
        <>
          <p className="text-[13px] font-medium text-fg-muted" data-testid="practice-card-meta">
            {cardMetaLine(card, courseLabel)}
          </p>
          <CardIntro card={card} category={category} />
        </>
      )}

      <div className={cn("flex flex-col gap-3 rounded-lg bg-surface-2 px-3.5 py-3", !hideIntro && "mt-4")}>
        <ChipRadioGroup
          label="사용하는 AI"
          options={card.apps.map((a) => ({ value: a, label: APP_LABELS[a] }))}
          value={app}
          onChange={chooseApp}
          testId="app-chips"
        />
        <ConditionBadges conditions={conditions} advanced={advanced} />
        {cats.length > 1 && category && (
          <ChipRadioGroup
            label="관심 분야"
            options={cats.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            value={category}
            onChange={chooseCategory}
            testId="category-chips"
          />
        )}
      </div>

      <Section n={++n} title="무엇을 배우나요?" testId="practice-learn">
        <p className="text-[15px] leading-relaxed text-fg">{card.learn?.trim() || card.outcome}</p>
      </Section>

      {card.prerequisites && card.prerequisites.length > 0 && (
        <Section n={++n} title="시작하기 전에 무엇이 필요한가요?" testId="practice-prereq">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px] leading-relaxed text-fg">
            {card.prerequisites.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section n={++n} title="순서대로 따라 해 보세요." testId="practice-guide">
        <p className="mb-1 text-[13px] font-semibold text-fg-muted">
          <span aria-hidden="true" className="text-accent-ink">
            ①
          </span>{" "}
          가는 길 · {r.appLabel}
        </p>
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
        <ol className="mt-3 flex flex-col gap-2" aria-label="해 보는 순서">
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
      </Section>

      {r.send && (
        <Section n={++n} title="이렇게 질문해 보세요." testId="practice-send">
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

      <Section n={++n} title="결과를 확인해 보세요." testId="practice-check">
        <p className="text-[15px] leading-relaxed text-fg">{r.check}</p>
        <p className="mt-2 flex gap-2 text-[15px] leading-relaxed text-fg" data-testid="practice-success">
          <span aria-hidden="true" className="mt-[3px] flex shrink-0 text-accent-ink">
            <IconCheck size={16} strokeWidth={2.25} />
          </span>
          <span>
            <span className="font-semibold">이렇게 되면 성공</span> · {r.success}
          </span>
        </p>
      </Section>

      {card.otherUses && card.otherUses.length > 0 && (
        <Section n={++n} title="다른 상황에도 활용해 보세요." testId="practice-other-uses">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px] leading-relaxed text-fg">
            {card.otherUses.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </Section>
      )}

      {card.troubleshooting && card.troubleshooting.length > 0 && (
        <div className="mt-5" data-testid="practice-troubleshooting">
          <h4 className="text-[15px] font-bold text-fg">막히면 이렇게 해 보세요</h4>
          <ul className="mt-1.5 flex flex-col gap-2 text-[14px] leading-relaxed">
            {card.troubleshooting.map((t, i) => (
              <li key={i} className="rounded-md border border-border px-3.5 py-2.5">
                <p className="font-semibold text-fg">{t.problem}</p>
                <p className="mt-0.5 text-fg-muted">{t.fix}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {cautions.length > 0 && (
        <div className="mt-4 rounded-md border border-border px-3.5 py-3 text-[14px] leading-relaxed text-fg-muted" data-testid="practice-cautions">
          <p className="flex items-center gap-2 font-semibold text-fg">
            <span aria-hidden="true" className="flex shrink-0">
              <IconInfo size={16} />
            </span>
            주의
          </p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
            {cautions.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <TermLinks cardId={card.id} terms={terms} />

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
 * 목록용 실습 카드 (기본은 접힘: 제목 · 과정·유형·시간 · 설명 · 실습을 마치면 · 실습 완료 · '실습 시작하기').
 * 주소 해시가 #pcard-<id>이면 펼친다.
 */
export function PracticeCardItem(props: PracticeCardProps & { titleAs?: "h3" | "h4" }) {
  const { card, courseLabel, titleAs: Title = "h3", defaultCategory = "work" } = props;
  const uid = useId();
  const prefs = usePracticePrefs();
  const category = pickCategory(card, prefs?.category, defaultCategory);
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
      <CardIntro card={card} category={category} />
      <PracticeDoneToggle cardId={card.id} title={card.title} className="mt-3" />
      <div className="mt-3 border-t border-border pt-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${uid}-body`}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between text-[15px] font-medium text-fg"
          data-testid="practice-more"
        >
          <span>{open ? "접기" : "실습 시작하기"}</span>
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

/** 실습 목록·탭 맨 위에 한 번: 요금제 안내 (실습별 이용 조건은 카드 안 배지) */
export function PlanNotice({ className }: { className?: string }) {
  return (
    <div className={cn("flex gap-2 rounded-md border border-border px-3.5 py-3 text-[13px] leading-relaxed text-fg-muted", className)} data-testid="plan-notice">
      <span aria-hidden="true" className="mt-[3px] flex shrink-0">
        <IconInfo size={15} />
      </span>
      <span>{PRACTICE_PAGE_COPY.planNotice}</span>
    </div>
  );
}

function ConceptTermLink({ id, title }: { id: string; title: string }) {
  const onClick = useGlossaryLink(id, null);
  return (
    <Link href={glossaryTermHref(id)} onClick={onClick} className="underline decoration-border-strong underline-offset-4" data-testid="concept-term-link">
      {title}
    </Link>
  );
}

/**
 * 활용 과정 맨 위: 메모리 · 프로젝트 · 스킬 비교 (3개 짧은 카드, 모바일은 세로로 쌓는다).
 * 제목은 용어집 용어로 연결(링크할 용어 id가 있을 때만).
 */
export function ConceptCompare({ termIds, className }: { termIds: Partial<Record<"memory" | "project" | "skill", string>>; className?: string }) {
  return (
    <section aria-labelledby="concept-compare-title" className={className} data-testid="concept-compare">
      <h3 id="concept-compare-title" className="text-[15px] font-bold text-fg">
        메모리, 프로젝트, 스킬은 뭐가 다를까요?
      </h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-3">
        {CONCEPT_COMPARE.map((c) => {
          const id = termIds[c.key];
          return (
            <li key={c.key} className="rounded-lg border border-border bg-surface px-3.5 py-3" data-testid="concept-card" data-concept={c.key}>
              <p className="text-[15px] font-semibold text-fg">
                {id ? (
                  <ConceptTermLink id={id} title={c.title} />
                ) : (
                  c.title
                )}
              </p>
              <p className="mt-0.5 text-[14px] leading-snug text-fg">{c.what}</p>
              <p className="mt-1 text-[13px] leading-snug text-fg-muted">예: {c.example}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
