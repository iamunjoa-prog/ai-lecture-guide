import { describe, expect, it } from "vitest";
import { glossaryHrefWithReturn, safeReturnPath } from "../return-path";

describe("safeReturnPath", () => {
  it("실습·결과 아래 내부 경로는 그대로", () => {
    for (const p of ["/practice", "/practice?c=user", "/practice?c=user&a=claude#pcard-x", "/practice#pcard-x", "/result?x=1&y=2#pcard-a", "/result", "/practice/"]) {
      expect(safeReturnPath(p), p).toBe(p);
    }
  });
  it("배열이면 첫 값", () => {
    expect(safeReturnPath(["/practice?c=user", "https://evil.com"])).toBe("/practice?c=user");
  });
  it("없거나 허용하지 않는 곳은 null", () => {
    for (const p of [undefined, null, "", "/", "/glossary", "/practicefoo", "/resultx", "/saved", "practice", "/skills?from=/practice"]) {
      expect(safeReturnPath(p as string), String(p)).toBeNull();
    }
  });
  it("악의적인 값은 null", () => {
    for (const p of [
      "https://evil.com",
      "http://evil.com/practice",
      "//evil.com",
      "//evil.com/practice",
      "/\\evil.com",
      "/practice\\..\\evil",
      "\\\\evil.com",
      "javascript:alert(1)",
      "/practice/../glossary",
      "/practice//evil.com",
      "/practice\n//evil.com",
      "/practice %0a",
      " /practice",
      "/practice\t",
      "data:text/html,x",
      "/" + "a".repeat(1100),
    ]) {
      expect(safeReturnPath(p), JSON.stringify(p)).toBeNull();
    }
  });
});

describe("glossaryHrefWithReturn", () => {
  it("from을 인코딩해 붙인다", () => {
    expect(glossaryHrefWithReturn("llm", "/practice?c=user#pcard-a")).toBe("/glossary?from=%2Fpractice%3Fc%3Duser%23pcard-a#llm");
  });
  it("안전하지 않으면 from 없이", () => {
    expect(glossaryHrefWithReturn("llm", "https://evil.com")).toBe("/glossary#llm");
    expect(glossaryHrefWithReturn("llm", null)).toBe("/glossary#llm");
  });
});
