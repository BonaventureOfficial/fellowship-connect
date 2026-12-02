import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Newspaper, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchArticles } from "@/lib/articles";
import { articlePlainText } from "@/lib/article-content";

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
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["gazzeta"], queryFn: fetchArticles, retry: false });
  if (isPending) return <p className="text-sm text-muted-foreground">Chargement du journal…</p>;
  if (error) return <div role="alert" className="space-y-4 py-6"><p className="break-words text-sm text-muted-foreground">{error.message}</p><Button variant="outline" onClick={() => void refetch()}><RotateCcw />Réessayer</Button></div>;
  if (!data?.length) return <div className="py-14 text-center"><Newspaper className="mx-auto mb-4 h-9 w-9 text-muted-foreground" /><p className="font-serif text-xl">Aucun article publié</p></div>;
  return <div className="divide-y divide-border">{data.map((article) => <article key={article.id} className="min-w-0 py-6 first:pt-0">
    <Link to="/gazzeta/$articleId" params={{ articleId: article.id }} className="group grid gap-4 sm:grid-cols-[1fr_180px]">
      <div className="min-w-0"><p className="mb-2 text-xs font-semibold text-primary">{article.kind === "photo" ? "Reportage photo" : "Article"}</p><h2 className="break-words font-serif text-2xl font-bold leading-tight group-hover:underline">{article.title}</h2><p className="mt-3 line-clamp-3 break-words text-sm leading-6 text-muted-foreground">{article.standfirst || articlePlainText(article.body_html)}</p><div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"><span className="break-words font-medium text-foreground">{article.author_name}</span><time dateTime={article.created_at}>{new Date(article.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</time></div></div>
      {article.image_url && <img src={article.image_url} alt={article.image_caption || article.title} loading="lazy" className="aspect-[4/3] w-full rounded-md object-cover sm:w-44" />}
    </Link>
  </article>)}</div>;
}