"use client";

import React from "react";
import type { Token, Tokens } from "marked";
import {
  isSafeMarkdownUrl,
  parseInlineMarkdownTokens,
  parseMarkdownTokens,
} from "@/lib/markdown";

interface MarkdownContentProps {
  content: string;
  inline?: boolean;
  className?: string;
}

function renderInlineTokens(
  tokens: Token[] | undefined,
  keyPrefix: string
): React.ReactNode {
  if (!tokens || tokens.length === 0) return null;

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;

    switch (token.type) {
      case "text": {
        const textToken = token as Tokens.Text;
        if (textToken.tokens && textToken.tokens.length > 0) {
          return (
            <React.Fragment key={key}>
              {renderInlineTokens(textToken.tokens, key)}
            </React.Fragment>
          );
        }
        return <React.Fragment key={key}>{textToken.text}</React.Fragment>;
      }
      case "escape": {
        const escapeToken = token as Tokens.Escape;
        return <React.Fragment key={key}>{escapeToken.text}</React.Fragment>;
      }
      case "strong": {
        const strongToken = token as Tokens.Strong;
        return (
          <strong key={key}>
            {renderInlineTokens(strongToken.tokens, key)}
          </strong>
        );
      }
      case "em": {
        const emToken = token as Tokens.Em;
        return <em key={key}>{renderInlineTokens(emToken.tokens, key)}</em>;
      }
      case "del": {
        const delToken = token as Tokens.Del;
        return <del key={key}>{renderInlineTokens(delToken.tokens, key)}</del>;
      }
      case "codespan": {
        const codeToken = token as Tokens.Codespan;
        return <code key={key}>{codeToken.text}</code>;
      }
      case "br":
        return <br key={key} />;
      case "link": {
        const linkToken = token as Tokens.Link;
        const children = renderInlineTokens(linkToken.tokens, key);
        if (!isSafeMarkdownUrl(linkToken.href)) {
          return <React.Fragment key={key}>{children}</React.Fragment>;
        }
        const isExternal = /^https?:\/\//i.test(linkToken.href.trim());
        return (
          <a
            key={key}
            href={linkToken.href}
            title={linkToken.title ?? undefined}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </a>
        );
      }
      case "image": {
        const imageToken = token as Tokens.Image;
        if (!isSafeMarkdownUrl(imageToken.href)) {
          return <React.Fragment key={key}>{imageToken.text}</React.Fragment>;
        }
        return (
          // eslint-disable-next-line nextjs/no-img-element -- URL Markdown dynamique sans dimensions ni domaine fixes
          <img
            key={key}
            src={imageToken.href}
            alt={imageToken.text}
            title={imageToken.title ?? undefined}
            className="my-2 max-w-full rounded-lg"
          />
        );
      }
      case "html": {
        // Rendu volontairement en texte brut pour prévenir toute injection XSS
        const htmlToken = token as Tokens.HTML;
        return <React.Fragment key={key}>{htmlToken.text}</React.Fragment>;
      }
      default:
        return <React.Fragment key={key}>{token.raw}</React.Fragment>;
    }
  });
}

function renderHeading(token: Tokens.Heading, key: string): React.ReactElement {
  const children = renderInlineTokens(token.tokens, key);
  switch (token.depth) {
    case 1:
      return <h1 key={key}>{children}</h1>;
    case 2:
      return <h2 key={key}>{children}</h2>;
    case 3:
      return <h3 key={key}>{children}</h3>;
    case 4:
      return <h4 key={key}>{children}</h4>;
    case 5:
      return <h5 key={key}>{children}</h5>;
    default:
      return <h6 key={key}>{children}</h6>;
  }
}

function renderBlockTokens(
  tokens: Token[] | undefined,
  keyPrefix: string
): React.ReactNode {
  if (!tokens || tokens.length === 0) return null;

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;

    switch (token.type) {
      case "space":
        return null;
      case "heading":
        return renderHeading(token as Tokens.Heading, key);
      case "paragraph": {
        const paragraphToken = token as Tokens.Paragraph;
        return (
          <p key={key}>{renderInlineTokens(paragraphToken.tokens, key)}</p>
        );
      }
      case "text": {
        const textToken = token as Tokens.Text;
        if (textToken.tokens && textToken.tokens.length > 0) {
          return (
            <React.Fragment key={key}>
              {renderInlineTokens(textToken.tokens, key)}
            </React.Fragment>
          );
        }
        return <React.Fragment key={key}>{textToken.text}</React.Fragment>;
      }
      case "list": {
        const listToken = token as Tokens.List;
        const items = listToken.items.map((item, itemIdx) => {
          const itemKey = `${key}-item-${itemIdx}`;
          return (
            <li key={itemKey}>{renderBlockTokens(item.tokens, itemKey)}</li>
          );
        });
        if (listToken.ordered) {
          const start =
            typeof listToken.start === "number" && listToken.start !== 1
              ? listToken.start
              : undefined;
          return (
            <ol key={key} start={start}>
              {items}
            </ol>
          );
        }
        return <ul key={key}>{items}</ul>;
      }
      case "blockquote": {
        const quoteToken = token as Tokens.Blockquote;
        return (
          <blockquote key={key}>
            {renderBlockTokens(quoteToken.tokens, key)}
          </blockquote>
        );
      }
      case "code": {
        const codeToken = token as Tokens.Code;
        return (
          <pre key={key}>
            <code>{codeToken.text}</code>
          </pre>
        );
      }
      case "hr":
        return <hr key={key} />;
      case "table": {
        const tableToken = token as Tokens.Table;
        return (
          <table key={key}>
            <thead>
              <tr>
                {tableToken.header.map((cell, cellIdx) => (
                  <th
                    key={`${key}-h-${cellIdx}`}
                    style={cell.align ? { textAlign: cell.align } : undefined}
                  >
                    {renderInlineTokens(cell.tokens, `${key}-h-${cellIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableToken.rows.map((row, rowIdx) => (
                <tr key={`${key}-r-${rowIdx}`}>
                  {row.map((cell, cellIdx) => (
                    <td
                      key={`${key}-r-${rowIdx}-c-${cellIdx}`}
                      style={cell.align ? { textAlign: cell.align } : undefined}
                    >
                      {renderInlineTokens(
                        cell.tokens,
                        `${key}-r-${rowIdx}-c-${cellIdx}`
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      }
      case "html": {
        // Rendu volontairement en texte brut pour prévenir toute injection XSS
        const htmlToken = token as Tokens.HTML;
        return <p key={key}>{htmlToken.text}</p>;
      }
      default:
        return <React.Fragment key={key}>{token.raw}</React.Fragment>;
    }
  });
}

export function MarkdownContent({
  content,
  inline = false,
  className,
}: MarkdownContentProps) {
  if (!content) return null;

  if (inline) {
    const tokens = parseInlineMarkdownTokens(content);
    return (
      <span className={className}>{renderInlineTokens(tokens, "inline")}</span>
    );
  }

  const tokens = parseMarkdownTokens(content);
  return <div className={className}>{renderBlockTokens(tokens, "block")}</div>;
}
