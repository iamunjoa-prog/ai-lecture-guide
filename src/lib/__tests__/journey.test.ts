import { describe, expect, it } from "vitest";
import {
  buildJourney,
  journeyInputs,
  practiceStepAnchorId,
  stepAccessibleName,
  stepAnchorId,
  stepDetailLine,
  stepExtraCount,
  stepRuleLine,
  summaryLine,
  type JourneyStepInput,
} from "../journey";
import { addRef, emptySaved, setLectureStatus, setMissionStatus, type SavedState } from "../saved";

const NOW = "2026-11-27T00:00:00.000Z";

/** 1단계: 강의 a·b + 실습 p1·p2 · 2단계: 강의 c·d·e + 실습 p3 · 3단계: 강의 f (실습 없음) */
const STEPS: JourneyStepInput[] = [
  { label: "기초 다지기", lectureIds: ["a", "b"], practiceIds: ["p1", "p2"], termIds: ["t1", "t2", "t3", "t4"] },
  { label: "실전 활용", lectureIds: ["c", "d", "e"], practiceIds: ["p3"], termIds: ["t5"] },
  { label: "한 단계 더", lectureIds: ["f"], practiceIds: [], termIds: [] },
];

const progress = (fn: (s: SavedState) => SavedState): SavedState => fn(emptySaved());

describe("buildJourney — 느슨한 과정 수료 규칙", () => {
  it("저장 상태가 없으면(서버 렌더) 진행은 0, 지금 단계는 1단계", () => {
    const j = buildJourney("practitioner", STEPS, null);
    expect(j.courseLabel).toBe("응용 과정");
    expect(j.steps.map((s) => [s.number, s.label, s.complete, s.needsPractice])).toEqual([
      [1, "기초 다지기", false, true],
      [2, "실전 활용", false, true],
      [3, "한 단계 더", false, false],
    ]);
    expect(j.activeIndex).toBe(0);
    expect(j.allDone).toBe(false);
    expect(j.stepsDone).toBe(0);
  });

  it("단계 완료 = 강의 1개 '다 봤어요' + 실습 1개 '완료' (나머지는 더 하기)", () => {
    let s = progress((x) => setLectureStatus(x, "a", "done", NOW));
    let j = buildJourney("user", STEPS, s);
    expect(j.steps[0]).toMatchObject({ lectureMet: true, practiceMet: false, complete: false });
    s = addRef(s, "practiceDone", "p2", NOW);
    j = buildJourney("user", STEPS, s);
    expect(j.steps[0]).toMatchObject({ lectureMet: true, practiceMet: true, complete: true });
    expect(stepExtraCount(j.steps[0])).toBe(2); // 강의 b · 실습 p1
    expect(j.activeIndex).toBe(1);
  });

  it("강의는 '다 봤어요'만 (보고 싶어요·보는 중은 아님), 실습은 카드 '완료'만 (예전 미션 완료는 세지 않는다)", () => {
    const s = progress((x) => {
      x = setLectureStatus(x, "a", "watching", NOW);
      x = setLectureStatus(x, "b", "want", NOW);
      x = setMissionStatus(x, "p1", "done", NOW); // 예전 미션 형식 (id가 같아도 세지 않음)
      return x;
    });
    const j = buildJourney("user", STEPS, s);
    expect(j.steps[0]).toMatchObject({ lecturesDone: 0, practicesDone: 0, complete: false });
  });

  it("실습 카드가 없는 단계는 강의 1개면 완료", () => {
    const j = buildJourney("user", STEPS, progress((x) => setLectureStatus(x, "f", "done", NOW)));
    expect(j.steps[2]).toMatchObject({ needsPractice: false, complete: true });
    expect(stepRuleLine(j.steps[2])).toBe("강의 1개를 마치면 이 단계 완료예요");
    // 뒤 단계만 끝내도 지금 단계는 끝나지 않은 첫 단계
    expect(j.activeIndex).toBe(0);
  });

  it("모든 단계를 마치면 과정 수료 (allDone) + 요약 개수", () => {
    let s = emptySaved();
    for (const id of ["a", "c", "f"]) s = setLectureStatus(s, id, "done", NOW);
    for (const id of ["p1", "p3"]) s = addRef(s, "practiceDone", id, NOW);
    const j = buildJourney("user", STEPS, s);
    expect(j.steps.every((st) => st.complete)).toBe(true);
    expect(j).toMatchObject({ allDone: true, activeIndex: 3, stepsDone: 3, lecturesDone: 3, practicesDone: 2, conceptsRead: 0 });
  });

  it("용어는 저장 개수만 정보로 보여 주고 완료에는 넣지 않는다", () => {
    const j = buildJourney("user", STEPS, progress((s) => addRef(addRef(s, "terms", "t1", NOW), "terms", "t2", NOW)));
    expect(j.steps[0]).toMatchObject({ terms: 4, termsSaved: 2, complete: false });
  });

  it("중복 id는 한 번만 센다, 단계가 없으면 수료가 아니다", () => {
    const j = buildJourney("user", [{ label: "실전 활용", lectureIds: ["a", "a"], practiceIds: ["p", "p"], termIds: ["t", "t"] }], null);
    expect(j.steps[0]).toMatchObject({ lectures: 1, practices: 1, terms: 1 });
    expect(buildJourney("user", [], emptySaved())).toMatchObject({ allDone: false, activeIndex: 0 });
  });
});

describe("journeyInputs", () => {
  const steps = [
    { label: "기초 다지기", items: [{ video: { id: "a", terms: ["x", "y"] } }, { video: { id: "b" } }] },
    { label: "실전 활용", items: [{ video: { id: "c", terms: ["t1", "z"] } }, { video: { id: "d", terms: ["z"] } }] },
    { label: "한 단계 더", items: [{ video: { id: "e" } }] },
  ];
  const cards = [
    { id: "k1", order: 1 },
    { id: "k2", order: 2 },
    { id: "k3", order: 3 },
    { id: "k4", order: 4 },
  ];
  it("1단계 용어 = 시작 전 용어, 2단계부터 = 카드 핵심 용어(앞에서 센 용어 제외), 실습 카드는 순서로 단계에 (3·4 → 3단계)", () => {
    expect(journeyInputs(steps, cards, ["t1", "t2"])).toEqual([
      { label: "기초 다지기", lectureIds: ["a", "b"], practiceIds: ["k1"], termIds: ["t1", "t2"] },
      { label: "실전 활용", lectureIds: ["c", "d"], practiceIds: ["k2"], termIds: ["z"] },
      { label: "한 단계 더", lectureIds: ["e"], practiceIds: ["k3", "k4"], termIds: [] },
    ]);
  });
  it("단계가 2개(입문·심화 과정)면 3·4번째 카드도 마지막 단계", () => {
    expect(journeyInputs(steps.slice(0, 2), cards, []).map((s) => s.practiceIds)).toEqual([["k1"], ["k2", "k3", "k4"]]);
  });
});

describe("표시 문구", () => {
  it("단계 상세 한 줄 · 완료 조건 · 접근 가능한 이름", () => {
    const j = buildJourney("user", STEPS, progress((s) => setLectureStatus(s, "a", "done", NOW)));
    expect(stepDetailLine(j.steps[0])).toBe("강의 1/2 · 실습 0/2 · 용어 4");
    expect(stepDetailLine(j.steps[2])).toBe("강의 0/1");
    expect(stepRuleLine(j.steps[0])).toBe("강의 1개 + 실습 1개를 마치면 이 단계 완료예요");
    expect(stepAccessibleName(j.steps[0], true)).toBe("1단계 기초 다지기, 강의 완료, 실습 남음, 지금 할 단계");
    expect(stepAccessibleName(j.steps[2], false)).toBe("3단계 한 단계 더, 강의 남음");
  });
  it("요약 한 줄", () => {
    expect(summaryLine("입문 과정", [], 1)).toBe("입문 과정 · 분야 미정 · 목표 1개");
    expect(summaryLine("응용 과정", ["업무 자동화"], 2)).toBe("응용 과정 · 업무 자동화 · 목표 2개");
    expect(summaryLine("심화 과정", ["코딩", "데이터 분석"], 3)).toBe("심화 과정 · 코딩 외 1 · 목표 3개");
  });
  it("앵커 id", () => {
    expect(stepAnchorId(2)).toBe("step-2");
    expect(practiceStepAnchorId(3)).toBe("practice-group-3");
  });
});
