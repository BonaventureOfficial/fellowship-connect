import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthorBadge } from "@/components/AuthorBadge";
import { ArticleBody } from "@/components/ArticleBody";
import { fetchArticle } from "@/lib/articles";
import { ArticleInteractions } from "@/components/ArticleInteractions";
export const Route = createFileRoute("/gazzeta_/$articleId")({
  head: () => ({ meta: [
    { title: "Lire un article — Gazzeta | Living Fellowship" },
    { name: "description", content: "Lecture d’un article ou reportage Gazzeta, le journal de Living Fellowship." },
    { property: "og:title", content: "Article Gazzeta — Living Fellowship" },
    { property: "og:description", content: "Les articles et reportages du journal Living Fellowship." },
    { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ArticlePage,
});

function ArticlePage() {
  const { articleId } = Route.useParams();
  return <main className="mx-auto min-h-dvh max-w-3xl px-4 pb-28 pt-6 sm:px-6"><Button asChild variant="ghost" size="sm" className="mb-6"><Link to="/gazzeta"><ArrowLeft />Gazzeta</Link></Button><ClientOnly fallback={<p className="text-sm text-muted-foreground">Chargement de l’article…</p>}><ArticleReader id={articleId} /></ClientOnly></main>;
}

function ArticleReader({ id }: { id: string }) {
  const { data: article, error, isPending, refetch } = useQuery({ queryKey: ["gazzeta", id], queryFn: () => fetchArticle(id), retry: false });
  if (isPending) return <p className="text-sm text-muted-foreground">Chargement de l’article…</p>;
  if (error) return <div role="alert" className="space-y-3"><p className="text-sm text-muted-foreground">{error.message}</p><Button variant="outline" onClick={() => void refetch()}><RotateCcw />Réessayer</Button></div>;
  if (!article) return <p>Article introuvable.</p>;
  return <article className="min-w-0"><p className="mb-3 text-xs font-semibold text-primary">{article.kind === "photo" ? "Reportage photo" : "Article"}</p><h1 className="break-words font-serif text-3xl font-bold leading-tight sm:text-4xl">{article.title}</h1>{article.standfirst && <p className="mt-5 break-words text-lg leading-8 text-muted-foreground">{article.standfirst}</p>}<div className="my-6 flex flex-wrap items-center gap-3 border-y border-border py-4">{article.author_avatar && <img src={article.author_avatar} alt="" className="h-9 w-9 rounded-full object-cover" />}<div className="min-w-0"><p className="flex items-center gap-1.5 break-words text-sm font-semibold">{article.author_name}<AuthorBadge userId={article.user_id} className="h-4 w-4" /></p><time className="text-xs text-muted-foreground" dateTime={article.created_at}>{new Date(article.created_at).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time></div></div>{article.image_url && <figure className="mb-7"><img src={article.image_url} alt={article.image_caption || article.title} className="max-h-[70dvh] w-full object-contain" />{article.image_caption && <figcaption className="mt-2 break-words text-xs text-muted-foreground">{article.image_caption}</figcaption>}</figure>}<ArticleBody html={article.body_html} /><ArticleInteractions key={article.id} articleId={article.id} /></article>;
}