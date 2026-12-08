import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Newspaper, RotateCcw, Heart, MessageCircle, Repeat2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthorBadge } from "@/components/AuthorBadge";
import { fetchArticles } from "@/lib/articles";
import { articlePlainText, type Article } from "@/lib/article-content";
import { fetchArticleActivity, fetchArticleReposts, type ArticleActivity } from "@/lib/gazzeta-interactions";

export const Route = createFileRoute("/gazzeta")({
  head: () => ({ meta: [
    { title: "Gazzeta — Le journal Living Fellowship" },
    { name: "description", content: "Les articles, actualités et reportages photo publiés sur Gazzeta, le journal de Living Fellowship." },
    { property: "og:title", content: "Gazzeta — Le journal Living Fellowship" },
    { property: "og:description", content: "Actualités, articles et reportages photo de Living Fellowship." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: GazzetaPage,
});

function GazzetaPage() {
  return <main className="mx-auto min-h-dvh max-w-3xl px-4 pb-28 pt-7 sm:px-6">
    <header className="mb-7 flex items-end justify-between gap-4 border-b-2 border-foreground pb-5"><div><Link to="/" className="text-xs font-semibold text-primary">Living Fellowship</Link><h1 className="mt-2 font-serif text-4xl font-bold">Gazzeta</h1></div><Newspaper className="mb-1 h-7 w-7 text-primary" /></header>
    <ClientOnly fallback={<p className="text-sm text-muted-foreground">Chargement du journal…</p>}><ArticleList /></ClientOnly>
  </main>;
}

function ArticleList() {
  const [tab, setTab] = useState<"journal" | "reposts">("journal");
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["gazzeta"], queryFn: fetchArticles, retry: false });
  const reposts = useQuery({ queryKey: ["gazzeta-reposts"], queryFn: fetchArticleReposts, enabled: tab === "reposts", retry: false });
  const ids = [...new Set((tab === "journal" ? data ?? [] : reposts.data?.map((row) => row.article) ?? []).map((article) => article.id))];
  const activity = useQuery({ queryKey: ["gazzeta-feed-activity", ids], queryFn: () => fetchArticleActivity(ids), enabled: ids.length > 0, retry: false });
  const counts = new Map(activity.data?.map((row) => [row.article_id, row]));
  const pending = tab === "journal" ? isPending : reposts.isPending;
  const failure = tab === "journal" ? error : reposts.error;
  const empty = tab === "journal" ? !data?.length : !reposts.data?.length;
  return <>
    <div className="mb-6 flex gap-2 border-b border-border pb-3" role="group" aria-label="Fil Gazzeta"><Button variant={tab === "journal" ? "secondary" : "ghost"} aria-pressed={tab === "journal"} onClick={() => setTab("journal")}><Newspaper />Journal</Button><Button variant={tab === "reposts" ? "secondary" : "ghost"} aria-pressed={tab === "reposts"} onClick={() => setTab("reposts")}><Repeat2 />Reposts</Button></div>
    {pending ? <p className="text-sm text-muted-foreground">Chargement du journal…</p> : failure ? <div role="alert" className="space-y-4 py-6"><p className="break-words text-sm text-muted-foreground">{failure.message}</p><Button variant="outline" onClick={() => void (tab === "journal" ? refetch() : reposts.refetch())}><RotateCcw />Réessayer</Button></div> : empty ? <div className="py-14 text-center"><Newspaper className="mx-auto mb-4 h-9 w-9 text-muted-foreground" /><p className="font-serif text-xl">{tab === "journal" ? "Aucun article publié" : "Aucun repost"}</p></div> : <div className="divide-y divide-border">{tab === "journal" ? data?.map((article) => <ArticlePreview key={article.id} article={article} activity={counts.get(article.id)} />) : reposts.data?.map((row) => <div key={`${row.article.id}-${row.user_id}`} className="py-5"><p className="mb-3 flex flex-wrap items-center gap-2 break-words text-xs text-primary"><Repeat2 className="h-4 w-4 shrink-0" />Reposté par {row.author_name}<AuthorBadge userId={row.user_id} /><time dateTime={row.created_at} className="text-muted-foreground">{new Date(row.created_at).toLocaleDateString("fr-FR")}</time></p><ArticlePreview article={row.article} activity={counts.get(row.article.id)} /></div>)}</div>}
    {activity.error && <p role="alert" className="mt-4 break-words text-sm text-muted-foreground">{activity.error.message}</p>}
  </>;
}

function ArticlePreview({ article, activity }: { article: Article; activity: ArticleActivity | undefined }) {
  return <article className="min-w-0 py-6 first:pt-0">
    <Link to="/gazzeta/$articleId" params={{ articleId: article.id }} className="group grid gap-4 sm:grid-cols-[1fr_180px]">
      <div className="min-w-0"><p className="mb-2 text-xs font-semibold text-primary">{article.kind === "photo" ? "Reportage photo" : "Article"}</p><h2 className="break-words font-serif text-2xl font-bold leading-tight group-hover:underline">{article.title}</h2><p className="mt-3 line-clamp-3 break-words text-sm leading-6 text-muted-foreground">{article.standfirst || articlePlainText(article.body_html)}</p><div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1 break-words font-medium text-foreground">{article.author_name}<AuthorBadge userId={article.user_id} /></span><time dateTime={article.created_at}>{new Date(article.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</time></div></div>
      {article.image_url && <img src={article.image_url} alt={article.image_caption || article.title} loading="lazy" className="aspect-[4/3] w-full rounded-md object-cover sm:w-44" />}
    </Link>
    {activity && <Link to="/gazzeta/$articleId" params={{ articleId: article.id }} aria-label={`Interactions de ${article.title}`} className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5 text-primary"><Heart className="h-3.5 w-3.5" />{activity.likes} j’aime</span><span className="flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5" />{activity.comments}</span><span className="flex items-center gap-1.5"><Repeat2 className="h-3.5 w-3.5" />{activity.reposts}</span><span className="flex items-center gap-1.5"><Eye className="h-3.5 w-3.5" />{activity.views}</span></Link>}
  </article>;
}