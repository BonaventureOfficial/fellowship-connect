import { useEffect, useRef, useState, useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { mediaClient } from "@/lib/media-client";
import { useAuth } from "@/hooks/useAuth";
import { useMyRoles } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarViewer } from "@/components/AvatarViewer";
import { VerificationBadge } from "@/components/PlatinumBadge";
import { fullName, initialsOf, type Member } from "@/lib/members";
import { useFollowCounts } from "@/lib/follows";
import { lfLogo } from "@/lib/assets";
import { useAvatarUrl } from "@/lib/useAvatarUrl";
import { uploadMedia } from "@/lib/media-upload";
import {
  Settings,
  ArrowLeft,
  Camera,
  LogOut,
  SlidersHorizontal,
  Crown,
  Grid,
  Film,
  Sparkles,
  Bookmark,
  History,
  Eye,
  Heart,
  MessageCircle,
  Play,
  TrendingUp,
  FolderHeart,
  Clock,
  Video as VideoIcon,
  Trash2,
  ExternalLink,
  Share2,
} from "lucide-react";

export const Route = createFileRoute("/profil")({
  head: () => ({
    meta: [
      { title: "Living Fellowship — Mon profil & Studio Créateur" },
      {
        name: "description",
        content:
          "Espace personnel et créateur Living Fellowship : profil, vidéos, réels, statistiques et bibliothèque.",
      },
      { property: "og:title", content: "Living Fellowship — Mon profil" },
      {
        property: "og:description",
        content:
          "Espace personnel du membre Living Fellowship : photo, identité, créations et statistiques.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilComponent,
});

export interface CreatorVideo {
  id: string;
  user_id: string;
  author_name: string;
  author_serial: string | null;
  author_avatar: string | null;
  type: string;
  title: string;
  description: string | null;
  video_url: string;
  duration_seconds: number | null;
  likes_count?: number;
  comments_count?: number;
  views_count?: number;
  shares_count?: number;
  created_at: string;
}

type TabType = "publications" | "reels" | "bibliotheque" | "historique";

function formatDate(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function formatDuration(seconds: number | null) {
  if (!seconds) return "";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

function ProfilComponent() {
  const { user, loading } = useAuth();
  const { isCeo } = useMyRoles(user?.id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Onglet principal : "profil" ou "parametres"
  const [activeTab, setActiveTab] = useState<"profil" | "parametres">("profil");
  // Sous-onglets créateur : "publications" | "reels" | "bibliotheque" | "historique"
  const [mediaTab, setMediaTab] = useState<TabType>("publications");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [sponsorInput, setSponsorInput] = useState("");
  const [savingSponsor, setSavingSponsor] = useState(false);
  const [sponsorErr, setSponsorErr] = useState<string | null>(null);
  const [sponsorOk, setSponsorOk] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [viewer, setViewer] = useState(false);

  // Vidéo en cours de lecture plein écran/modal si cliquée
  const [selectedVideo, setSelectedVideo] = useState<CreatorVideo | null>(null);

  const { data: followCounts, error: followError } = useFollowCounts(user?.id);

  // Récupération des données du membre connecté
  const { data: member } = useQuery({
    queryKey: ["my-member", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Member | null> => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("members")
        .select(
          "id,user_id,first_name,last_name,avatar_url,serial,status,created_at,referred_by",
        )
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return (data as Member | null) ?? null;
    },
  });
  const avatarSrc = useAvatarUrl(member?.avatar_url);

  // 1. Récupération de toutes les vidéos postées par le créateur connecté
  const { data: myVideos = [], isLoading: loadingVideos, error: videosError, refetch: refetchVideos } = useQuery({
    queryKey: ["creator-videos", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<CreatorVideo[]> => {
      if (!user) return [];
      const { data, error } = await mediaClient
        .from("videos")
        .select(
          "id,user_id,author_name,author_serial,author_avatar,type,title,description,video_url,duration_seconds,likes_count,comments_count,views_count,shares_count,created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data ?? []) as CreatorVideo[];
    },
  });

  // Filtrage Publications (type 'video' ou différent de 'reel') vs Réels (type 'reel')
  const publications = useMemo(
    () => myVideos.filter((v) => v.type === "video" || v.type !== "reel"),
    [myVideos],
  );
  const reels = useMemo(
    () => myVideos.filter((v) => v.type === "reel"),
    [myVideos],
  );

  // Calcul dynamique des statistiques globales du créateur
  const totalPublications = myVideos.length;
  const totalViews = useMemo(
    () => myVideos.reduce((acc, v) => acc + (v.views_count || 0), 0),
    [myVideos],
  );
  const totalLikes = useMemo(
    () => myVideos.reduce((acc, v) => acc + (v.likes_count || 0), 0),
    [myVideos],
  );

  // 2. Bibliothèque : Vidéos aimées par l'utilisateur
  const { data: likedVideos = [], isLoading: loadingLiked, error: likedError, refetch: refetchLiked } = useQuery({
    queryKey: ["my-liked-videos", user?.id],
    enabled: !!user && mediaTab === "bibliotheque",
    queryFn: async (): Promise<CreatorVideo[]> => {
      if (!user) return [];
      const { data: likes, error: likesErr } = await supabase
        .from("video_likes")
        .select("video_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (likesErr) throw likesErr;
      if (!likes || likes.length === 0) return [];

      const videoIds = likes.map((l) => l.video_id);
      const { data: vids, error: vidsErr } = await mediaClient
        .from("videos")
        .select(
          "id,user_id,author_name,author_serial,author_avatar,type,title,description,video_url,duration_seconds,likes_count,comments_count,views_count,shares_count,created_at",
        )
        .in("id", videoIds);

      if (vidsErr) throw vidsErr;
      if (!vids) return [];

      // Conserver l'ordre chronologique des likes
      const idMap = new Map(vids.map((v: any) => [v.id, v as CreatorVideo]));
      return videoIds
        .map((id) => idMap.get(id))
        .filter((v): v is CreatorVideo => Boolean(v));
    },
  });

  // 3. Historique : Vidéos visionnées par l'utilisateur
  const { data: historyVideos = [], isLoading: loadingHistory, error: historyError, refetch: refetchHistory } = useQuery({
    queryKey: ["my-history-videos", user?.id],
    enabled: !!user && mediaTab === "historique",
    queryFn: async (): Promise<CreatorVideo[]> => {
      if (!user) return [];
      const { data: views, error: viewsErr } = await supabase
        .from("video_views")
        .select("video_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);

      if (viewsErr) throw viewsErr;
      if (!views || views.length === 0) return [];

      // Dédoublonnage des IDs dans l'ordre de vue récent
      const uniqueIds: string[] = [];
      for (const row of views) {
        if (!uniqueIds.includes(row.video_id)) {
          uniqueIds.push(row.video_id);
        }
      }

      const { data: vids, error: vidsErr } = await mediaClient
        .from("videos")
        .select(
          "id,user_id,author_name,author_serial,author_avatar,type,title,description,video_url,duration_seconds,likes_count,comments_count,views_count,shares_count,created_at",
        )
        .in("id", uniqueIds);

      if (vidsErr) throw vidsErr;
      if (!vids) return [];

      const idMap = new Map(vids.map((v: any) => [v.id, v as CreatorVideo]));
      return uniqueIds
        .map((id) => idMap.get(id))
        .filter((v): v is CreatorVideo => Boolean(v));
    },
  });

  useEffect(() => {
    if (member) {
      setFirstName(member.first_name);
      setLastName(member.last_name);
    }
  }, [member]);

  useEffect(() => {
    if (member && !member.referred_by && typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("lf_ref");
        if (stored && !sponsorInput) {
          setSponsorInput(stored);
        }
      } catch {}
    }
  }, [member]);

  const saveRow = async (patch: Partial<Member>) => {
    if (!user) return null;
    const { data, error } = await supabase
      .from("members")
      .upsert(
        { user_id: user.id, ...patch },
        { onConflict: "user_id" },
      )
      .select(
        "id,user_id,first_name,last_name,avatar_url,serial,status,created_at,referred_by",
      )
      .single();
    if (error) throw error;
    queryClient.setQueryData(["my-member", user.id], data);
    queryClient.invalidateQueries({ queryKey: ["members"] });
    return data as Member;
  };

  const onPickPhoto = async (file: File) => {
    if (!user) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const avatarUrl = await uploadMedia(file, "image");
      await saveRow({ avatar_url: avatarUrl });
      setMsg("Photo mise à jour avec succès.");
    } catch (e: unknown) {
      setErr(
        e instanceof Error
          ? e.message
          : "Erreur lors du téléchargement de la photo.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onSaveIdentity = async () => {
    if (!user) return;
    const f = firstName.trim();
    const l = lastName.trim();
    if (f.length < 2 || l.length < 2) {
      setErr("Le prénom et le nom doivent comporter au moins 2 caractères.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const updated = await saveRow({ first_name: f, last_name: l });
      if (updated?.serial) {
        setMsg(`Identité enregistrée. Votre Serial Number : ${updated.serial}`);
      } else {
        setMsg("Identité enregistrée.");
      }
    } catch (e: unknown) {
      setErr(
        e instanceof Error
          ? e.message
          : "Erreur lors de l'enregistrement de votre identité.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onLinkSponsor = async () => {
    if (!user || !member) return;
    const code = sponsorInput.trim().toUpperCase();
    if (!code) {
      setSponsorErr("Veuillez saisir un code Serial (ex. LF-0002).");
      return;
    }
    if (member.serial && code === member.serial.toUpperCase()) {
      setSponsorErr("Vous ne pouvez pas vous parrainer vous-même.");
      return;
    }
    setSavingSponsor(true);
    setSponsorErr(null);
    setSponsorOk(null);
    try {
      const { data: sponsor, error: spErr } = await supabase
        .from("members")
        .select("id,serial,first_name,last_name,status")
        .ilike("serial", code)
        .maybeSingle();

      if (spErr) throw spErr;
      if (!sponsor) {
        setSponsorErr(`Aucun membre trouvé avec le Serial ${code}.`);
        return;
      }

      await saveRow({ referred_by: code });
      try {
        localStorage.removeItem("lf_ref");
      } catch {}
      setSponsorOk(
        `Parrain lié avec succès : ${code} (${sponsor.first_name} ${sponsor.last_name}).`,
      );
    } catch (e: unknown) {
      setSponsorErr(
        e instanceof Error ? e.message : "Erreur lors de la liaison du parrain.",
      );
    } finally {
      setSavingSponsor(false);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    queryClient.clear();
  };

  const displayName = member ? fullName(member) : "";
  const canConfirm =
    firstName.trim().length > 1 && lastName.trim().length > 1 && !busy;

  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-28">
      {/* En-tête de la page */}
      <header className="flex items-center gap-3 border-b border-border pb-5">
        <img
          src={lfLogo.url}
          alt="Living Fellowship"
          className="h-14 w-14 shrink-0 select-none"
        />
        <div>
          <h1 className="min-w-0 break-words text-xl font-bold text-foreground">
            Living Fellowship
          </h1>
          <p className="text-xs text-muted-foreground">
            Espace personnel & Studio Créateur
          </p>
        </div>
      </header>

      {/* Contenu principal */}
      <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Chargement…
          </p>
        ) : !user ? (
          <div>
            <h2 className="text-sm font-semibold text-foreground">Mon profil</h2>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              Connectez-vous pour accéder à vos vidéos, vos réels, vos statistiques
              créateur et gérer votre profil Living Fellowship.
            </p>
            <Button asChild className="mt-4 w-full">
              <Link to="/auth">Se connecter / Créer un compte</Link>
            </Button>
            <Button asChild variant="outline" className="mt-3 w-full">
              <Link to="/parametres">Paramètres</Link>
            </Button>
          </div>
        ) : activeTab === "profil" ? (
          /* ========================================================
             VUE 1 : PROFIL SOCIAL & STUDIO CRÉATEUR
             ======================================================== */
          <div>
            {/* Header de la carte avec bascule vers Paramètres */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Mon Profil
                </span>
                {member?.status === "Vérifié" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[0.65rem] font-medium text-primary">
                    <Sparkles className="h-3 w-3" /> Créateur
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("parametres")}
                className="gap-2 rounded-xl border-border bg-background/50 hover:border-primary hover:text-primary transition-all text-xs font-medium"
              >
                <Settings className="h-3.5 w-3.5 text-primary" />
                <span>Paramètres</span>
              </Button>
            </div>

            {/* Centre de profil : Avatar + Infos */}
            <div className="mt-4 flex flex-col items-center text-center">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setViewer(true)}
                  aria-label="Voir ma photo en grand"
                  className="lf-ring-gradient rounded-full p-[3px] transition-transform hover:scale-[1.03]"
                >
                  <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-background text-3xl font-extrabold text-foreground sm:h-32 sm:w-32">
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={displayName || "Ma photo"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initialsOf(displayName || "LF")
                    )}
                  </div>
                </button>

                {/* Bouton rapide changer la photo */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  aria-label="Changer la photo"
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform hover:scale-110 active:scale-95 disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onPickPhoto(f);
                  e.target.value = "";
                }}
              />

              {/* Nom & Prénom du membre */}
              <h3 className="mt-3.5 text-lg font-bold text-foreground sm:text-xl">
                {displayName || "Membre Living Fellowship"}
              </h3>

              {/* Badges Serial et Statut */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-muted-foreground">
                  {member?.serial ?? "Serial en attente"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                  {member?.status ?? "Non Vérifié"}
                  <VerificationBadge
                    isCeo={isCeo}
                    verified={member?.status === "Vérifié"}
                  />
                </span>
              </div>

              {/* ===================================================
                  TABLEAU DE BORD CRÉATEUR : 5 COMPTEURS EN TEMPS RÉEL
                  =================================================== */}
              <div className="mt-5 grid w-full grid-cols-5 divide-x divide-border/60 rounded-2xl border border-border/80 bg-background/70 py-3 shadow-inner">
                {/* 1. Publications */}
                <div className="px-1 text-center">
                  <p className="text-base font-extrabold text-foreground sm:text-lg">
                    {loadingVideos || videosError ? "—" : totalPublications}
                  </p>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    Posts
                  </p>
                </div>

                {/* 2. Total Vues */}
                <div className="px-1 text-center">
                  <p className="flex items-center justify-center gap-0.5 text-base font-extrabold text-foreground sm:text-lg">
                    <Eye className="h-3 w-3 text-sky-500 hidden sm:inline" />
                    <span>{loadingVideos || videosError ? "—" : totalViews}</span>
                  </p>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    Vues
                  </p>
                </div>

                {/* 3. Total Likes */}
                <div className="px-1 text-center">
                  <p className="flex items-center justify-center gap-0.5 text-base font-extrabold text-foreground sm:text-lg">
                    <Heart className="h-3 w-3 text-rose-500 fill-rose-500/30 hidden sm:inline" />
                    <span>{loadingVideos || videosError ? "—" : totalLikes}</span>
                  </p>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    J'aime
                  </p>
                </div>

                {/* 4. Followers */}
                <div className="px-1 text-center">
                  <p className="text-base font-extrabold text-foreground sm:text-lg">
                    {followCounts ? followCounts.followersCount : "—"}
                  </p>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    Abonnés
                  </p>
                </div>

                {/* 5. Abonnements */}
                <div className="px-1 text-center">
                  <p className="text-base font-extrabold text-foreground sm:text-lg">
                    {followCounts ? followCounts.followingCount : "—"}
                  </p>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    Suivis
                  </p>
                </div>
              </div>

              {(videosError || followError) && <p role="alert" className="mt-3 text-sm text-destructive">Impossible de charger certains compteurs. Vérifiez votre connexion puis réessayez.</p>}

              {/* Parrain lié si présent */}
              {member?.referred_by && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
                  <span>Parrainé par :</span>
                  <span className="font-mono font-bold">{member.referred_by}</span>
                </div>
              )}
            </div>

            {/* ===================================================
                BARRE D'ONGLETS : Publications | Réels | Bibliothèque | Historique
                =================================================== */}
            <div className="mt-8 pt-4 border-t border-border/50">
              <div className="grid grid-cols-4 gap-1 rounded-2xl bg-muted/30 p-1 border border-border/40">
                {/* 1. Publications */}
                <button
                  type="button"
                  onClick={() => setMediaTab("publications")}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 rounded-xl text-xs font-semibold transition-all ${
                    mediaTab === "publications"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" />
                  <span className="text-[0.7rem] sm:text-xs">Vidéos ({publications.length})</span>
                </button>

                {/* 2. Réels */}
                <button
                  type="button"
                  onClick={() => setMediaTab("reels")}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 rounded-xl text-xs font-semibold transition-all ${
                    mediaTab === "reels"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span className="text-[0.7rem] sm:text-xs">Réels ({reels.length})</span>
                </button>

                {/* 3. Bibliothèque */}
                <button
                  type="button"
                  onClick={() => setMediaTab("bibliotheque")}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 rounded-xl text-xs font-semibold transition-all ${
                    mediaTab === "bibliotheque"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span className="text-[0.7rem] sm:text-xs">J'aime</span>
                </button>

                {/* 4. Historique */}
                <button
                  type="button"
                  onClick={() => setMediaTab("historique")}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 rounded-xl text-xs font-semibold transition-all ${
                    mediaTab === "historique"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  <span className="text-[0.7rem] sm:text-xs">Historique</span>
                </button>
              </div>

              {/* ===================================================
                  CONTENU DE L'ONGLET SÉLECTIONNÉ
                  =================================================== */}
              <div className="mt-5">
                {(mediaTab === "historique" ? historyError : mediaTab === "bibliotheque" ? likedError : videosError) ? (
                  <div role="alert" className="space-y-3 py-6 text-sm">
                    <p className="text-destructive">Impossible de charger {mediaTab === "historique" ? "votre historique" : mediaTab === "bibliotheque" ? "vos vidéos aimées" : "vos publications"}. Vos données n’ont pas été supprimées.</p>
                    <Button variant="outline" onClick={() => { void (mediaTab === "historique" ? refetchHistory() : mediaTab === "bibliotheque" ? refetchLiked() : refetchVideos()); }}>Réessayer</Button>
                  </div>
                ) : <>
                {/* A. PUBLICATIONS (VIDÉOS STANDARDS) */}
                {mediaTab === "publications" && (
                  <div>
                    {loadingVideos ? (
                      <p className="py-10 text-center text-xs text-muted-foreground">
                        Chargement de vos publications…
                      </p>
                    ) : publications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/30 px-6 py-10 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                          <VideoIcon className="h-6 w-6" />
                        </div>
                        <h4 className="mt-3 text-sm font-semibold text-foreground">
                          Aucune vidéo longue pour le moment
                        </h4>
                        <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
                          Partagez vos enseignements, messages et vidéos avec toute la communauté Living Fellowship.
                        </p>
                        {member?.status === "Vérifié" ? (
                          <p className="mt-3 text-xs font-medium text-primary">
                            Utilisez le bouton « Publier » du menu en bas pour ajouter votre première vidéo !
                          </p>
                        ) : (
                          <p className="mt-3 text-xs text-amber-500 font-medium">
                            La publication est réservée aux membres avec le badge vérifié.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {publications.map((vid) => (
                          <div
                            key={vid.id}
                            className="group overflow-hidden rounded-2xl border border-border/80 bg-card hover:border-primary/50 transition-all shadow-sm"
                          >
                            <div className="relative aspect-video w-full bg-black/80">
                              <video
                                src={vid.video_url}
                                preload="metadata"
                                className="h-full w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedVideo(vid)}
                                aria-label="Lire la vidéo"
                                className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10 transition-colors"
                              >
                                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow-lg group-hover:scale-110 transition-transform">
                                  <Play className="h-5 w-5 ml-0.5 fill-current" />
                                </div>
                              </button>
                              {vid.duration_seconds && (
                                <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[0.65rem] font-medium text-white">
                                  {formatDuration(vid.duration_seconds)}
                                </span>
                              )}
                            </div>
                            <div className="p-3">
                              <h5 className="font-semibold text-sm line-clamp-1 text-foreground">
                                {vid.title || "Vidéo sans titre"}
                              </h5>
                              <p className="text-[0.7rem] text-muted-foreground mt-0.5">
                                {formatDate(vid.created_at)}
                              </p>
                              {/* Métriques vidéo */}
                              <div className="mt-2.5 flex items-center justify-between border-t border-border/40 pt-2 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-1 text-[0.75rem]">
                                  <Eye className="h-3.5 w-3.5 text-sky-500" />
                                  <span>{vid.views_count || 0}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[0.75rem]">
                                  <Heart className="h-3.5 w-3.5 text-rose-500 fill-rose-500/20" />
                                  <span>{vid.likes_count || 0}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[0.75rem]">
                                  <MessageCircle className="h-3.5 w-3.5 text-emerald-500" />
                                  <span>{vid.comments_count || 0}</span>
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* B. RÉELS VERTICAUX */}
                {mediaTab === "reels" && (
                  <div>
                    {loadingVideos ? (
                      <p className="py-10 text-center text-xs text-muted-foreground">
                        Chargement de vos réels…
                      </p>
                    ) : reels.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/30 px-6 py-10 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                          <Film className="h-6 w-6" />
                        </div>
                        <h4 className="mt-3 text-sm font-semibold text-foreground">
                          Aucun Réel vertical pour le moment
                        </h4>
                        <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
                          Partagez vos courts extraits, témoignages et moments forts au format Réel plein écran.
                        </p>
                        {member?.status === "Vérifié" ? (
                          <p className="mt-3 text-xs font-medium text-primary">
                            Utilisez le bouton « Publier » en bas et sélectionnez « Réel » !
                          </p>
                        ) : (
                          <p className="mt-3 text-xs text-amber-500 font-medium">
                            La publication est réservée aux membres avec le badge vérifié.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {reels.map((reel) => (
                          <div
                            key={reel.id}
                            className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-border/80 bg-black shadow-sm"
                          >
                            <video
                              src={reel.video_url}
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedVideo(reel)}
                              aria-label="Regarder le réel"
                              className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent to-black/20 p-2.5 text-left"
                            >
                              <span className="self-end rounded-full bg-black/60 px-2 py-0.5 text-[0.65rem] font-bold text-white">
                                Réel
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-white line-clamp-2 drop-shadow-md">
                                  {reel.title || "Réel Living Fellowship"}
                                </p>
                                <div className="mt-1.5 flex items-center gap-3 text-[0.7rem] font-bold text-white/90">
                                  <span className="flex items-center gap-1">
                                    <Eye className="h-3 w-3 text-sky-400" />
                                    <span>{reel.views_count || 0}</span>
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Heart className="h-3 w-3 text-rose-400 fill-rose-400" />
                                    <span>{reel.likes_count || 0}</span>
                                  </span>
                                </div>
                              </div>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* C. BIBLIOTHÈQUE (VIDÉOS AIMÉES & FAVORIS) */}
                {mediaTab === "bibliotheque" && (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <FolderHeart className="h-4 w-4 text-rose-500" />
                        <span>Vidéos que vous avez aimées</span>
                      </h4>
                      <span className="text-xs text-muted-foreground">
                        {likedVideos.length} contenu(s)
                      </span>
                    </div>

                    {loadingLiked ? (
                      <p className="py-10 text-center text-xs text-muted-foreground">
                        Chargement de votre bibliothèque…
                      </p>
                    ) : likedVideos.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/30 px-6 py-10 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
                          <Heart className="h-6 w-6" />
                        </div>
                        <h4 className="mt-3 text-sm font-semibold text-foreground">
                          Aucune vidéo aimée pour le moment
                        </h4>
                        <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
                          Lorsque vous aimez une vidéo ou un réel sur l'Accueil, il apparaîtra ici dans votre bibliothèque privée.
                        </p>
                        <Button asChild variant="outline" size="sm" className="mt-4 rounded-xl">
                          <Link to="/">Explorer les vidéos sur l'Accueil</Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {likedVideos.map((vid) => (
                          <div
                            key={vid.id}
                            className="flex gap-3 rounded-2xl border border-border/80 bg-card p-2.5 hover:border-primary/50 transition-all"
                          >
                            <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-black">
                              <video
                                src={vid.video_url}
                                preload="metadata"
                                className="h-full w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedVideo(vid)}
                                aria-label="Lire la vidéo"
                                className="absolute inset-0 flex items-center justify-center bg-black/40 hover:bg-black/20"
                              >
                                <Play className="h-4 w-4 fill-white text-white" />
                              </button>
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                              <div>
                                <h5 className="font-semibold text-xs line-clamp-2 text-foreground">
                                  {vid.title || "Vidéo sans titre"}
                                </h5>
                                <p className="text-[0.7rem] text-muted-foreground mt-0.5 line-clamp-1">
                                  Par {vid.author_name}
                                </p>
                              </div>
                              <div className="flex items-center gap-3 text-[0.7rem] text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Eye className="h-3 w-3 text-sky-500" />
                                  <span>{vid.views_count || 0}</span>
                                </span>
                                <span className="flex items-center gap-1">
                                  <Heart className="h-3 w-3 text-rose-500 fill-rose-500" />
                                  <span>{vid.likes_count || 0}</span>
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* D. HISTORIQUE DE VISIONNAGE */}
                {mediaTab === "historique" && (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-sky-500" />
                        <span>Historique récent de visionnage</span>
                      </h4>
                      <span className="text-xs text-muted-foreground">
                        {historyVideos.length} vidéo(s) vue(s)
                      </span>
                    </div>

                    {loadingHistory ? (
                      <p className="py-10 text-center text-xs text-muted-foreground">
                        Chargement de votre historique…
                      </p>
                    ) : historyVideos.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/30 px-6 py-10 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-500">
                          <History className="h-6 w-6" />
                        </div>
                        <h4 className="mt-3 text-sm font-semibold text-foreground">
                          Aucun historique de visionnage
                        </h4>
                        <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
                          Les vidéos et les réels que vous regardez seront enregistrés ici automatiquement pour que vous puissiez les retrouver facilement.
                        </p>
                        <Button asChild variant="outline" size="sm" className="mt-4 rounded-xl">
                          <Link to="/">Commencer à regarder</Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {historyVideos.map((vid) => (
                          <div
                            key={vid.id}
                            className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card p-2.5 hover:border-primary/50 transition-all"
                          >
                            <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-xl bg-black">
                              <video
                                src={vid.video_url}
                                preload="metadata"
                                className="h-full w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedVideo(vid)}
                                aria-label="Lire la vidéo"
                                className="absolute inset-0 flex items-center justify-center bg-black/40 hover:bg-black/20"
                              >
                                <Play className="h-4 w-4 fill-white text-white" />
                              </button>
                            </div>
                            <div className="min-w-0 flex-1">
                              <h5 className="font-semibold text-xs line-clamp-1 text-foreground">
                                {vid.title || "Vidéo sans titre"}
                              </h5>
                              <p className="text-[0.7rem] text-muted-foreground mt-0.5">
                                Par {vid.author_name} ({vid.author_serial || "Membre"})
                              </p>
                              <div className="mt-1 flex items-center gap-3 text-[0.65rem] text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Eye className="h-3 w-3 text-sky-500" />
                                  <span>{vid.views_count || 0} vues</span>
                                </span>
                                <span className="flex items-center gap-1">
                                  <Heart className="h-3 w-3 text-rose-500 fill-rose-500/20" />
                                  <span>{vid.likes_count || 0} j'aime</span>
                                </span>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedVideo(vid)}
                              className="shrink-0 h-8 w-8 p-0 text-primary"
                            >
                              <Play className="h-4 w-4 fill-current" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                </>}
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================
             VUE 2 : ONGLET PARAMÈTRES (RÉGLAGES & COMPTE)
             ======================================================== */
          <div className="space-y-6">
            {/* Header avec retour au profil */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveTab("profil")}
                className="gap-1.5 -ml-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Retour au profil</span>
              </Button>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Paramètres
              </span>
            </div>

            {/* Raccourcis Paramètres du compte & Espace CEO */}
            <div className="space-y-2.5">
              <Button
                type="button"
                variant="outline"
                className="w-full flex-col items-start gap-1 whitespace-normal rounded-xl py-4 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                onClick={() => void navigate({ to: "/parametres" })}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <SlidersHorizontal className="h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0 font-semibold text-sm">Paramètres avancés du compte</span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">Vérification, Sécurité →</span>
              </Button>

              {isCeo && (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full flex-col items-start gap-1 whitespace-normal rounded-xl py-4 font-semibold uppercase tracking-wider text-left sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  onClick={() => void navigate({ to: "/ceo" })}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Crown className="h-4 w-4 shrink-0 text-amber-500" />
                    <span className="min-w-0">Espace CEO</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-xs font-normal normal-case tracking-normal">Administration →</span>
                </Button>
              )}
            </div>

            {/* Formulaire identité */}
            <div className="rounded-xl border border-border/70 bg-background/40 p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Modifier mon identité
              </h3>
              <div>
                <Label htmlFor="first_name" className="text-xs">
                  Prénom
                </Label>
                <Input
                  id="first_name"
                  value={firstName}
                  disabled={busy}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ex : Bonaventure"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="last_name" className="text-xs">
                  Nom
                </Label>
                <Input
                  id="last_name"
                  value={lastName}
                  disabled={busy}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ex : Tuyisenge"
                  className="mt-1"
                />
              </div>

              {msg && <p className="text-xs text-primary">{msg}</p>}
              {err && <p className="text-xs text-destructive">{err}</p>}

              <Button
                className="w-full mt-2"
                disabled={!canConfirm}
                onClick={onSaveIdentity}
              >
                {busy
                  ? "Enregistrement…"
                  : member?.serial
                    ? "Mettre à jour mon identité"
                    : "Confirmer mon identité et générer mon Serial"}
              </Button>
            </div>

            {/* Section ajout d'un parrain (si absent) */}
            {!member?.referred_by && (
              <div className="rounded-xl border border-dashed border-border p-4 bg-muted/20">
                <p className="text-xs font-semibold text-foreground">
                  Avez-vous un parrain Living Fellowship ?
                </p>
                <p className="mt-1 text-[0.75rem] text-muted-foreground">
                  Si un membre vous a invité, entrez son Serial Number (ex : LF-0002).
                </p>

                <div className="mt-3 flex gap-2">
                  <Input
                    placeholder="LF-0000"
                    value={sponsorInput}
                    disabled={savingSponsor}
                    onChange={(e) => setSponsorInput(e.target.value.toUpperCase())}
                    className="font-mono text-xs uppercase"
                  />
                  <Button
                    size="sm"
                    disabled={savingSponsor || !sponsorInput.trim()}
                    onClick={onLinkSponsor}
                  >
                    {savingSponsor ? "…" : "Lier"}
                  </Button>
                </div>

                {sponsorOk && <p className="mt-2 text-xs text-primary">{sponsorOk}</p>}
                {sponsorErr && <p className="mt-2 text-xs text-destructive">{sponsorErr}</p>}
              </div>
            )}

            {/* Bouton de déconnexion */}
            <div className="pt-2">
              <Button
                variant="destructive"
                className="w-full gap-2 rounded-xl"
                onClick={signOut}
              >
                <LogOut className="h-4 w-4" />
                <span>Se déconnecter</span>
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Lecteur Modal Plein Écran pour la lecture de vidéo sélectionnée */}
      {selectedVideo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-3 sm:p-6 animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            {/* Header du lecteur */}
            <div className="flex items-center justify-between border-b border-border/60 bg-muted/30 px-4 py-3">
              <div className="min-w-0 flex-1 pr-3">
                <h4 className="text-sm font-bold text-foreground line-clamp-1">
                  {selectedVideo.title || "Lecture vidéo"}
                </h4>
                <p className="text-[0.7rem] text-muted-foreground">
                  Par {selectedVideo.author_name} ({selectedVideo.author_serial || "Membre"})
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedVideo(null)}
                className="h-8 w-8 rounded-full p-0 text-muted-foreground hover:text-foreground"
              >
                ✕
              </Button>
            </div>

            {/* Lecteur vidéo */}
            <div
              className={`w-full bg-black ${
                selectedVideo.type === "reel" ? "aspect-[9/16] max-h-[70vh]" : "aspect-video"
              } flex items-center justify-center`}
            >
              <video
                src={selectedVideo.video_url}
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              />
            </div>

            {/* Description et métriques */}
            <div className="p-4 space-y-2">
              {selectedVideo.description && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {selectedVideo.description}
                </p>
              )}
              <div className="flex items-center justify-between border-t border-border/40 pt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-sky-500" />
                  <span>{selectedVideo.views_count || 0} vues</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                  <span>{selectedVideo.likes_count || 0} mentions J'aime</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4 text-emerald-500" />
                  <span>{selectedVideo.comments_count || 0} commentaires</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Contact & Support */}
      <section className="mt-6 mb-12 rounded-2xl border border-border bg-card p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Contact & Support
        </h3>
        <p className="mt-2 text-xs text-muted-foreground">
          Une question sur votre adhésion ou vos droits d'accès ? Contactez
          l'administration Living Fellowship à{" "}
          <a
            href="mailto:contact@livingfellowship.org"
            className="text-primary hover:underline"
          >
            contact@livingfellowship.org
          </a>
          .
        </p>
      </section>

      <AvatarViewer
        open={viewer}
        onOpenChange={setViewer}
        src={avatarSrc}
        name={displayName || "Photo"}
        serial={member?.serial ?? null}
      />
    </main>
  );
}