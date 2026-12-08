/**
 * Extraction de miniatures depuis une vidéo (fichier local ou adresse distante).
 * Les images sont prises à 4 moments répartis dans la vidéo (20 %, 40 %, 60 %, 80 %).
 */
export interface ThumbnailFrame {
  time: number;
  blob: Blob;
  url: string;
}

export interface ThumbnailChoice {
  blob: Blob;
  previewUrl: string;
  source: "frame" | "upload";
}

const MAX_WIDTH = 720;

function waitFor(video: HTMLVideoElement, event: "loadedmetadata" | "seeked" | "loadeddata", ms = 15000) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("La vidéo met trop de temps à répondre."));
    }, ms);
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error("Impossible de lire cette vidéo pour en extraire des images."));
    };
    function cleanup() {
      window.clearTimeout(timer);
      video.removeEventListener(event, ok);
      video.removeEventListener("error", fail);
    }
    video.addEventListener(event, ok, { once: true });
    video.addEventListener("error", fail, { once: true });
  });
}

function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Image vide."))),
        "image/jpeg",
        0.85,
      );
    } catch (e) {
      reject(e instanceof Error ? e : new Error("Image inaccessible."));
    }
  });
}

export async function extractVideoFrames(source: string, count = 4): Promise<ThumbnailFrame[]> {
  const video = document.createElement("video");
  if (!source.startsWith("blob:") && !source.startsWith("data:")) video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = source;

  try {
    await waitFor(video, "loadedmetadata");
    if (video.readyState < 2) await waitFor(video, "loadeddata").catch(() => undefined);
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    if (!duration) throw new Error("Durée de la vidéo inconnue.");

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 360;
    const scale = Math.min(1, MAX_WIDTH / w);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Votre navigateur ne permet pas de créer une miniature.");

    const frames: ThumbnailFrame[] = [];
    for (let i = 1; i <= count; i++) {
      const time = Math.min(duration - 0.1, (duration * i) / (count + 1));
      video.currentTime = Math.max(0.1, time);
      await waitFor(video, "seeked");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await canvasToBlob(canvas);
      frames.push({ time, blob, url: URL.createObjectURL(blob) });
    }
    return frames;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

export function thumbnailFile(blob: Blob) {
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `miniature-${Date.now()}.${ext}`, { type: blob.type || "image/jpeg" });
}

export function formatFrameTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
