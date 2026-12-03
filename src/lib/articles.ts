import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapUnderline from "@tiptap/extension-underline";
import TiptapLink from "@tiptap/extension-link";
import { Bold, Italic, Underline, Heading2, List, Quote, Undo2, Redo2, Link2, ImagePlus, Eye, Pencil, Send, Loader2, Film, Video, Image, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ArticleBody, sanitizeArticle } from "@/components/ArticleBody";
import { canPublishArticle, validateArticle, type ArticleKind } from "@/lib/article-content";
import { articleError } from "@/lib/articles";
import { mediaClient } from "@/lib/media-client";
import { uploadMedia, validateMediaFile } from "@/lib/media-upload";
import type { Member } from "@/lib/members";

type MediaKind = "video" | "reel" | ArticleKind;

export function ArticleEditor({ kind, member, userId, onKindChange, onClose }: {
  kind: ArticleKind;
  member: Member | null | undefined;
  userId: string | undefined;
  onKindChange: (kind: MediaKind) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [standfirst, setStandfirst] = useState("");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [, setRevision] = useState(0);
  const editor = useEditor({
    extensions: [StarterKit,
      TiptapUnderline,
      TiptapLink.configure({ openOnClick: false, HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" } })],
    immediatelyRender: false,
    content: "<p></p>",
    editorProps: { attributes: { class: "gazzeta-body min-h-52 px-4 py-4 outline-none", role: "textbox", "aria-label": "Corps de l’article", "aria-multiline": "true" } },
    onTransaction: () => setRevision((revision) => revision + 1),
  });
  const eligible = canPublishArticle(member?.status);

  useEffect(() => {
    if (!file) { setImagePreview(null); return; }
    const url = URL.createObjectURL(file);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => { editor?.setEditable(!busy); }, [editor, busy]);

  const publish = async () => {
    if (busy || !editor) return;
    setError(null);
    if (!userId || !eligible) { setError("Un compte vérifié est requis pour publier."); return; }
    try { validateArticle({ title, bodyText: editor.getText(), kind, hasImage: !!file }); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Article incomplet."); return; }
    setBusy(true);
    try {
      // Check destination readiness before uploading so a missing table cannot orphan a photo.
      const { error: readinessError } = await mediaClient.from("gazzeta_articles").select("id").limit(1);
      if (readinessError) throw new Error(articleError(readinessError));
      const imageUrl = file ? await uploadMedia(file, "image", (percent) => setProgress(percent)) : null;
      const { data, error: insertError } = await mediaClient.from("gazzeta_articles").insert({
        user_id: userId, kind, title: title.trim(), standfirst: standfirst.trim(),
        body_html: sanitizeArticle(editor.getHTML()), image_url: imageUrl,
        image_caption: caption.trim(),
        author_name: `${member?.first_name ?? ""} ${member?.last_name ?? ""}`.trim() || "Membre",
        author_avatar: member?.avatar_url ?? null, author_serial: member?.serial ?? null,
      }).select("id").single();
      if (insertError) throw new Error(articleError(insertError));
      if (!data) throw new Error("La publication n’a pas été confirmée.");
      await queryClient.invalidateQueries({ queryKey: ["gazzeta"] });
      await navigate({ to: "/gazzeta/$articleId", params: { articleId: data.id } });
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible de publier cet article.");
    } finally { setBusy(false); }
  };

  const tools = [
    { label: "Gras", icon: Bold, active: editor?.isActive("bold"), run: () => editor?.chain().focus().toggleBold().run() },
    { label: "Italique", icon: Italic, active: editor?.isActive("italic"), run: () => editor?.chain().focus().toggleItalic().run() },
    { label: "Souligner", icon: Underline, active: editor?.isActive("underline"), run: () => editor?.chain().focus().toggleUnderline().run() },
    { label: "Sous-titre", icon: Heading2, active: editor?.isActive("heading", { level: 2 }), run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Liste", icon: List, active: editor?.isActive("bulletList"), run: () => editor?.chain().focus().toggleBulletList().run() },
    { label: "Citation", icon: Quote, active: editor?.isActive("blockquote"), run: () => editor?.chain().focus().toggleBlockquote().run() },
    { label: "Annuler la modification", icon: Undo2, run: () => editor?.chain().focus().undo().run() },
    { label: "Rétablir", icon: Redo2, run: () => editor?.chain().focus().redo().run() },
  ];

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent aria-describedby={undefined} onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onPointerDownOutside={(event) => event.preventDefault()} className="flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-lg p-0 [&>button]:hidden">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div><p className="text-xs font-semibold text-primary">Gazzeta</p><DialogTitle className="mt-1 text-base tracking-normal">Nouvel article</DialogTitle></div>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" title={preview ? "Rédiger" : "Aperçu"} aria-label={preview ? "Rédiger" : "Aperçu"} onClick={() => setPreview(!preview)}>{preview ? <Pencil /> : <Eye />}</Button>
          <Button type="button" variant="ghost" size="icon" title="Fermer" aria-label="Fermer" disabled={busy} onClick={onClose}><X /></Button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        <div className="mb-5 grid grid-cols-4 gap-2" role="group" aria-label="Type de publication">
          {([{ value: "video", label: "Vidéo", icon: Video }, { value: "reel", label: "Réel", icon: Film }, { value: "photo", label: "Photo", icon: Image }, { value: "text", label: "Texte", icon: FileText }] as const).map((item) => <Button key={item.value} type="button" variant={kind === item.value ? "secondary" : "ghost"} disabled={busy} aria-pressed={kind === item.value} onClick={() => onKindChange(item.value)} className="h-14 min-w-0 flex-col gap-1 px-1 text-xs"><item.icon />{item.label}</Button>)}
        </div>
        {!userId ? <p className="mb-4 text-sm"><Link to="/auth" className="text-primary underline">Se connecter pour publier</Link></p> : !eligible ? <p className="mb-4 text-sm text-muted-foreground">Vérification du compte requise.</p> : null}
        <div className={preview ? "hidden" : "space-y-5"}>
          <div><label htmlFor="article-title" className="mb-2 block text-sm font-semibold">Titre</label><Input id="article-title" value={title} onChange={(event) => setTitle(event.target.value)} disabled={busy} className="text-base" /></div>
          <div><label htmlFor="article-standfirst" className="mb-2 block text-sm font-semibold">Chapeau <span className="font-normal text-muted-foreground">· facultatif</span></label><Textarea id="article-standfirst" value={standfirst} onChange={(event) => setStandfirst(event.target.value)} disabled={busy} rows={2} /></div>
          <div><label className="mb-2 block text-sm font-semibold">Corps de l’article</label>
            <div className="overflow-hidden rounded-md border border-input">
              <div role="toolbar" aria-label="Mise en forme" className="flex flex-wrap gap-1 border-b border-border bg-muted/40 p-1">
                {tools.map((tool) => <Button key={tool.label} type="button" size="icon" variant={tool.active ? "secondary" : "ghost"} aria-label={tool.label} title={tool.label} disabled={busy || !editor} onClick={tool.run}><tool.icon /></Button>)}
                <Button type="button" variant={showLink ? "secondary" : "ghost"} size="icon" title="Insérer un lien" aria-label="Insérer un lien" disabled={busy} onClick={() => setShowLink(!showLink)}><Link2 /></Button>
              </div>
              {showLink && <div className="flex flex-wrap gap-2 border-b border-border p-2"><Input type="url" aria-label="Adresse du lien" placeholder="https://" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} className="min-w-0 flex-1" /><Button type="button" size="sm" disabled={busy} onClick={() => {
                try { const url = new URL(linkUrl); if (!["https:", "http:"].includes(url.protocol)) throw new Error(); editor?.chain().focus().extendMarkRange("link").setLink({ href: url.href }).run(); setShowLink(false); setError(null); }
                catch { setError("Utilisez une adresse http ou https valide."); }
              }}>Insérer</Button></div>}
              <EditorContent editor={editor} />
            </div>
          </div>
          <div>
            <label htmlFor="article-image" className="mb-2 flex items-center gap-2 text-sm font-semibold"><ImagePlus className="h-4 w-4" />{kind === "photo" ? "Photo" : "Photo de couverture · facultative"}</label>
            <Input id="article-image" type="file" accept="image/*" disabled={busy} className="h-auto min-w-0 py-2 text-xs" onChange={(event) => {
              const selected = event.target.files?.[0]; if (!selected) return;
              try { validateMediaFile(selected, "image"); setFile(selected); setError(null); }
              catch (failure) { setError(failure instanceof Error ? failure.message : "Photo invalide."); event.target.value = ""; }
            }} />
            {imagePreview && <div className="mt-3"><img src={imagePreview} alt="Photo de l’article" className="max-h-64 w-full rounded-md object-contain" /><Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setFile(null)}><X />Retirer la photo</Button><label htmlFor="article-caption" className="mb-2 mt-2 block text-sm">Légende et crédit photo</label><Input id="article-caption" value={caption} onChange={(event) => setCaption(event.target.value)} disabled={busy} /></div>}
          </div>
        </div>
        {preview && <article className="min-w-0 space-y-5"><h2 className="break-words font-serif text-3xl font-bold">{title}</h2>{standfirst && <p className="break-words text-lg leading-7 text-muted-foreground">{standfirst}</p>}<p className="text-xs text-muted-foreground">{member?.first_name} {member?.last_name}</p>{imagePreview && <figure><img src={imagePreview} alt={caption || title} className="max-h-80 w-full object-contain" />{caption && <figcaption className="mt-2 break-words text-xs text-muted-foreground">{caption}</figcaption>}</figure>}<ArticleBody html={editor?.getHTML() ?? ""} /></article>}
        {error && <p role="alert" className="mt-4 break-words rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-3">
        <span className="text-xs text-muted-foreground">{editor?.getText().trim().split(/\s+/).filter(Boolean).length ?? 0} mots{busy && file ? ` · ${progress} %` : ""}</span>
        <Button type="button" disabled={busy || !userId || !eligible || !editor} onClick={() => void publish()}>{busy ? <Loader2 className="animate-spin" /> : <Send />}{busy ? "Publication…" : "Publier"}</Button>
      </footer>
    </DialogContent>
  </Dialog>;
}