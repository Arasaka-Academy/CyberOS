/**
 * [INPUT]: 当前代码文本、语言和 Markdown 代码块标记。
 * [OUTPUT]: 可立即阅读的代码，高亮模块就绪后应用语法颜色。
 * [POS]: 预览、聊天和编辑器共享的按需加载入口。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useMemo, useState } from "react";

type Highlighter = typeof import("../../lib/source-highlight.js");
let loaded: Highlighter | undefined;

export function HighlightedCode({ source, language, markdown = false }: {
  source: string;
  language: string | null;
  markdown?: boolean;
}) {
  const [highlighter, setHighlighter] = useState(() => loaded);
  const needsHighlight = Boolean(language && language !== "plaintext");
  useEffect(() => {
    if (!needsHighlight || highlighter) return;
    let active = true;
    void import("../../lib/source-highlight.js").then(module => {
      loaded = module;
      if (active) setHighlighter(module);
    }).catch(() => {
      // Keep the original text readable if the optional chunk is unavailable.
    });
    return () => { active = false; };
  }, [needsHighlight, highlighter]);

  // Only the module is asynchronous. Always render the current draft.
  const highlighted = useMemo(
    () => needsHighlight ? highlighter?.highlightSource(source, language) : undefined,
    [highlighter, language, needsHighlight, source]
  );
  const className = markdown ? `hljs language-${highlighted?.language ?? "plaintext"}` : undefined;
  if (!highlighted) return <code className={className}>{source}</code>;
  return <code className={className} dangerouslySetInnerHTML={{ __html: highlighted.html }} />;
}
