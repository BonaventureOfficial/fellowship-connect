import { useEffect, useRef, useState } from "react";
import { Check, ImagePlus, RotateCcw } from "lucide-react";
import { validateMediaFile } from "@/lib/media-upload";
import {
  extractVideoFrames,
  formatFrameTime,
  type ThumbnailChoice,
  type ThumbnailFrame,
} from "@/lib/video-thumbnail";

/**
 * Choix de la miniature : 4 images proposées dans la vidéo, ou une image du stockage.
 * `autoSelectFirst` présélectionne la première image (utile avant publication).
 */
export function ThumbnailPicker({
  videoSrc,
  selected,
  onSelect,
  disabled = false,
  autoSelectFirst = false,
  portrait = false,
}: {
  videoSrc: string;
  selected: ThumbnailChoice | null;
  onSelect: (choice: ThumbnailChoice | null) => void;
  disabled?: boolean;
  autoSelectFirst?: boolean;
  portrait?: boolean;
}) {
  const [frames, setFrames] = useState<ThumbnailFrame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [upload, setUpload] = useState<ThumbnailChoice | null>(null);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    let made: ThumbnailFrame[] = [];
    setLoading(true);
    setError(null);
    setFrames([]);
    extractVideoFrames(videoSrc, 4)
      .then((list) => {
        made = list;
        if (cancelled) {
          list.forEach((f) => URL.revokeObjectURL(f.url));
          return;
        }
        setFrames(list);
        if (autoSelectFirst && list[0]) {
          onSelectRef.current({ blob: list[0].blob, previewUrl: list[0].url, source: "frame" });
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? `${e.message} Vous pouvez choisir une image depuis votre stockage.`
              : "Images indisponibles. Choisissez une image depuis votre stockage.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      made.forEach((f) => URL.revokeObjectURL(f.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoSrc, attempt]);

  useEffect(() => {
    return () => {
      if (upload) URL.revokeObjectURL(upload.previewUrl);
    };
  }, [upload]);

  const pickFile = (file: File) => {
    try {
      validateMediaFile(file, "image");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Image invalide.");
      return;
    }
    setError(null);
    const choice: ThumbnailChoice = { blob: file, previewUrl: URL.createObjectURL(file), source: "upload" };
    setUpload(choice);
    onSelect(choice);
  };

  const aspect = portrait ? "aspect-[9/16]" : "aspect-video";
  const isSelected = (url: string) => selected?.previewUrl === url;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-foreground">Miniature</p>
        {error && !loading && frames.length === 0 && (
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            disabled={disabled}
            className="flex items-center gap-1 text-[0.7rem] font-semibold text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            Réessayer
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={`${aspect} animate-pulse rounded-lg bg-muted`} />
            ))
          : frames.map((f, i) => (
              <button
                key={f.url}
                type="button"
                disabled={disabled}
                onClick={() => onSelect({ blob: f.blob, previewUrl: f.url, source: "frame" })}
                aria-label={`Utiliser l’image ${i + 1} (${formatFrameTime(f.time)})`}
                aria-pressed={isSelected(f.url)}
                className={`relative ${aspect} overflow-hidden rounded-lg border-2 bg-black transition ${
                  isSelected(f.url) ? "border-foreground" : "border-transparent opacity-80 hover:opacity-100"
                }`}
              >
                <img src={f.url} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[0.55rem] font-semibold text-white">
                  {formatFrameTime(f.time)}
                </span>
                {isSelected(f.url) && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-foreground text-background">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </button>
            ))}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pickFile(f);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        aria-pressed={!!upload && isSelected(upload.previewUrl)}
        className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
          upload && isSelected(upload.previewUrl)
            ? "border-foreground text-foreground"
            : "border-border text-muted-foreground hover:text-foreground"
        }`}
      >
        {upload ? (
          <img src={upload.previewUrl} alt="" className="h-8 w-8 rounded object-cover" />
        ) : (
          <ImagePlus className="h-4 w-4" />
        )}
        <span className="flex-1">{upload ? "Image du stockage sélectionnée — changer" : "Choisir depuis le stockage"}</span>
        {upload && isSelected(upload.previewUrl) && <Check className="h-4 w-4" />}
      </button>

      {error && <p role="alert" className="text-[0.7rem] text-destructive">{error}</p>}
    </div>
  );
}
