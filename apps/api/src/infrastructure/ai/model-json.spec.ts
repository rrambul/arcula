import { parseModelJson, stripCodeFences } from "./model-json";

describe("stripCodeFences", () => {
  it("removes a ```json fence and trims", () => {
    expect(stripCodeFences('  ```json\n{"a":1}\n```  ')).toBe('{"a":1}');
  });

  it("removes a bare ``` fence, case-insensitively", () => {
    expect(stripCodeFences("```JSON\n[1]\n```")).toBe("[1]");
    expect(stripCodeFences("```\n[1]\n```")).toBe("[1]");
  });

  it("leaves unfenced text alone apart from trimming", () => {
    expect(stripCodeFences("\n plain text \n")).toBe("plain text");
  });
});

describe("parseModelJson", () => {
  it("parses fenced and unfenced JSON", () => {
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson("[1, 2]")).toEqual([1, 2]);
    expect(parseModelJson('"text"')).toBe("text");
  });

  it("returns null when the text is not JSON", () => {
    expect(parseModelJson("not json")).toBeNull();
    expect(parseModelJson("")).toBeNull();
    expect(parseModelJson("```json\n{oops}\n```")).toBeNull();
  });
});
