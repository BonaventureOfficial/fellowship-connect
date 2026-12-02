import { mediaClient } from "@/lib/media-client";
import type { Article } from "@/lib/article-content";

export const articleColumns = "id,user_id,kind,title,standfirst,body_html,image_url,image_caption,author_name,author_avatar,author_serial,created_at";

export function articleError(error: { code?: string; message: string }) {
  if (error.code === "PGRST205" || error.code === "42P01") {
    return "Gazzeta attend son activation dans votre base de données.";
  }
  if (error.code === "42501") return "Votre compte n’est pas autorisé à publier dans Gazzeta.";
  return error.message;
}

export async function fetchArticles(): Promise<Article[]> {
  const { data, error } = await mediaClient.from("gazzeta_articles").select(articleColumns).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(articleError(error));
  return (data as unknown as Article[]) || [];
}

export async function fetchArticle(id: string): Promise<Article | null> {
  const { data, error } = await mediaClient.from("gazzeta_articles").select(articleColumns).eq("id", id).maybeSingle();
  if (error) throw new Error(articleError(error));
  return (data as unknown as Article) || null;
}