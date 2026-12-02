export type ArticleKind = "text" | "photo";

export interface Article {
  id: string;
  user_id: string;
  kind: ArticleKind;
  title: string;
  standfirst: string;
  body_html: string;
  image_url: string | null;
  image_caption: string;
  author_name: string;
  author_avatar: string | null;
  author_serial: string | null;
  created_at: string;
}

export function canPublishArticle(status: string | null | undefined) {
  return status === "Vérifié";
}

export function articlePlainText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export function validateArticle(input: { title: string; bodyText: string; kind: ArticleKind; hasImage: boolean }) {
  if (!input.title.trim()) throw new Error("Le titre est obligatoire.");
  if (!input.bodyText.trim()) throw new Error("Le corps de l’article est obligatoire.");
  if (input.kind === "photo" && !input.hasImage) throw new Error("Ajoutez une photo à votre article.");
}