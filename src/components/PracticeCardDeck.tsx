"use client";

import type { ReactNode } from "react";
import { countDoneToday } from "@/lib/card-deck";
import { practiceStepAnchorId } from "@/lib/journey";
import { practiceCardAnchorId } from "@/lib/practice-cards-ui";
import { addRef, removeRef } from "@/lib/saved";
import type { LifeCategory, PracticeCard } from "@/types";
import { CardDeck, type DeckEndContext, type DeckItem } from "./CardDeck";
import { PracticeCardBody, PracticeCardItem, type PracticeCardLecture, type PracticeCardLink, type PracticeCardTerm } from "./PracticeCardView";
import { DoneLine, EndLinkItems, type DeckLink } from "./deck-parts";
import { applySaved } from "./saved/SaveToggle";
import { nowIso, useSaved } from "./saved/use-saved";

export interface PracticeDeckEntry {
  card: PracticeCard;
  stepNumber: number;
  stepLabel: string;
  lectures: PracticeCardLecture[];
  terms?: PracticeCardTerm[];
  next?: PracticeCardLink;
}

interface Item extends DeckItem {
  e: PracticeDeckEntry;
}

/**
 * 결과 화면 실습 탭: 지금 과정의 실습 2.0 카드를 한 장씩(기본) ↔ 전체 목록.
 * 순서 = 카드 순서(1→1단계, 2→2단계, 3·4→3단계). 완료는 내 학습함 `practiceDone`.
 */
export function PracticeCardDeck({
  storageKey,
  entries,
  courseLabel,
  defaultCategory,
  hubHref,
  links,
  journey,
}: {
  storageKey: string;
  entries: PracticeDeckEntry[];
  courseLabel: string;
  defaultCategory: LifeCategory;
  hubHref: string;
  links: DeckLink[];
  /** 과정 지도 · 내 학습 여정 (실습이 첫 탭일 때) */
  journey?: ReactNode;
}) {
  const { state, ready, available } = useSaved();
  const loaded = ready && available;
  const doneIds = ready ? new Set(state.practiceDone.map((p) => p.id)) : null;
  const ids = entries.map((e) => e.card.id);

  const items: Item[] = entries.map((e, i) => ({
    id: e.card.id,
    anchors:
      i === 0 || entries[i - 1].stepNumber !== e.stepNumber
        ? [practiceCardAnchorId(e.card.id), practiceStepAnchorId(e.stepNumber)]
        : [practiceCardAnchorId(e.card.id)],
    e,
  }));

  const groups = [...new Set(entries.map((e) => e.stepNumber))].map((n) => ({
    number: n,
    label: entries.find((e) => e.stepNumber === n)!.stepLabel,
    items: entries.filter((e) => e.stepNumber === n),
  }));

  const list = (
    <>
      {journey}
      <h2 className="mt-8 text-[19px] font-bold tracking-[-0.02em] text-fg">{courseLabel} 실습</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-fg-muted">
        단계마다 실습 1개를 마치면 그 단계의 실습 조건이 채워져요. 나머지는 더 하기(선택)예요.
      </p>
      {groups.map((g) => (
        <section
          key={g.number}
          id={practiceStepAnchorId(g.number)}
          aria-labelledby={`practice-step-${g.number}`}
          className="mt-6 scroll-mt-20"
          data-testid="practice-step"
        >
          <h3 id={`practice-step-${g.number}`} className="text-[15px] font-semibold text-fg-muted">
            {g.number}단계 · {g.label}
          </h3>
          <div className="mt-2.5 flex flex-col gap-3">
            {g.items.map((e) => (
              <PracticeCardItem
                key={e.card.id}
                card={e.card}
                courseLabel={courseLabel}
                defaultCategory={defaultCategory}
                lectures={e.lectures}
                terms={e.terms}
                next={e.next}
                titleAs="h4"
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );

  const doneTotal = loaded ? ids.filter((id) => doneIds?.has(id)).length : 0;
  const today = loaded
    ? countDoneToday(
        ids,
        state.practiceDone.map((p) => ({ id: p.id, at: p.savedAt })),
        new Date(),
      )
    : 0;

  const renderEnd = ({ headingId }: DeckEndContext) => (
    <div data-testid="practice-end">
      <h3 id={headingId} tabIndex={-1} className="text-[22px] font-bold leading-snug tracking-[-0.02em] text-fg outline-none">
        {today > 0
          ? `오늘 ${today}개 해냈어요`
          : doneTotal === ids.length && ids.length > 0
            ? "실습을 모두 마쳤어요"
            : "마지막 카드까지 봤어요"}
      </h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-fg-muted" data-testid="practice-end-line">
        {ids.length}개 중 {doneTotal}개를 완료했어요.{" "}
        {doneTotal < ids.length ? "건너뛴 실습은 언제든 다시 해 볼 수 있어요." : "잘하셨어요. 천천히 다음 걸음을 골라 보세요."}
      </p>
    </div>
  );

  return (
    <CardDeck
      kind="practice"
      storageKey={storageKey}
      title={`${courseLabel} 실습`}
      counterLabel="실습"
      items={items}
      doneIds={doneIds}
      primaryLabel={(_, done) => (done ? null : "실습 완료")}
      onComplete={(it, done) => {
        if (done) return true;
        if (!ready) return false;
        return applySaved((s) => addRef(s, "practiceDone", it.id, nowIso()), "실습 완료! 내 학습함에 기록했어요");
      }}
      renderCard={(it, ctx) => (
        <>
          <p className="-mt-1 text-[13px] text-fg-muted">
            {it.e.stepNumber}단계 · {it.e.stepLabel}
          </p>
          <h3
            id={ctx.headingId}
            tabIndex={-1}
            className="mt-0.5 text-[20px] font-bold leading-snug tracking-[-0.02em] text-fg outline-none"
            data-testid="deck-card-title"
          >
            {it.e.card.title}
          </h3>
          {ctx.done && (
            <DoneLine
              text="완료한 실습이에요"
              undo="완료 취소"
              onUndo={() => applySaved((s) => removeRef(s, "practiceDone", it.id), "완료 표시를 지웠어요")}
            />
          )}
          <div className="mt-2">
            {ctx.current && (
              <PracticeCardBody
                card={it.e.card}
                courseLabel={courseLabel}
                defaultCategory={defaultCategory}
                lectures={it.e.lectures}
                terms={it.e.terms}
                next={it.e.next}
              />
            )}
          </div>
        </>
      )}
      renderEnd={renderEnd}
      endLinks={<EndLinkItems links={[...links, { href: hubHref, label: "실습으로 배우기" }]} />}
      list={list}
      after={journey}
    />
  );
}
