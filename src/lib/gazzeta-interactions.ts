import { mediaClient } from "@/lib/media-client";
import { articleError, fetchArticle } from "@/lib/articles";
import type { Article } from "@/lib/article-content";

export const GAZZETA_VIEW_MS = 3000;
export const canInteractWithGazzeta = (status: string | null | undefined) => status === "Vérifié";

export interface ArticleActivity {
  article_id: string;
  likes: number;
  comments: number;
  reposts: number;
  views: number;
  liked: boolean;
  reposted: boolean;
}
export interface ArticleComment {
  id: string;
  article_id: string;
  user_id: string;
  content: string;
  parent_id: string | null;
  created_at: string;
  author_name: string;
  author_avatar: string | null;
}
export interface ArticleRepost { article: Article; user_id: string; author_name: string; created_at: string }

function checkError(error: { code?: string; message: string } | null) {
  if (!error) return;
  if (["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code ?? "")) {
    throw new Error("Les interactions Gazzeta attendent leur activation dans votre base personnelle.");
  }
  if (error.code === "42501") throw new Error("Un compte vérifié est requis pour interagir.");
  throw new Error(articleError(error));
}

export async function fetchArticleActivity(ids: string[]): Promise<ArticleActivity[]> {
  if (!ids.length) return [];
  const { data, error } = await mediaClient.rpc("get_gazzeta_activity", { p_article_ids: ids });
  checkError(error);
  return data ?? [];
}

// No remove operation: a like is permanent, including after reopening the article.
export async function likeArticle(articleId: string, userId: string) {
  const { error } = await mediaClient.from("gazzeta_likes").insert({ article_id: articleId, user_id: userId });
  if (error?.code !== "23505") checkError(error);
}

export async function repostArticle(articleId: string, userId: string) {
  const { error } = await mediaClient.from("gazzeta_reposts").insert({ article_id: articleId, user_id: userId });
  if (error?.code !== "23505") checkError(error);
}

export async function addArticleComment(articleId: string, userId: string, content: string, parentId: string | null) {
  if (!content.trim()) throw new Error("Écrivez un commentaire.");
  const { error } = await mediaClient.from("gazzeta_comments").insert({ article_id: articleId, user_id: userId, content: content.trim(), parent_id: parentId });
  checkError(error);
}

async function fetchAuthors(ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; avatar: string | null }>();
  const { data, error } = await mediaClient.from("members").select("user_id,first_name,last_name,avatar_url").in("user_id", ids);
  checkError(error);
  return new Map<string, { name: string; avatar: string | null }>((data ?? []).map((member: { user_id: string; first_name: string; last_name: string; avatar_url: string | null }) => [member.user_id, { name: `${member.first_name} ${member.last_name}`.trim() || "Membre", avatar: member.avatar_url }]));
}

export async function fetchArticleComments(articleId: string): Promise<ArticleComment[]> {
  const { data, error } = await mediaClient.from("gazzeta_comments").select("id,article_id,user_id,content,parent_id,created_at").eq("article_id", articleId).order("created_at", { ascending: true });
  checkError(error);
  const rows = (data ?? []) as Omit<ArticleComment, "author_name" | "author_avatar">[];
  const authors = await fetchAuthors([...new Set(rows.map((row) => row.user_id))]);
  return rows.map((row) => ({ ...row, author_name: authors.get(row.user_id)?.name ?? "Membre", author_avatar: authors.get(row.user_id)?.avatar ?? null }));
}

export async function fetchArticleReposts(): Promise<ArticleRepost[]> {
  const { data, error } = await mediaClient.from("gazzeta_reposts").select("article_id,user_id,created_at").order("created_at", { ascending: false }).limit(100);
  checkError(error);
  const rows = (data ?? []) as { article_id: string; user_id: string; created_at: string }[];
  const authors = await fetchAuthors([...new Set(rows.map((row) => row.user_id))]);
  const articles = new Map((await Promise.all([...new Set(rows.map((row) => row.article_id))].map(async (id) => [id, await fetchArticle(id)] as const))));
  return rows.flatMap((row) => {
    const article = articles.get(row.article_id);
    return article ? [{ article, user_id: row.user_id, author_name: authors.get(row.user_id)?.name ?? "Membre", created_at: row.created_at }] : [];
  });
}

export async function beginArticleView(articleId: string): Promise<boolean> {
  const { data, error } = await mediaClient.rpc("begin_gazzeta_view", { p_article_id: articleId });
  checkError(error);
  return data === true;
}
export async function recordArticleView(articleId: string): Promise<boolean> {
  const { data, error } = await mediaClient.rpc("record_gazzeta_view", { p_article_id: articleId });
  checkError(error);
  return data === true;
}