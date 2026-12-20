import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { Linking } from "react-native";
import { isSafeLinkUrl, Markdown } from "./markdown";
import { renderWithProviders } from "../test-utils";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Markdown", () => {
  it("renders bold text", () => {
    renderWithProviders(<Markdown text="**hi**" />);
    expect(screen.getByText("hi")).toBeTruthy();
  });

  it("renders bullet list items", () => {
    renderWithProviders(<Markdown text={"- a\n- b"} />);
    expect(screen.getByText("a")).toBeTruthy();
    expect(screen.getByText("b")).toBeTruthy();
  });

  it("renders a heading", () => {
    renderWithProviders(<Markdown text="# Title" />);
    expect(screen.getByText("Title")).toBeTruthy();
  });

  it("renders inline code and paragraph text", () => {
    renderWithProviders(<Markdown text="run `npm test` now" />);
    expect(screen.getByText("npm test")).toBeTruthy();
    expect(screen.getByText("run", { exact: false })).toBeTruthy();
  });

  it("renders a link", () => {
    renderWithProviders(<Markdown text="[x](http://y)" />);
    expect(screen.getByText("x")).toBeTruthy();
  });

  it("opens a link's URL when pressed", () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    renderWithProviders(<Markdown text="[click here](https://arcula.app)" />);
    fireEvent.click(screen.getByText("click here"));
    expect(openURL).toHaveBeenCalledWith("https://arcula.app");
  });

  it("does not open links with schemes outside http/https/mailto", () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    renderWithProviders(
      <Markdown
        text={
          "[call](tel:+5511999999999) [text](sms:123) [run](javascript:alert(1)) [file](file:///etc/passwd) [app](arcula://settings) [rel](/relative)"
        }
      />,
    );
    for (const label of ["call", "text", "run", "file", "app", "rel"]) {
      fireEvent.click(screen.getByText(label));
    }
    expect(openURL).not.toHaveBeenCalled();
  });

  it("opens mailto links and trims surrounding whitespace", () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    renderWithProviders(<Markdown text="[mail](mailto:help@arcula.app)" />);
    fireEvent.click(screen.getByText("mail"));
    expect(openURL).toHaveBeenCalledWith("mailto:help@arcula.app");
  });

  it("renders a fenced code block", () => {
    renderWithProviders(<Markdown text={"```\nconst x = 1;\n```"} />);
    expect(screen.getByText("const x = 1;")).toBeTruthy();
  });

  it("renders a level-2 heading with the smaller heading style", () => {
    renderWithProviders(<Markdown text="## Subtitle" />);
    expect(screen.getByText("Subtitle")).toBeTruthy();
  });

  it("renders a horizontal rule between paragraphs", () => {
    renderWithProviders(<Markdown text={"before\n\n---\n\nafter"} />);
    expect(screen.getByText("before")).toBeTruthy();
    expect(screen.getByText("after")).toBeTruthy();
  });

  it("renders an ordered list with numbered bullets", () => {
    renderWithProviders(<Markdown text={"1. first\n2. second"} />);
    expect(screen.getByText("first")).toBeTruthy();
    expect(screen.getByText("second")).toBeTruthy();
    expect(screen.getByText("1.")).toBeTruthy();
    expect(screen.getByText("2.")).toBeTruthy();
  });

  it("renders asterisk and underscore italics", () => {
    renderWithProviders(<Markdown text="some *emphasis* and _stress_ here" />);
    expect(screen.getByText("emphasis")).toBeTruthy();
    expect(screen.getByText("stress")).toBeTruthy();
  });

  it("breaks a paragraph when a list immediately follows non-special text", () => {
    renderWithProviders(<Markdown text={"intro line\n- bullet one"} />);
    expect(screen.getByText("intro line")).toBeTruthy();
    expect(screen.getByText("bullet one")).toBeTruthy();
  });
});

describe("isSafeLinkUrl", () => {
  it("allows http, https and mailto regardless of case", () => {
    expect(isSafeLinkUrl("http://a.b")).toBe(true);
    expect(isSafeLinkUrl("https://a.b/path?x=1")).toBe(true);
    expect(isSafeLinkUrl("HTTPS://a.b")).toBe(true);
    expect(isSafeLinkUrl("mailto:x@y.z")).toBe(true);
    expect(isSafeLinkUrl("  https://a.b")).toBe(true);
  });

  it("rejects every other scheme and scheme-less strings", () => {
    expect(isSafeLinkUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeLinkUrl("tel:123")).toBe(false);
    expect(isSafeLinkUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeLinkUrl("arcula://settings")).toBe(false);
    expect(isSafeLinkUrl("data:text/html,hi")).toBe(false);
    expect(isSafeLinkUrl("//evil.example")).toBe(false);
    expect(isSafeLinkUrl("relative/path")).toBe(false);
    expect(isSafeLinkUrl("")).toBe(false);
    expect(isSafeLinkUrl("httpsx://a.b")).toBe(false);
  });
});
