"use client";

import { useEffect } from "react";
import { COURSE_LABELS } from "@/lib/course";
import { buildJourney, type JourneyStepInput } from "@/lib/journey";
import { completionOf, HIGHLIGHT_MAX, recordCourseCompletion } from "@/lib/saved";
import type { Level, StudyStyle } from "@/types";
import { showToast } from "./saved/toast";
import { nowIso, updateSaved, useSaved } from "./saved/use-saved";

/**
 * 과정을 처음 마친 순간 수료 기록을 남긴다 (그때의 요약을 남겨 두면 나중에 수료 카드로 다시 볼 수 있다).
 * 단계 쪽(/learn/*)이 모두 같이 둔다 → 마지막 실습을 마친 쪽에서도 바로 기록된다. 아무것도 그리지 않는다.
 * 수료 규칙은 lib/journey.ts: 모든 단계에서 강의 1개 + 실습 1개.
 */
export function CourseCompletionRecorder({
  course,
  steps,
  studyStyle,
  resultHref,
  titles,
}: {
  course: Level;
  steps: JourneyStepInput[];
  studyStyle: StudyStyle;
  /** 이 과정 결과 주소 (수료 기록에 남긴다) */
  resultHref: string;
  /** 수료 카드 '배운 것'에 쓰는 이름: 실습 카드 id · 강의 id → 제목 */
  titles: Record<string, string>;
}) {
  const { state, ready, available } = useSaved();
  const loaded = ready && available;
  const journey = buildJourney(course, steps, loaded ? state : null, studyStyle);
  const recorded = loaded ? completionOf(state, course) : undefined;

  useEffect(() => {
    if (!loaded || !journey.allDone || recorded) return;
    const done = new Set(state.practiceDone.map((p) => p.id));
    const doneLectures = new Set(state.lectures.filter((l) => l.status === "done").map((l) => l.id));
    const practiceTitles = steps.flatMap((s) => s.practiceIds).filter((id) => done.has(id)).map((id) => titles[id]);
    const lectureTitles = steps.flatMap((s) => s.lectureIds).filter((id) => doneLectures.has(id)).map((id) => titles[id]);
    const highlights = [...new Set([...practiceTitles, ...lectureTitles].filter(Boolean))].slice(0, HIGHLIGHT_MAX);
    const ok = updateSaved((s) =>
      recordCourseCompletion(
        s,
        {
          course,
          href: resultHref,
          lectures: journey.lecturesDone,
          practices: journey.practicesDone,
          concepts: journey.conceptsRead,
          highlights,
        },
        nowIso(),
      ),
    );
    if (ok) showToast(`${COURSE_LABELS[course]}을 마쳤어요`, "ok");
  }, [loaded, journey.allDone, recorded, course, resultHref, steps, titles, state, journey.lecturesDone, journey.practicesDone, journey.conceptsRead]);

  return null;
}
