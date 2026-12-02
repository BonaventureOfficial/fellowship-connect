import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { articlePlainText } from "@/lib/article-content";

export function sanitizeArticle(html: string) {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "strong", "b", "em", "i", "u", "s", "h2", "h3", "ul", "ol", "li", "blockquote", "a", "hr"],
    ALLOWED_ATTR: ["href", "target", "rel"],
  });
}

export function ArticleBody({ html }: { html: string }) {
  const [safeHtml, setSafeHtml] = useState<string | null>(null);
  useEffect(() => { setSafeHtml(sanitizeArticle(html)); }, [html]);
  if (safeHtml === null) return <div className="whitespace-pre-wrap break-words leading-8">{articlePlainText(html)}</div>;
  return <div className="gazzeta-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />;
}