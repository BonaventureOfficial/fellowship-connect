import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRolesMap } from "@/lib/roles";
import { VerificationBadge } from "@/components/PlatinumBadge";

/** Statuts des membres (user_id -> statut), partagés en cache par tous les badges. */
function useMemberStatuses() {
  return useQuery({
    queryKey: ["member-statuses"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("members").select("user_id,status");
      if (error) throw error;
      const map = new Map<string, string>();
      for (const row of (data ?? []) as { user_id: string | null; status: string | null }[]) {
        if (row.user_id) map.set(row.user_id, row.status ?? "");
      }
      return map;
    },
  });
}

/** Badge de l'auteur : platinum pour le CEO, bleu pour les membres vérifiés, rien sinon. */
export function AuthorBadge({ userId, className = "h-3.5 w-3.5" }: { userId: string | null | undefined; className?: string }) {
  const { data: statuses } = useMemberStatuses();
  const { rolesMap } = useRolesMap();
  if (!userId) return null;
  const isCeo = rolesMap.get(userId)?.includes("ceo") ?? false;
  const verified = String(statuses?.get(userId) ?? "").trim().toLocaleLowerCase("fr") === "vérifié";
  if (!isCeo && !verified) return null;
  return <VerificationBadge isCeo={isCeo} verified={verified} className={className} />;
}
