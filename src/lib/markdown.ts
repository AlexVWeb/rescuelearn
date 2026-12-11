import { marked, type Token } from "marked";

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const MARKED_OPTIONS = {
  gfm: true,
  breaks: true,
} as const;

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Vérifie qu'une URL issue d'un contenu Markdown est sûre (pas de javascript:,
 * data:, ni d'URL relative au protocole //evil.example).
 */
export function isSafeMarkdownUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (hasControlCharacter(trimmed)) return false;

  if (trimmed.startsWith("#")) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;

  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Transforme une liste numérotée écrite sur une seule ligne
 * (ex: "1. **A** : ... 2. **B** : ... 3. **C** : ...") en vraie liste Markdown
 * multi-lignes. Ignore les blocs de code clôturés et ne déclenche la séparation
 * que si au moins les étapes séquentielles "1. " et "2. " sont présentes.
 */
function normalizeSingleLineOrderedList(line: string): string {
  const firstMatch = /(?:^|(?<=[:;.]\s))1\.\s+(?=\S)(?!\d)/.exec(line);
  if (!firstMatch) return line;

  const firstIndex = firstMatch.index;
  const splitPositions: number[] = [];
  let cursor = firstIndex + firstMatch[0].length;
  let expectedNumber = 2;

  while (cursor < line.length) {
    const remainder = line.slice(cursor);
    const nextPattern = new RegExp(
      `\\s+(?=${expectedNumber}\\.\\s+(?=\\S)(?!\\d))`
    );
    const nextMatch = nextPattern.exec(remainder);
    if (!nextMatch) break;

    const matchStart = cursor + nextMatch.index;
    const itemStart = matchStart + nextMatch[0].length;
    splitPositions.push(matchStart);
    cursor = itemStart + `${expectedNumber}. `.length;
    expectedNumber += 1;
  }

  if (splitPositions.length === 0) return line;

  const items: string[] = [];
  let segmentStart = firstIndex;
  for (const pos of splitPositions) {
    items.push(line.slice(segmentStart, pos).trim());
    segmentStart = pos;
  }
  items.push(line.slice(segmentStart).trim());

  const prefix = line.slice(0, firstIndex).trimEnd();
  const listBlock = items.join("\n");
  return prefix ? `${prefix}\n\n${listBlock}` : listBlock;
}

export function normalizeInlineOrderedLists(markdown: string): string {
  if (!markdown) return "";

  const lines = markdown.split(/\r?\n/);
  const result: string[] = [];
  let inFence = false;
  let fenceChar = "";

  for (const line of lines) {
    const trimmed = line.trimStart();
    if (!inFence && (trimmed.startsWith("```") || trimmed.startsWith("~~~"))) {
      inFence = true;
      fenceChar = trimmed.slice(0, 3);
      result.push(line);
      continue;
    }
    if (inFence) {
      if (trimmed.startsWith(fenceChar)) {
        inFence = false;
        fenceChar = "";
      }
      result.push(line);
      continue;
    }

    result.push(normalizeSingleLineOrderedList(line));
  }

  return result.join("\n");
}

export function parseMarkdownTokens(markdown: string): Token[] {
  if (!markdown) return [];
  const normalized = normalizeInlineOrderedLists(markdown);
  return marked.lexer(normalized, MARKED_OPTIONS);
}

export function parseInlineMarkdownTokens(markdown: string): Token[] {
  if (!markdown) return [];
  return marked.Lexer.lexInline(markdown, MARKED_OPTIONS);
}
