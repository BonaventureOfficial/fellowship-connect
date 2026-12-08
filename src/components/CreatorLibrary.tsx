import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { mediaClient } from "@/lib/media-client";
import { articleColumns } from "@/lib/articles";
import { uploadMedia } from "@/lib/media-upload";
import { thumbnailFile, type ThumbnailChoice } from "@/lib/video-thumbnail";
import { ThumbnailPicker } from "@/components/ThumbnailPicker";
import type { Article } from "@/lib/article-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Eye, Film, Grid, Heart, ImageIcon, MoreVertical, Newspaper, Play, Trash2 } from "lucide-react";

/** Vidéo telle que lue depuis la table `videos`. */
export interface LibraryVideo {
  id: string;
  user_id: string;
  author_name: string;
  author_serial: string | null;
  author_avatar: string | null;
  type: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url?: string | null;
  duration_seconds: number | null;
  likes_count?: number;
  comments_count?: number;
  views_count?: number;
  shares_count?: number;
  created_at: string;
}

type Section = "video" | "reel" | "gazzeta";
type ContentKind = "video" | "gazzeta";

interface EditTarget {
  kind: ContentKind;
  id: string;
  title: string;
  description: string;
  videoUrl?: string;
  isReel?: boolean;
}

const PAGE_SIZE = 24; // 6 lignes de 4 miniatures par chargement
const VIDEO_COLUMNS =
  "id,user_id,author_name,author_serial,author_avatar,type,title,description,video_url,thumbnail_url,duration_seconds,likes_count,comments_count,views_count,shares_count,created_at";

function thumbSrc(url: string) {
  return url.includes("#") ? url : `${url}#t=0.1`;
}

function errorText(e: unknown, fallback: string) {
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    const err = e as { message: string; code?: string };
    if (err.code === "PGRST202") return "La gestion de la bibliothèque attend son activation dans votre base de données.";
    return err.message;
  }
  return fallback;
}

/* ------------------------------------------------------------------ */
/* Miniatures                                                          */
/* ------------------------------------------------------------------ */

function VideoTile({
  video,
  onPlay,
  onManage,
}: {
  video: LibraryVideo;
  onPlay: (v: LibraryVideo) => void;
  onManage?: () => void;
}) {
  const isReel = video.type === "reel";
  return (
    <div className={`group relative overflow-hidden rounded-lg border border-border/70 bg-black ${isReel ? "aspect-[9/16]" : "aspect-square"}`}>
      {video.thumbnail_url ? (
        <img
          src={video.thumbnail_url}
          alt=""
          loading="lazy"
          className="pointer-events-none h-full w-full object-cover"
        />
      ) : (
        <video
          src={thumbSrc(video.video_url)}
          preload="metadata"
          muted
          playsInline
          className="pointer-events-none h-full w-full object-cover"
        />
      )}
      <button
        type="button"
        onClick={() => onPlay(video)}
        aria-label={`Lire ${video.title || "la vidéo"}`}
        className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-transparent to-transparent p-1 text-left"
      >
        <span className="line-clamp-1 text-[0.6rem] font-semibold leading-tight text-white">
          {video.title || "Sans titre"}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[0.55rem] font-medium text-white/85">
          <Eye className="h-2.5 w-2.5" />
          {video.views_count || 0}
          <Heart className="ml-1 h-2.5 w-2.5" />
          {video.likes_count || 0}
        </span>
      </button>
      {!onManage && (
        <Play className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 fill-white/80 text-white/80" />
      )}
      {onManage && (
        <button
          type="button"
          onClick={onManage}
          aria-label="Gérer ce contenu"
          className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
        >
          <MoreVertical className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function ArticleTile({ article, onManage }: { article: Article; onManage: () => void }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-lg border border-border/70 bg-muted">
      <Link
        to="/gazzeta/$articleId"
        params={{ articleId: article.id }}
        aria-label={`Ouvrir ${article.title}`}
        className="flex h-full w-full flex-col justify-end"
      >
        {article.image_url ? (
          <img src={article.image_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center p-1.5 text-center text-[0.6rem] font-bold leading-tight text-foreground line-clamp-4">
            {article.title}
          </span>
        )}
        {article.image_url && (
          <span className="relative line-clamp-1 bg-gradient-to-t from-black/75 to-transparent p-1 text-[0.6rem] font-semibold text-white">
            {article.title}
          </span>
        )}
      </Link>
      <button
        type="button"
        onClick={onManage}
        aria-label="Gérer cet article"
        className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
      >
        <MoreVertical className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** Grille de 4 miniatures par ligne, réutilisée par J'aime et Historique. */
export function VideoThumbGrid({ videos, onPlay }: { videos: LibraryVideo[]; onPlay: (v: LibraryVideo) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {videos.map((v) => (
        <VideoTile key={v.id} video={v} onPlay={onPlay} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bibliothèque du créateur                                            */
/* ------------------------------------------------------------------ */

export function CreatorLibrary({
  userId,
  canPublish,
  onPlay,
}: {
  userId: string;
  canPublish: boolean;
  onPlay: (v: LibraryVideo) => void;
}) {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>("video");
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [thumbOpen, setThumbOpen] = useState(false);
  const [thumbChoice, setThumbChoice] = useState<ThumbnailChoice | null>(null);
  const [thumbSaving, setThumbSaving] = useState(false);
  const [thumbError, setThumbError] = useState<string | null>(null);

  const counts = useQuery({
    queryKey: ["creator-library-counts", userId],
    queryFn: async () => {
      const [videos, reels, articles] = await Promise.all([
        mediaClient.from("videos").select("id", { count: "exact", head: true }).eq("user_id", userId).or("type.is.null,type.neq.reel"),
        mediaClient.from("videos").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("type", "reel"),
        mediaClient.from("gazzeta_articles").select("id", { count: "exact", head: true }).eq("user_id", userId),
      ]);
      return {
        video: videos.error ? null : (videos.count as number | null),
        reel: reels.error ? null : (reels.count as number | null),
        gazzeta: articles.error ? null : (articles.count as number | null),
      };
    },
  });

  const list = useInfiniteQuery({
    queryKey: ["creator-library", userId, section],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<(LibraryVideo | Article)[]> => {
      const from = pageParam * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      if (section === "gazzeta") {
        const { data, error } = await mediaClient
          .from("gazzeta_articles")
          .select(articleColumns)
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, to);
        if (error) throw error;
        return (data ?? []) as Article[];
      }
      let q = mediaClient.from("videos").select(VIDEO_COLUMNS).eq("user_id", userId);
      q = section === "reel" ? q.eq("type", "reel") : q.or("type.is.null,type.neq.reel");
      const { data, error } = await q
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as LibraryVideo[];
    },
    getNextPageParam: (lastPage, pages) => (lastPage.length === PAGE_SIZE ? pages.length : undefined),
  });

  const items = list.data?.pages.flat() ?? [];

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["creator-library", userId] }),
      queryClient.invalidateQueries({ queryKey: ["creator-library-counts", userId] }),
      queryClient.invalidateQueries({ queryKey: ["creator-stats", userId] }),
      queryClient.invalidateQueries({ queryKey: ["videos"] }),
      queryClient.invalidateQueries({ queryKey: ["gazzeta"] }),
    ]);
  };

  const openEdit = (target: EditTarget) => {
    setFormError(null);
    setConfirmDelete(false);
    setEdit(target);
  };

  const onSave = async () => {
    if (!edit) return;
    const title = edit.title.trim();
    if (!title) {
      setFormError("Le titre est obligatoire.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const { error } = await mediaClient.rpc("update_my_content", {
        p_kind: edit.kind,
        p_id: edit.id,
        p_title: title,
        p_description: edit.description.trim(),
      });
      if (error) throw error;
      await refreshAll();
      setEdit(null);
    } catch (e) {
      setFormError(errorText(e, "La modification n’a pas pu être enregistrée."));
    } finally {
      setSaving(false);
    }
  };

  const openThumb = () => {
    setThumbChoice(null);
    setThumbError(null);
    setThumbOpen(true);
  };

  const onSaveThumb = async () => {
    if (!edit || !thumbChoice) return;
    setThumbSaving(true);
    setThumbError(null);
    try {
      const url = await uploadMedia(thumbnailFile(thumbChoice.blob), "image");
      const { error } = await mediaClient.rpc("set_my_video_thumbnail", { p_id: edit.id, p_url: url });
      if (error) throw error;
      await refreshAll();
      setThumbOpen(false);
      setEdit(null);
    } catch (e) {
      setThumbError(errorText(e, "La miniature n’a pas pu être changée."));
    } finally {
      setThumbSaving(false);
    }
  };

  const onDelete = async () => {
    if (!edit) return;
    setSaving(true);
    setFormError(null);
    try {
      const { error } = await mediaClient.rpc("delete_my_content", { p_kind: edit.kind, p_id: edit.id });
      if (error) throw error;
      setConfirmDelete(false);
      setEdit(null);
      await refreshAll();
    } catch (e) {
      setConfirmDelete(false);
      setFormError(errorText(e, "La suppression a échoué. Le contenu n’a pas été supprimé."));
    } finally {
      setSaving(false);
    }
  };

  const tabs: { id: Section; label: string; icon: typeof Grid }[] = [
    { id: "video", label: "Vidéos", icon: Grid },
    { id: "reel", label: "Réels", icon: Film },
    { id: "gazzeta", label: "Gazzeta", icon: Newspaper },
  ];

  const emptyText =
    section === "gazzeta"
      ? "Aucun article Gazzeta pour le moment."
      : section === "reel"
        ? "Aucun Réel pour le moment."
        : "Aucune vidéo pour le moment.";

  return (
    <div>
      {/* Sections séparées */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-border/40 bg-muted/30 p-1">
        {tabs.map(({ id, label, icon: Icon }) => {
          const n = counts.data?.[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              aria-pressed={section === id}
              className={`flex items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[0.7rem] font-semibold transition-colors ${
                section === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {typeof n === "number" && <span className="text-muted-foreground">({n})</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        {list.isLoading ? (
          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : list.error ? (
          <div role="alert" className="space-y-3 py-6 text-sm">
            <p className="text-destructive">Impossible de charger cette section. Vos contenus n’ont pas été supprimés.</p>
            <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
              Réessayer
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-foreground">{emptyText}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {canPublish
                ? "Utilisez le bouton « Publier » du menu en bas pour ajouter du contenu."
                : "La publication est réservée aux membres avec le badge vérifié."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-1.5">
              {section === "gazzeta"
                ? (items as Article[]).map((a) => (
                    <ArticleTile
                      key={a.id}
                      article={a}
                      onManage={() => openEdit({ kind: "gazzeta", id: a.id, title: a.title, description: a.standfirst ?? "" })}
                    />
                  ))
                : (items as LibraryVideo[]).map((v) => (
                    <VideoTile
                      key={v.id}
                      video={v}
                      onPlay={onPlay}
                      onManage={() =>
                        openEdit({
                          kind: "video",
                          id: v.id,
                          title: v.title ?? "",
                          description: v.description ?? "",
                          videoUrl: v.video_url,
                          isReel: v.type === "reel",
                        })
                      }
                    />
                  ))}
            </div>
            {list.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full rounded-xl"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {list.isFetchingNextPage ? "Chargement…" : "Charger plus"}
              </Button>
            )}
          </>
        )}
      </div>

      {/* Modifier / supprimer */}
      <Dialog open={!!edit} onOpenChange={(open) => !open && !saving && setEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{edit?.kind === "gazzeta" ? "Gérer l’article" : "Gérer la vidéo"}</DialogTitle>
            <DialogDescription>Modifiez le titre et la description, ou supprimez ce contenu.</DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div>
                <Label htmlFor="lib-title" className="text-xs">Titre</Label>
                <Input
                  id="lib-title"
                  value={edit.title}
                  maxLength={150}
                  disabled={saving}
                  onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="lib-desc" className="text-xs">
                  {edit.kind === "gazzeta" ? "Chapeau / description" : "Description"}
                </Label>
                <Textarea
                  id="lib-desc"
                  value={edit.description}
                  maxLength={2000}
                  rows={4}
                  disabled={saving}
                  onChange={(e) => setEdit({ ...edit, description: e.target.value })}
                  className="mt-1"
                />
              </div>
              {edit.kind === "video" && edit.videoUrl && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={openThumb}
                  className="w-full gap-1.5"
                >
                  <ImageIcon className="h-4 w-4" />
                  Changer la miniature
                </Button>
              )}
              {formError && <p role="alert" className="text-xs text-destructive">{formError}</p>}
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={() => setConfirmDelete(true)}
              className="gap-1.5"
            >
              <Trash2 className="h-4 w-4" />
              Supprimer
            </Button>
            <Button type="button" disabled={saving} onClick={() => void onSave()}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Changer la miniature */}
      <Dialog open={thumbOpen} onOpenChange={(open) => !thumbSaving && setThumbOpen(open)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Changer la miniature</DialogTitle>
            <DialogDescription>Choisissez une des 4 images de la vidéo, ou une image de votre stockage.</DialogDescription>
          </DialogHeader>
          {thumbOpen && edit?.videoUrl && (
            <ThumbnailPicker
              videoSrc={edit.videoUrl}
              selected={thumbChoice}
              onSelect={setThumbChoice}
              disabled={thumbSaving}
              portrait={!!edit.isReel}
            />
          )}
          {thumbError && <p role="alert" className="text-xs text-destructive">{thumbError}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={thumbSaving} onClick={() => setThumbOpen(false)}>
              Annuler
            </Button>
            <Button type="button" disabled={thumbSaving || !thumbChoice} onClick={() => void onSaveThumb()}>
              {thumbSaving ? "Enregistrement…" : "Utiliser cette miniature"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={(open) => !saving && setConfirmDelete(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer définitivement ?</AlertDialogTitle>
            <AlertDialogDescription>
              Ce contenu, ses j’aime, commentaires et vues seront supprimés. Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Annuler</AlertDialogCancel>
            <Button variant="destructive" disabled={saving} onClick={() => void onDelete()}>
              {saving ? "Suppression…" : "Supprimer"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}