"use client";

import Link from "next/link";
import { useState } from "react";
import { cn, IconArrowRight, IconCheck, IconLink } from "@/components/ui";
import {
  completionDateLabel,
  completionShareText,
  completionSummaryLine,
  COURSE_LABELS,
  courseHref,
  nextCourse,
} from "@/lib/course";
import { decodeDiagnosis } from "@/lib/diagnosis-state";
import { completionOf, type CourseCompletion } from "@/lib/saved";
import { SITE_NAME } from "@/lib/site";
import type { Level } from "@/types";
import { switchCurrentCourse } from "./CurrentCourse";
import { copyText } from "./saved/clipboard";
import { showToast } from "./saved/toast";
import { useSaved } from "./saved/use-saved";

/** 공유: Web Share API(주소 포함) → 안 되면 링크 복사 */
export async function shareCompletion(course: Level, url: string): Promise<"shared" | "copied" | "failed" | "cancelled"> {
  const text = completionShareText(course);
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  if (nav?.share) {
    try {
      await nav.share({ title: SITE_NAME, text, url });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
      /* 아래 복사로 */
    }
  }
  const ok = await copyText(url);
  showToast(ok ? "링크를 복사했어요" : "복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.", ok ? "ok" : "error");
  return ok ? "copied" : "failed";
}

const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

/** 수료 카드를 그림(PNG)으로 그린다. 화면의 밝기(다크/라이트)와 같은 색을 쓴다 */
export function drawCompletionCard(c: CourseCompletion, dark: boolean): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  if (!g) return canvas;
  // globals.css 토큰과 같은 값 (캔버스는 CSS 변수를 못 읽는다)
  const bg = dark ? "#0f1513" : "#faf8f4";
  const fg = dark ? "#eef2ef" : "#1b1f1d";
  const muted = dark ? "#a9b8b1" : "#4f5a55";
  const brand = dark ? "#7fc4ae" : "#1f4d43";
  const accent = dark ? "#f5c25e" : "#f2b33d";
  const accentInk = brand;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = brand;
  g.lineWidth = 6;
  const r = 56;
  g.beginPath();
  if (typeof g.roundRect === "function") g.roundRect(60, 60, W - 120, H - 120, r);
  else g.rect(60, 60, W - 120, H - 120);
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = muted;
  g.font = `600 36px ${FONT}`;
  g.fillText(SITE_NAME, W / 2, 190);
  // 배지
  g.fillStyle = accent;
  g.beginPath();
  g.arc(W / 2, 360, 96, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = dark ? "#0f1513" : "#1b1f1d";
  g.lineWidth = 16;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(W / 2 - 44, 362);
  g.lineTo(W / 2 - 10, 396);
  g.lineTo(W / 2 + 48, 330);
  g.stroke();
  g.fillStyle = fg;
  g.font = `800 92px ${FONT}`;
  g.fillText(`${COURSE_LABELS[c.course]} 수료`, W / 2, 590);
  g.fillStyle = muted;
  g.font = `500 38px ${FONT}`;
  g.fillText(completionDateLabel(c.completedAt), W / 2, 660);
  g.fillStyle = accentInk;
  g.font = `700 44px ${FONT}`;
  g.fillText(completionSummaryLine(c), W / 2, 780);
  if (c.highlights.length > 0) {
    g.fillStyle = muted;
    g.font = `600 34px ${FONT}`;
    g.fillText("이번 과정에서 해 본 것", W / 2, 890);
    g.fillStyle = fg;
    g.font = `600 40px ${FONT}`;
    c.highlights.forEach((h, i) => {
      const t = [...h].length > 22 ? `${[...h].slice(0, 21).join("")}…` : h;
      g.fillText(t, W / 2, 960 + i * 64);
    });
  }
  g.fillStyle = muted;
  g.font = `500 30px ${FONT}`;
  g.fillText("ai-lecture-guide.vercel.app", W / 2, H - 120);
  return canvas;
}

async function saveImage(c: CourseCompletion) {
  try {
    const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    const canvas = drawCompletionCard(c, dark);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) throw new Error("no blob");
    const name = `ai-lecture-guide-${c.course}-course.png`;
    const file = typeof File !== "undefined" ? new File([blob], name, { type: "image/png" }) : null;
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${COURSE_LABELS[c.course]} 수료` });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast("이미지를 저장했어요", "ok");
  } catch {
    showToast("이미지를 만들지 못했어요. 화면을 캡처해 주세요.", "error", 3600);
  }
}

/**
 * 과정 수료 카드 (/complete?c=<과정>). 내 학습함의 수료 기록으로 그린다.
 * 아이폰 세로 캡처에 맞춘 가운데 정렬 카드: 앱 이름 · 배지 · "{과정} 수료" · 날짜 · 요약 · 해 본 것 3가지.
 * 축하 효과는 없다. 버튼: 다음 과정 시작하기 · 공유하기 · 이미지로 저장.
 */
export function CourseCompletionView({ course }: { course: Level }) {
  const { state, ready, available } = useSaved();
  const [busy, setBusy] = useState(false);
  const record = ready && available ? completionOf(state, course) : undefined;

  if (!ready) return <div className="min-h-[70svh]" aria-busy="true" />;

  if (!record) {
    return (
      <div className="mx-auto max-w-[360px] py-16 text-center" data-testid="completion-empty">
        <p className="text-[19px] font-bold text-fg">아직 {COURSE_LABELS[course]} 수료 기록이 없어요</p>
        <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">
          로드맵의 단계마다 강의 1개와 실습 1개를 마치면 수료 카드가 생겨요.
        </p>
        <Link
          href={state.lastDiagnosis?.href ?? "/diagnosis"}
          className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-[15px] font-semibold text-ink-fg"
        >
          {state.lastDiagnosis ? "로드맵으로 가기" : "나에게 맞는 학습 찾기"}
          <IconArrowRight size={16} strokeWidth={2} />
        </Link>
      </div>
    );
  }

  const diagnosis = record.href ? decodeDiagnosis(record.href.slice(record.href.indexOf("?"))) : null;
  const next = nextCourse(course);
  const nextHref = next && diagnosis ? courseHref(diagnosis, next) : null;
  const roadmapHref = record.href ?? state.lastDiagnosis?.href ?? "/diagnosis";
  const shareUrl = () => new URL(record.href ?? "/", window.location.origin).toString();

  return (
    <div className="flex flex-col items-center pt-6 pb-10">
      <article
        aria-labelledby="completion-title"
        className="w-full max-w-[360px] rounded-[28px] border-2 border-brand bg-surface px-7 pt-8 pb-8 text-center"
        data-testid="completion-card"
      >
        <p className="text-[13px] font-semibold tracking-[0.02em] text-fg-muted">{SITE_NAME}</p>
        <span aria-hidden="true" className="mx-auto mt-6 flex size-[72px] items-center justify-center rounded-full bg-accent text-accent-fg">
          <IconCheck size={36} strokeWidth={2.5} />
        </span>
        <h1 id="completion-title" className="mt-5 text-[32px] font-extrabold leading-tight tracking-[-0.03em] text-fg" data-testid="completion-title">
          {COURSE_LABELS[course]} 수료
        </h1>
        <p className="mt-1.5 text-[15px] text-fg-muted tabular-nums" data-testid="completion-date">
          {completionDateLabel(record.completedAt)}
        </p>
        <p className="mt-6 border-t border-border pt-5 text-[17px] font-bold text-brand tabular-nums" data-testid="completion-summary">
          {completionSummaryLine(record)}
        </p>
        {record.highlights.length > 0 && (
          <div className="mt-5">
            <p className="text-[13px] font-semibold text-fg-muted">이번 과정에서 해 본 것</p>
            <ol className="mt-2 flex flex-col gap-1.5" data-testid="completion-highlights">
              {record.highlights.map((h) => (
                <li key={h} className="text-[16px] font-semibold leading-snug text-fg break-keep">
                  {h}
                </li>
              ))}
            </ol>
          </div>
        )}
        <p className="mt-7 text-[12px] text-fg-muted">ai-lecture-guide.vercel.app</p>
      </article>

      <div className="mt-6 flex w-full max-w-[360px] flex-col gap-2.5">
        {nextHref && next ? (
          <Link
            href={nextHref}
            onClick={() => switchCurrentCourse(next)}
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-[16px] font-semibold text-ink-fg transition-colors duration-200 hover:bg-ink-hover"
            data-testid="completion-next"
          >
            다음 과정 시작하기 · {COURSE_LABELS[next]}
            <IconArrowRight size={17} strokeWidth={2} />
          </Link>
        ) : (
          <Link
            href={roadmapHref}
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-[16px] font-semibold text-ink-fg"
            data-testid="completion-roadmap"
          >
            로드맵으로 돌아가기
          </Link>
        )}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={async () => {
              setBusy(true);
              await shareCompletion(course, shareUrl());
              setBusy(false);
            }}
            disabled={busy}
            className={cn(
              "inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full border border-border-strong px-4 text-[15px] font-semibold text-fg",
              busy && "opacity-60",
            )}
            data-testid="completion-share"
          >
            <IconLink size={16} />
            공유하기
          </button>
          <button
            type="button"
            onClick={() => saveImage(record)}
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-border-strong px-4 text-[15px] font-semibold text-fg"
            data-testid="completion-image"
          >
            이미지로 저장
          </button>
        </div>
        {nextHref && (
          <Link href={roadmapHref} className="mt-1 inline-flex min-h-11 items-center justify-center text-[14px] font-medium text-fg-muted underline underline-offset-4">
            {COURSE_LABELS[course]} 로드맵 다시 보기
          </Link>
        )}
      </div>
    </div>
  );
}
