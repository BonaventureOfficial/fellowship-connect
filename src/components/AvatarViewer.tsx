import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PlatinumBadge } from "@/components/PlatinumBadge";
import { fullName, initialsOf, type Member } from "@/lib/members";
import { useFollowCounts } from "@/lib/follows";
import { FollowButton } from "@/components/FollowButton";
import { Calendar } from "lucide-react";

export function formatJoinedDate(iso?: string | null) {
  if (!iso) return "Date d'adhésion inconnue";
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  } catch {
    return "Date d'adhésion inconnue";
  }
}

export interface AvatarViewerProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  member?: Member | null;
  src?: string | null;
  name?: string;
  serial?: string | null;
  isCeo?: boolean;
}

export function AvatarViewer({
  open,
  onOpenChange,
  member,
  src,
  name,
  serial,
  isCeo = false,
}: AvatarViewerProps) {
  const avatarUrl = member?.avatar_url ?? src;
  const displayName = member ? fullName(member) : name ?? "Membre";
  const displaySerial = member?.serial ?? serial ?? "LF-…";
  const isVerified =
    String(member?.status ?? "").trim().toLocaleLowerCase("fr") === "vérifié";

  const { data: followCounts } = useFollowCounts(member?.user_id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm border-border bg-card p-6 shadow-2xl rounded-3xl">
        <DialogTitle className="sr-only">Profil de {displayName}</DialogTitle>
        <DialogDescription className="sr-only">
          Informations et biographie du membre {displayName}
        </DialogDescription>

        <div className="flex flex-col items-center text-center space-y-4">
          {/* GRANDE PHOTO DE PROFIL */}
          <div className="lf-ring-gradient w-44 h-44 sm:w-48 sm:h-48 rounded-3xl p-[3px] shadow-xl">
            <div className="h-full w-full overflow-hidden rounded-[21px] bg-background">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-5xl font-black text-muted-foreground bg-muted/30">
                  {initialsOf(displayName)}
                </div>
              )}
            </div>
          </div>

          {/* NOM & BADGES */}
          <div>
            <div className="flex items-center justify-center gap-2">
              <h3 className="text-lg font-bold text-foreground">
                {displayName}
              </h3>
              {isVerified && (
                <PlatinumBadge
                  className="h-4 w-4"
                  variant={isCeo ? "platinum" : "blue"}
                />
              )}
            </div>

            <div className="mt-1 flex items-center justify-center gap-2">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {displaySerial}
              </span>
              <span className="text-muted-foreground text-xs">·</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-bold ${
                  isVerified
                    ? "bg-foreground/10 text-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isVerified ? "bg-foreground" : "bg-muted-foreground"
                  }`}
                />
                {member?.status ?? (isVerified ? "Vérifié" : "Membre")}
              </span>
            </div>
          </div>

          {/* DATE D'ADHÉSION */}
          <div className="w-full flex items-center justify-center gap-2 rounded-xl bg-muted/40 border border-border/60 py-2 px-3 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>
              A rejoint LF le{" "}
              <strong className="font-semibold text-foreground">
                {formatJoinedDate(member?.created_at)}
              </strong>
            </span>
          </div>

          {/* BIOGRAPHIE */}
          <div className="w-full rounded-2xl border border-border/70 bg-muted/20 p-3 text-left">
            <p className="text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground mb-1">
              Biographie
            </p>
            <p className="text-xs text-foreground/90 leading-relaxed italic">
              {(member as { bio?: string | null } | null | undefined)?.bio?.trim()
                ? `« ${(member as { bio?: string | null }).bio!.trim()} »`
                : "Membre engagé au sein de la communauté Living Fellowship."}
            </p>
          </div>

          {/* STATISTIQUES FOLLOWERS / SUIVIS */}
          {member?.user_id && (
            <div className="grid grid-cols-2 gap-2 w-full text-center">
              <div className="rounded-xl border border-border/50 bg-background/60 p-2">
                <span className="block text-base font-bold text-foreground">
                  {followCounts ? followCounts.followersCount : 0}
                </span>
                <span className="text-[0.65rem] uppercase font-bold text-muted-foreground">
                  Followers
                </span>
              </div>
              <div className="rounded-xl border border-border/50 bg-background/60 p-2">
                <span className="block text-base font-bold text-foreground">
                  {followCounts ? followCounts.followingCount : 0}
                </span>
                <span className="text-[0.65rem] uppercase font-bold text-muted-foreground">
                  Abonnements
                </span>
              </div>
            </div>
          )}

          {/* BOUTON SUIVRE */}
          {member && (
            <div className="pt-1 w-full flex justify-center">
              <FollowButton targetMember={member} />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}