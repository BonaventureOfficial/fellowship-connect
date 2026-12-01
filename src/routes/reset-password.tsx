import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lfLogo } from "@/lib/assets";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Living Fellowship — Nouveau mot de passe" },
      {
        name: "description",
        content: "Définissez un nouveau mot de passe pour votre compte Living Fellowship.",
      },
      { property: "og:title", content: "Living Fellowship — Nouveau mot de passe" },
      { property: "og:description", content: "Réinitialisation du mot de passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordComponent,
});

function ResetPasswordComponent() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function initAuthRecovery() {
      if (typeof window === "undefined") return;

      const url = new URL(window.location.href);
      const searchParams = url.searchParams;
      const hash = window.location.hash;

      // 1. Détection d'une éventuelle erreur renvoyée par Supabase dans l'URL
      const errorDescription =
        searchParams.get("error_description") ||
        (hash.includes("error_description=")
          ? new URLSearchParams(hash.substring(1)).get("error_description")
          : null);

      if (errorDescription) {
        if (!mounted) return;
        setInvalid(true);
        setErrorDetails(decodeURIComponent(errorDescription.replace(/\+/g, " ")));
        setChecking(false);
        return;
      }

      // 2. Gestion du flux PKCE moderne (code dans les paramètres d'URL)
      const code = searchParams.get("code");
      if (code) {
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && data.session) {
            if (!mounted) return;
            setReady(true);
            setInvalid(false);
            setChecking(false);
            return;
          }
        } catch {
          // Si l'échange échoue, on continue les vérifications ci-dessous
        }
      }

      // 3. Gestion du flux implicite (hash avec type=recovery ou access_token)
      if (hash.includes("type=recovery") || hash.includes("access_token")) {
        if (!mounted) return;
        setReady(true);
        setInvalid(false);
        setChecking(false);
        return;
      }

      // 4. Vérification d'une session active de récupération
      const { data } = await supabase.auth.getSession();
      if (data?.session) {
        if (!mounted) return;
        setReady(true);
        setInvalid(false);
        setChecking(false);
        return;
      }

      // 5. Attente courte au cas où le client Supabase termine l'initialisation
      const timer = setTimeout(() => {
        if (!mounted) return;
        setChecking(false);
        setInvalid(true);
      }, 1500);

      return () => clearTimeout(timer);
    }

    // Écoute des événements d'authentification Supabase
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        if (!mounted) return;
        setReady(true);
        setInvalid(false);
        setChecking(false);
      }
    });

    initAuthRecovery();

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe?.();
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);

    if (password.length < 6) {
      setErr("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (password !== password2) {
      setErr("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      setTimeout(() => navigate({ to: "/profil" }), 2000);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Une erreur est survenue lors de la mise à jour.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 pb-24 pt-10">
      <div className="text-center">
        <img src={lfLogo.url} alt="Living Fellowship" className="mx-auto h-20 w-20 select-none" />
        <h1 className="mt-3 text-xl font-bold text-foreground">Nouveau mot de passe</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choisissez un nouveau mot de passe pour votre compte.
        </p>
      </div>

      {checking && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="mt-3 text-sm text-muted-foreground">
            Vérification du lien de sécurité…
          </p>
        </div>
      )}

      {!checking && invalid && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-sm font-medium text-destructive">
            Ce lien est invalide ou a expiré.
          </p>
          {errorDetails && (
            <p className="mt-1 text-xs text-muted-foreground">{errorDetails}</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Les liens de récupération ne sont utilisables qu'une seule fois.
          </p>
          <Button className="mt-4 w-full" onClick={() => navigate({ to: "/auth" })}>
            Demander un nouveau lien
          </Button>
        </div>
      )}

      {!checking && ready && !done && (
        <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="space-y-1.5">
            <Label htmlFor="pw1">Nouveau mot de passe</Label>
            <div className="relative">
              <Input
                id="pw1"
                type={showPw ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pr-20"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-xs font-medium text-primary hover:bg-secondary"
                aria-label={showPw ? "Cacher le mot de passe" : "Afficher le mot de passe"}
              >
                {showPw ? "Cacher" : "Afficher"}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pw2">Confirmer le mot de passe</Label>
            <Input
              id="pw2"
              type={showPw ? "text" : "password"}
              required
              minLength={6}
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
            />
          </div>

          {err && <p className="text-xs text-destructive">{err}</p>}

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
          </Button>
        </form>
      )}

      {done && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-sm font-semibold text-primary">
            ✓ Mot de passe mis à jour avec succès !
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Redirection automatique vers votre profil…
          </p>
        </div>
      )}
    </main>
  );
}