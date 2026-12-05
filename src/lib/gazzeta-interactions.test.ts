import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { GAZZETA_VIEW_MS, canInteractWithGazzeta } from "./gazzeta-interactions";

const db = new PGlite();
const article = "00000000-0000-4000-8000-000000000001";
const otherArticle = "00000000-0000-4000-8000-000000000002";
const verified = "00000000-0000-4000-8000-000000000011";
const secondVerified = "00000000-0000-4000-8000-000000000012";
const unverified = "00000000-0000-4000-8000-000000000013";

async function signIn(id: string, role = "authenticated") {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.user_id', $1, false)", [id]);
  await db.exec(`SET ROLE ${role}`);
}
async function result(sql: string) {
  return (await db.query<{ value: boolean }>(sql, [article])).rows[0]?.value;
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.user_id', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    CREATE TABLE public.members(user_id uuid PRIMARY KEY, status text);
    CREATE TABLE public.gazzeta_articles(id uuid PRIMARY KEY);
    INSERT INTO public.gazzeta_articles VALUES ('${article}'), ('${otherArticle}');
    INSERT INTO public.members VALUES ('${verified}', 'Vérifié'), ('${secondVerified}', 'Vérifié'), ('${unverified}', 'Non Vérifié');
  `);
  await db.exec(await readFile(new URL("../../db/gazzeta-interactions.sql", import.meta.url), "utf8"));
});
afterAll(async () => { await db.close(); });

describe("Gazzeta — règles persistantes", () => {
  it("réserve toutes les interactions aux membres vérifiés, dans l’interface et la base", async () => {
    expect(canInteractWithGazzeta("Vérifié")).toBe(true);
    expect(canInteractWithGazzeta("Non Vérifié")).toBe(false);
    expect(canInteractWithGazzeta(undefined)).toBe(false);
    await signIn(unverified);
    for (const table of ["gazzeta_likes", "gazzeta_reposts"]) {
      await expect(db.query(`INSERT INTO public.${table}(article_id, user_id) VALUES ($1, $2)`, [article, unverified])).rejects.toThrow(/row-level security/);
    }
    await expect(db.query("INSERT INTO public.gazzeta_comments(article_id, user_id, content) VALUES ($1, $2, 'Bonjour')", [article, unverified])).rejects.toThrow(/row-level security/);
    await expect(db.query("SELECT public.begin_gazzeta_view($1)", [article])).rejects.toThrow(/compte vérifié/);
    await expect(db.query("SELECT public.record_gazzeta_view($1)", [article])).rejects.toThrow(/compte vérifié/);
  });

  it("conserve un seul j’aime à vie, sans retrait ni modification", async () => {
    await signIn(verified);
    await db.query("INSERT INTO public.gazzeta_likes(article_id, user_id) VALUES ($1, $2)", [article, verified]);
    await expect(db.query("INSERT INTO public.gazzeta_likes(article_id, user_id) VALUES ($1, $2)", [article, verified])).rejects.toThrow(/unique constraint/);
    await expect(db.query("DELETE FROM public.gazzeta_likes WHERE article_id = $1", [article])).rejects.toThrow(/permission denied/);
    await expect(db.query("UPDATE public.gazzeta_likes SET created_at = now() WHERE article_id = $1", [article])).rejects.toThrow(/permission denied/);
    const { rows } = await db.query<{ likes: number; liked: boolean }>("SELECT likes, liked FROM public.get_gazzeta_activity(ARRAY[$1::uuid])", [article]);
    expect(Number(rows[0]?.likes)).toBe(1);
    expect(rows[0]?.liked).toBe(true);
  });

  it("empêche un membre vérifié d’écrire au nom d’un autre compte", async () => {
    await signIn(verified);
    await expect(db.query("INSERT INTO public.gazzeta_likes(article_id, user_id) VALUES ($1, $2)", [article, secondVerified])).rejects.toThrow(/row-level security/);
    await expect(db.query("INSERT INTO public.gazzeta_reposts(article_id, user_id) VALUES ($1, $2)", [article, secondVerified])).rejects.toThrow(/row-level security/);
    await expect(db.query("INSERT INTO public.gazzeta_comments(article_id, user_id, content) VALUES ($1, $2, 'Usurpation')", [article, secondVerified])).rejects.toThrow(/row-level security/);
  });

  it("persiste les commentaires et les réponses sur le même article", async () => {
    await signIn(verified);
    const parent = (await db.query<{ id: string }>("INSERT INTO public.gazzeta_comments(article_id, user_id, content) VALUES ($1, $2, 'Actualité fiable') RETURNING id", [article, verified])).rows[0]?.id;
    if (!parent) throw new Error("Commentaire absent");
    await signIn(secondVerified);
    await db.query("INSERT INTO public.gazzeta_comments(article_id, user_id, content, parent_id) VALUES ($1, $2, 'Merci', $3)", [article, secondVerified, parent]);
    const { rows } = await db.query<{ content: string; parent_id: string }>("SELECT content, parent_id FROM public.gazzeta_comments WHERE parent_id = $1", [parent]);
    expect(rows[0]?.content).toBe("Merci");
    expect(rows[0]?.parent_id).toBe(parent);
    await expect(db.query("INSERT INTO public.gazzeta_comments(article_id, user_id, content, parent_id) VALUES ($1, $2, 'Autre', $3)", [otherArticle, secondVerified, parent])).rejects.toThrow(/foreign key constraint/);
  });

  it("persiste le repost sans multiplier les reposts du même compte", async () => {
    await signIn(verified);
    await db.query("INSERT INTO public.gazzeta_reposts(article_id, user_id) VALUES ($1, $2)", [article, verified]);
    await expect(db.query("INSERT INTO public.gazzeta_reposts(article_id, user_id) VALUES ($1, $2)", [article, verified])).rejects.toThrow(/unique constraint/);
    expect(Number((await db.query<{ reposts: number }>("SELECT reposts FROM public.get_gazzeta_activity(ARRAY[$1::uuid])", [article])).rows[0]?.reposts)).toBe(1);
  });

  it("ne valide une vue qu’après trois secondes de lecture", async () => {
    expect(GAZZETA_VIEW_MS).toBe(3000);
    await signIn(verified);
    expect(await result("SELECT public.record_gazzeta_view($1) AS value")).toBe(false);
    expect(await result("SELECT public.begin_gazzeta_view($1) AS value")).toBe(true);
    expect(await result("SELECT public.record_gazzeta_view($1) AS value")).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 3100));
    expect(await result("SELECT public.record_gazzeta_view($1) AS value")).toBe(true);
  });

  it("ne compte qu’une seule vue par ID, même plusieurs jours plus tard", async () => {
    await signIn(verified);
    expect(await result("SELECT public.record_gazzeta_view($1) AS value")).toBe(false);
    expect(await result("SELECT public.begin_gazzeta_view($1) AS value")).toBe(false);
    await db.exec("RESET ROLE");
    await db.query("UPDATE public.gazzeta_read_sessions SET started_at = now() - interval '7 days' WHERE article_id = $1", [article]);
    await signIn(verified);
    expect(await result("SELECT public.record_gazzeta_view($1) AS value")).toBe(false);
    expect(Number((await db.query<{ views: number }>("SELECT views FROM public.get_gazzeta_activity(ARRAY[$1::uuid])", [article])).rows[0]?.views)).toBe(1);
  });

  it("compte une vue distincte pour un deuxième membre vérifié", async () => {
    await signIn(secondVerified);
    await result("SELECT public.begin_gazzeta_view($1) AS value");
    await db.exec("RESET ROLE");
    await db.query("UPDATE public.gazzeta_read_sessions SET started_at = now() - interval '3 seconds' WHERE article_id = $1 AND user_id = $2", [article, secondVerified]);
    await signIn(secondVerified);
    expect(await result("SELECT public.record_gazzeta_view($1) AS value")).toBe(true);
    expect(Number((await db.query<{ views: number }>("SELECT views FROM public.get_gazzeta_activity(ARRAY[$1::uuid])", [article])).rows[0]?.views)).toBe(2);
    await expect(db.query("INSERT INTO public.gazzeta_views(article_id, user_id) VALUES ($1, $2)", [otherArticle, secondVerified])).rejects.toThrow(/permission denied/);
  });

  it("permet la lecture publique des discussions et compteurs, mais aucune écriture anonyme", async () => {
    await signIn("", "anon");
    const { rows } = await db.query<{ likes: number; comments: number; views: number; liked: boolean }>("SELECT * FROM public.get_gazzeta_activity(ARRAY[$1::uuid])", [article]);
    expect(Number(rows[0]?.likes)).toBe(1);
    expect(Number(rows[0]?.comments)).toBe(2);
    expect(Number(rows[0]?.views)).toBe(2);
    expect(rows[0]?.liked).toBe(false);
    expect((await db.query("SELECT id FROM public.gazzeta_comments")).rows.length).toBe(2);
    await expect(db.query("INSERT INTO public.gazzeta_comments(article_id, user_id, content) VALUES ($1, $2, 'Anonyme')", [article, verified])).rejects.toThrow(/permission denied/);
    await expect(db.query("SELECT public.begin_gazzeta_view($1)", [article])).rejects.toThrow(/permission denied/);
    await expect(db.query("SELECT user_id FROM public.gazzeta_views")).rejects.toThrow(/permission denied/);
  });
});