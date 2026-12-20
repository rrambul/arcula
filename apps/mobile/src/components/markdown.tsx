import { Fragment, type ReactNode } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { spacing, type ThemeColors } from "../lib/theme";
import { useThemedStyles } from "../lib/theme-context";

/**
 * Minimal Markdown renderer for assistant replies. Supports headings, bold,
 * italic, inline code, fenced code blocks, ordered/unordered lists, links and
 * horizontal rules — a mobile-safe subset, no external dependency. Anything it
 * doesn't recognize renders as plain text.
 */
const SAFE_LINK_SCHEMES = ["http:", "https:", "mailto:"];

/**
 * Links come from model output, so only hand the OS schemes that open a
 * browser or mail client. Anything else (tel:, sms:, file:, app schemes,
 * javascript:) is rendered as text and ignored on press.
 */
export function isSafeLinkUrl(url: string): boolean {
  const scheme = /^\s*([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase();
  return scheme !== undefined && SAFE_LINK_SCHEMES.includes(`${scheme}:`);
}

function openLink(url: string): void {
  if (!isSafeLinkUrl(url)) return;
  void Linking.openURL(url.trim());
}

export function Markdown({ text }: { text: string }) {
  const { styles } = useThemedStyles(makeStyles);
  const blocks = parseBlocks(text);
  return (
    <View style={styles.root}>
      {blocks.map((block, i) => (
        <Block key={i} block={block} styles={styles} />
      ))}
    </View>
  );
}

type Block =
  | { kind: "h"; level: number; text: string }
  | { kind: "p"; text: string }
  | { kind: "code"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "hr" };

function parseBlocks(input: string): Block[] {
  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        code.push(lines[i] ?? "");
        i++;
      }
      i++; // skip closing fence
      blocks.push({ kind: "code", text: code.join("\n") });
      continue;
    }
    if (trimmed === "") {
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: "hr" });
      i++;
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (heading) {
      // Both groups always take part in a match; the defaults only satisfy the type.
      const [, hashes = "", text = ""] = heading;
      blocks.push({ kind: "h", level: hashes.length, text });
      i++;
      continue;
    }
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^[-*+]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }
    // Paragraph: gather consecutive non-empty, non-special lines.
    const para: string[] = [];
    while (i < lines.length) {
      const t = (lines[i] ?? "").trim();
      if (
        t === "" ||
        t.startsWith("```") ||
        /^#{1,4}\s+/.test(t) ||
        /^[-*+]\s+/.test(t) ||
        /^\d+\.\s+/.test(t) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t)
      ) {
        break;
      }
      para.push(t);
      i++;
    }
    blocks.push({ kind: "p", text: para.join(" ") });
  }
  return blocks;
}

function Block({ block, styles }: { block: Block; styles: ReturnType<typeof makeStyles> }) {
  switch (block.kind) {
    case "h":
      return (
        <Text style={[styles.heading, block.level <= 1 ? styles.h1 : styles.h2]}>
          <Inline text={block.text} styles={styles} />
        </Text>
      );
    case "code":
      return (
        <View style={styles.codeBlock}>
          <Text style={styles.codeText}>{block.text}</Text>
        </View>
      );
    case "hr":
      return <View style={styles.hr} />;
    case "ul":
      return (
        <View style={styles.list}>
          {block.items.map((it, i) => (
            <View key={i} style={styles.li}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.liText}>
                <Inline text={it} styles={styles} />
              </Text>
            </View>
          ))}
        </View>
      );
    case "ol":
      return (
        <View style={styles.list}>
          {block.items.map((it, i) => (
            <View key={i} style={styles.li}>
              <Text style={styles.bullet}>{i + 1}.</Text>
              <Text style={styles.liText}>
                <Inline text={it} styles={styles} />
              </Text>
            </View>
          ))}
        </View>
      );
    default:
      return (
        <Text style={styles.paragraph}>
          <Inline text={block.text} styles={styles} />
        </Text>
      );
  }
}

/** Parses inline bold/italic/code/links into styled Text spans. */
function Inline({
  text,
  styles,
}: {
  text: string;
  styles: ReturnType<typeof makeStyles>;
}): ReactNode {
  const tokens: ReactNode[] = [];
  const regex =
    /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(_([^_]+)_)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)]+)\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) {
      tokens.push(<Fragment key={key++}>{text.slice(last, match.index)}</Fragment>);
    }
    if (match[2] !== undefined) {
      tokens.push(
        <Text key={key++} style={styles.bold}>
          {match[2]}
        </Text>,
      );
    } else if (match[4] !== undefined) {
      tokens.push(
        <Text key={key++} style={styles.italic}>
          {match[4]}
        </Text>,
      );
    } else if (match[6] !== undefined) {
      tokens.push(
        <Text key={key++} style={styles.italic}>
          {match[6]}
        </Text>,
      );
    } else if (match[8] !== undefined) {
      tokens.push(
        <Text key={key++} style={styles.codeInline}>
          {match[8]}
        </Text>,
      );
    } else if (match[10] !== undefined && match[11] !== undefined) {
      const url = match[11];
      tokens.push(
        <Text key={key++} style={styles.link} onPress={() => openLink(url)}>
          {match[10]}
        </Text>,
      );
    }
    last = regex.lastIndex;
  }
  if (last < text.length) {
    tokens.push(<Fragment key={key++}>{text.slice(last)}</Fragment>);
  }
  return <>{tokens}</>;
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: { gap: spacing.sm },
    paragraph: { fontSize: 15, lineHeight: 21, color: colors.foreground },
    heading: { color: colors.foreground, fontWeight: "700" },
    h1: { fontSize: 18 },
    h2: { fontSize: 16 },
    bold: { fontWeight: "700" },
    italic: { fontStyle: "italic" },
    link: { color: colors.primary, textDecorationLine: "underline" },
    codeInline: { fontFamily: "monospace", backgroundColor: colors.muted, fontSize: 14 },
    codeBlock: { backgroundColor: colors.muted, borderRadius: 8, padding: spacing.md },
    codeText: { fontFamily: "monospace", fontSize: 13, color: colors.foreground },
    hr: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
      marginVertical: spacing.xs,
    },
    list: { gap: spacing.xs },
    li: { flexDirection: "row", gap: spacing.sm },
    bullet: { fontSize: 15, color: colors.mutedForeground, minWidth: 16 },
    liText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.foreground },
  });
