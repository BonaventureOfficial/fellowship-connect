import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Heart, MessageCircle, Repeat2, Send, X, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthorBadge } from "@/components/AuthorBadge";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { mediaClient } from "@/lib/media-client";
import {
  GAZZETA_VIEW_MS, canInteractWithGazzeta, fetchArticleActivity, fetchArticleComments,
  likeArticle, repostArticle, addArticleComment, beginArticleView, recordArticleView,
  type ArticleComment,
} from "@/lib/gazzeta-interactions";

export function ArticleInteractions({ articleId }: { articleId: string }) {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const regionRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [reply, setReply] = useState<ArticleComment | null>(null);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const member = useQuery({ queryKey: ["gazzeta-member", user?.id], enabled: !!user, queryFn: async () => {
    const { data, error } = await mediaClient.from("members").select("status").eq("user_id", user?.id).maybeSingle();
    if (error) throw error;
    return data as { status: string } | null;
  } });
  const eligible = !!user && canInteractWithGazzeta(member.data?.status);
  const activityQuery = useQuery({ queryKey: ["gazzeta-activity", articleId, user?.id], queryFn: () => fetchArticleActivity([articleId]), retry: false });
  const commentsQuery = useQuery({ queryKey: ["gazzeta-comments", articleId], queryFn: () => fetchArticleComments(articleId), retry: false });
  const activity = activityQuery.data?.[0];

  useEffect(() => {
    if (!eligible) return;
    const reader = regionRef.current?.closest("article");
    if (!reader) return;
    let stopped = false;
    let visible = false;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let registered = false;
    const restart = () => {
      generation += 1;
      const current = generation;
      clearTimeout(timer);
      if (stopped || registered || !visible || document.visibilityState !== "visible") return;
      void beginArticleView(articleId).then((started) => {
        if (stopped || current !== generation || !started) return;
        timer = setTimeout(() => {
          if (stopped || current !== generation || document.visibilityState !== "visible") return;
          void recordArticleView(articleId).then((saved) => {
            if (stopped) return;
            registered = saved;
            if (saved) {
              void queryClient.invalidateQueries({ queryKey: ["gazzeta-activity"] });
              void queryClient.invalidateQueries({ queryKey: ["gazzeta-feed-activity"] });
            }
          }).catch((error: unknown) => { if (!stopped) setActionError(error instanceof Error ? error.message : "Impossible d’enregistrer la vue."); });
        }, GAZZETA_VIEW_MS);
      }).catch((error: unknown) => { if (!stopped && current === generation) setActionError(error instanceof Error ? error.message : "Impossible d’enregistrer la vue."); });
    };
    const observer = new IntersectionObserver(([entry]) => {
      const next = entry?.isIntersecting ?? false;
      if (next !== visible) { visible = next; restart(); }
    });
    observer.observe(reader);
    document.addEventListener("visibilitychange", restart);
    return () => { stopped = true; generation += 1; clearTimeout(timer); observer.disconnect(); document.removeEventListener("visibilitychange", restart); };
  }, [articleId, eligible, queryClient]);

  const run = async (action: "like" | "repost" | "comment") => {
    if (!eligible || !user || busy) return;
    setBusy(action); setActionError(null);
    try {
      if (action === "like") await likeArticle(articleId, user.id);
      if (action === "repost") await repostArticle(articleId, user.id);
      if (action === "comment") {
        await addArticleComment(articleId, user.id, content, reply?.id ?? null);
        setContent(""); setReply(null);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["gazzeta-activity"] }),
        queryClient.invalidateQueries({ queryKey: ["gazzeta-feed-activity"] }),
        queryClient.invalidateQueries({ queryKey: ["gazzeta-comments", articleId] }),
        ...(action === "repost" ? [queryClient.invalidateQueries({ queryKey: ["gazzeta-reposts"] })] : []),
      ]);
    } catch (error) { setActionError(error instanceof Error ? error.message : "L’interaction n’a pas été enregistrée."); }
    finally { setBusy(null); }
  };
  const selectReply = (comment: ArticleComment) => {
    setReply(comment);
    inputRef.current?.focus();
    inputRef.current?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const comments = commentsQuery.data ?? [];
  const children = new Map<string | null, ArticleComment[]>();
  for (const comment of comments) children.set(comment.parent_id, [...(children.get(comment.parent_id) ?? []), comment]);
  const ordered: ArticleComment[] = [];
  const stack = [...(children.get(null) ?? [])].reverse();
  while (stack.length) {
    const comment = stack.pop();
    if (!comment) continue;
    ordered.push(comment);
    stack.push(...[...(children.get(comment.id) ?? [])].reverse());
  }
  const renderComment = (comment: ArticleComment) => <div key={comment.id} className={comment.parent_id ? "ml-3 border-b border-l border-border py-4 pl-3" : "border-b border-border py-5"}>
    <div className="flex min-w-0 gap-3">
      {comment.author_avatar && <img src={comment.author_avatar} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full object-cover" />}
      <div className="min-w-0 flex-1">{comment.parent_id && <p className="mb-1 break-words text-xs text-muted-foreground">Réponse à {comments.find((parent) => parent.id === comment.parent_id)?.author_name ?? "Membre"}</p>}<div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="inline-flex items-center gap-1 break-words text-sm font-semibold">{comment.author_name}<AuthorBadge userId={comment.user_id} /></span><time dateTime={comment.created_at} className="text-xs text-muted-foreground">{new Date(comment.created_at).toLocaleDateString("fr-FR")}</time></div><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{comment.content}</p>
        {eligible && <Button variant="ghost" size="sm" disabled={!!busy} className="mt-1 h-8 px-0 text-xs text-primary" onClick={() => selectReply(comment)}><MessageCircle className="h-3 w-3" />Répondre</Button>}
      </div>
    </div>
  </div>;

  return <section ref={regionRef} className="mt-8 border-t border-border pt-4" aria-label="Interactions Gazzeta">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={activity?.liked ? "secondary" : "ghost"} disabled={!eligible || !!busy || !activity || activity.liked} aria-pressed={activity?.liked ?? false} onClick={() => void run("like")} className="min-w-0 whitespace-normal text-primary"><Heart className={activity?.liked ? "fill-current" : ""} />{activity?.likes ?? "—"}<span>{activity?.liked ? "Aimé" : "J’aime"}</span></Button>
      <Button variant="ghost" onClick={() => document.getElementById(`comments-${articleId}`)?.scrollIntoView({ block: "start" })} className="min-w-0 whitespace-normal"><MessageCircle />{activity?.comments ?? "—"}<span>Commentaires</span></Button>
      <Button variant={activity?.reposted ? "secondary" : "ghost"} disabled={!eligible || !!busy || !activity || activity.reposted} aria-pressed={activity?.reposted ?? false} onClick={() => void run("repost")} className="min-w-0 whitespace-normal"><Repeat2 />{activity?.reposts ?? "—"}<span>{activity?.reposted ? "Reposté" : "Reposter"}</span></Button>
      <span className="flex items-center gap-2 px-3 text-sm text-muted-foreground" aria-label={`${activity?.views ?? "—"} vues`}><Eye className="h-4 w-4" />{activity?.views ?? "—"}</span>
    </div>
    {!loading && !user && <p className="mt-3 text-sm"><Link to="/auth" className="text-primary underline">Se connecter</Link> · Interactions réservées aux membres vérifiés.</p>}
    {user && !member.isPending && !eligible && <p className="mt-3 text-sm text-muted-foreground">Un compte vérifié est requis pour interagir.</p>}
    {(actionError || activityQuery.error || member.error) && <div role="alert" className="mt-3 space-y-2 text-sm text-destructive"><p className="break-words">{actionError || activityQuery.error?.message || "Impossible de vérifier votre compte."}</p>{activityQuery.error && <Button variant="outline" size="sm" onClick={() => void activityQuery.refetch()}><RotateCcw />Réessayer</Button>}</div>}
    <div id={`comments-${articleId}`} className="mt-7 scroll-mt-6"><h2 className="font-serif text-xl font-bold">Commentaires</h2>
      {eligible && <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); void run("comment"); }}>
        {reply && <div className="flex min-w-0 items-center justify-between gap-2 text-sm text-muted-foreground"><span className="break-words">Réponse à {reply.author_name}</span><Button type="button" variant="ghost" size="icon" aria-label="Annuler la réponse" onClick={() => setReply(null)}><X /></Button></div>}
        <Textarea ref={inputRef} value={content} onChange={(event) => setContent(event.target.value)} aria-label={reply ? "Votre réponse" : "Votre commentaire"} placeholder={reply ? "Votre réponse…" : "Votre commentaire…"} disabled={!!busy} rows={3} />
        <div className="flex justify-end"><Button type="submit" disabled={!!busy || !content.trim()}>{busy === "comment" ? <Loader2 className="animate-spin" /> : <Send />}{reply ? "Répondre" : "Commenter"}</Button></div>
      </form>}
      {commentsQuery.isPending ? <p className="py-5 text-sm text-muted-foreground">Chargement des commentaires…</p> : commentsQuery.error ? <div role="alert" className="py-5 text-sm text-destructive"><p className="break-words">{commentsQuery.error.message}</p><Button variant="outline" size="sm" className="mt-2" onClick={() => void commentsQuery.refetch()}><RotateCcw />Réessayer</Button></div> : comments.length ? ordered.map(renderComment) : <p className="py-5 text-sm text-muted-foreground">Aucun commentaire.</p>}
    </div>
  </section>;
}