import { SocialSourceType } from "./types";

export interface MediaLikeItem {
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: "image" | "video";
  sourceType?: SocialSourceType;
  sourceUrl?: string;
  embedUrl?: string;
}

export type PlayableMedia =
  | {
      kind: "html5";
      src: string;
      poster?: string;
      isVertical?: boolean;
    }
  | {
      kind: "iframe";
      src: string;
      isVertical: boolean;
    };

export function isDirectVideoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith("data:video/")) return true;
  const cleanPath = trimmed.split("?")[0].split("#")[0];
  return (
    cleanPath.endsWith(".mp4") ||
    cleanPath.endsWith(".webm") ||
    cleanPath.endsWith(".ogg") ||
    cleanPath.endsWith(".ogv") ||
    cleanPath.endsWith(".mov") ||
    cleanPath.endsWith(".m4v")
  );
}

export function extractYouTubeVideoId(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }
    const vParam = parsed.searchParams.get("v");
    if (vParam) return vParam;
    const pathMatch = parsed.pathname.match(/\/(?:shorts|embed|v|live)\/([A-Za-z0-9_-]{6,})/);
    if (pathMatch?.[1]) return pathMatch[1];
  } catch {
    // ignore URL parse failure
  }
  const regexMatch = url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return regexMatch?.[1] || null;
}

export function extractGoogleDriveFileId(url?: string): string | null {
  if (!url) return null;
  const m1 = url.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (m1?.[1]) return m1[1];
  const m2 = url.match(/drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)/i);
  if (m2?.[1]) return m2[1];
  return null;
}

export function extractVimeoVideoId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return m?.[1] || null;
}

export function isVerticalVideo(item: MediaLikeItem): boolean {
  const combined = `${item.sourceUrl || ""} ${item.embedUrl || ""}`.toLowerCase();
  if (item.sourceType === "tiktok") return true;
  if (
    combined.includes("/reel/") ||
    combined.includes("/reels/") ||
    combined.includes("/shorts/") ||
    combined.includes("/share/r/")
  ) {
    return true;
  }
  return false;
}

export function isVideoGalleryItem(item: MediaLikeItem): boolean {
  if (item.mediaType === "video") return true;
  if (item.videoUrl && item.videoUrl.trim() !== "") return true;
  if (isDirectVideoUrl(item.imageUrl) || isDirectVideoUrl(item.sourceUrl)) return true;

  const sourceUrl = (item.sourceUrl || "").toLowerCase();
  const embedUrl = (item.embedUrl || "").toLowerCase();

  if (item.sourceType === "youtube" || item.sourceType === "tiktok") return true;

  if (
    embedUrl.includes("youtube.com/embed") ||
    embedUrl.includes("tiktok.com/embed") ||
    embedUrl.includes("facebook.com/plugins/video.php") ||
    embedUrl.includes("player.vimeo.com") ||
    embedUrl.includes("drive.google.com/file/")
  ) {
    return true;
  }

  if (
    sourceUrl.includes("youtube.com") ||
    sourceUrl.includes("youtu.be") ||
    sourceUrl.includes("tiktok.com") ||
    sourceUrl.includes("vimeo.com") ||
    sourceUrl.includes("drive.google.com/file/")
  ) {
    return true;
  }

  // Instagram Reel / IGTV
  if (
    item.sourceType === "instagram" ||
    sourceUrl.includes("instagram.com") ||
    embedUrl.includes("instagram.com")
  ) {
    if (
      sourceUrl.includes("/reel/") ||
      sourceUrl.includes("/reels/") ||
      sourceUrl.includes("/tv/") ||
      embedUrl.includes("/reel/") ||
      embedUrl.includes("/reels/") ||
      embedUrl.includes("/tv/")
    ) {
      return true;
    }
  }

  // Facebook Video / Reel / Watch / Share Video
  if (
    item.sourceType === "facebook" ||
    sourceUrl.includes("facebook.com") ||
    sourceUrl.includes("fb.watch")
  ) {
    if (
      sourceUrl.includes("/videos/") ||
      sourceUrl.includes("/reel/") ||
      sourceUrl.includes("/watch") ||
      sourceUrl.includes("fb.watch") ||
      sourceUrl.includes("/share/v/") ||
      sourceUrl.includes("/share/r/")
    ) {
      return true;
    }
  }

  return false;
}

export function getPlayableMedia(
  item: MediaLikeItem,
  options?: { autoplay?: boolean }
): PlayableMedia | null {
  const autoplay = options?.autoplay ?? true;
  const vertical = isVerticalVideo(item);

  // 1. Direct HTML5 video (uploaded file or direct .mp4 / .webm URL)
  const directSrc =
    (item.videoUrl && item.videoUrl.trim()) ||
    (isDirectVideoUrl(item.imageUrl) ? item.imageUrl?.trim() : "") ||
    (isDirectVideoUrl(item.sourceUrl) ? item.sourceUrl?.trim() : "");

  if (directSrc) {
    const poster =
      item.imageUrl && !isDirectVideoUrl(item.imageUrl) ? item.imageUrl : undefined;
    return {
      kind: "html5",
      src: directSrc,
      poster,
      isVertical: vertical,
    };
  }

  const sourceUrl = (item.sourceUrl || "").trim();
  const rawEmbedUrl = (item.embedUrl || "").trim();

  // 2. YouTube
  const ytId = extractYouTubeVideoId(rawEmbedUrl) || extractYouTubeVideoId(sourceUrl);
  if (ytId) {
    const params = new URLSearchParams({
      rel: "0",
      modestbranding: "1",
      playsinline: "1",
    });
    if (autoplay) params.set("autoplay", "1");
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${ytId}?${params.toString()}`,
      isVertical: vertical,
    };
  }

  // 3. Google Drive video
  const gdriveId =
    extractGoogleDriveFileId(rawEmbedUrl) || extractGoogleDriveFileId(sourceUrl);
  if (gdriveId) {
    return {
      kind: "iframe",
      src: `https://drive.google.com/file/d/${gdriveId}/preview`,
      isVertical: false,
    };
  }

  // 4. Vimeo
  const vimeoId = extractVimeoVideoId(rawEmbedUrl) || extractVimeoVideoId(sourceUrl);
  if (vimeoId) {
    return {
      kind: "iframe",
      src: `https://player.vimeo.com/video/${vimeoId}${autoplay ? "?autoplay=1" : ""}`,
      isVertical: false,
    };
  }

  // 5. Facebook Video / Reel
  const isFb =
    item.sourceType === "facebook" ||
    sourceUrl.toLowerCase().includes("facebook.com") ||
    sourceUrl.toLowerCase().includes("fb.watch") ||
    rawEmbedUrl.toLowerCase().includes("facebook.com/plugins/");

  if (isFb) {
    const fbIsVideo =
      isVideoGalleryItem(item) || rawEmbedUrl.includes("plugins/video.php");
    if (fbIsVideo) {
      const targetHref = sourceUrl || rawEmbedUrl;
      if (rawEmbedUrl.includes("plugins/video.php")) {
        const hasAuto = rawEmbedUrl.includes("autoplay=");
        const src =
          autoplay && !hasAuto ? `${rawEmbedUrl}&autoplay=true` : rawEmbedUrl;
        return {
          kind: "iframe",
          src,
          isVertical: vertical,
        };
      }
      if (targetHref) {
        return {
          kind: "iframe",
          src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
            targetHref
          )}&show_text=false&width=500${autoplay ? "&autoplay=true" : ""}`,
          isVertical: vertical,
        };
      }
    }
    if (rawEmbedUrl) {
      return {
        kind: "iframe",
        src: rawEmbedUrl,
        isVertical: vertical,
      };
    }
  }

  // 6. Instagram Reel / Video / Post embed
  const isIg =
    item.sourceType === "instagram" ||
    sourceUrl.toLowerCase().includes("instagram.com") ||
    rawEmbedUrl.toLowerCase().includes("instagram.com");

  if (isIg) {
    const igMatch = (sourceUrl || rawEmbedUrl).match(
      /instagram\.com\/(?:[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i
    );
    if (igMatch) {
      const type = igMatch[1].toLowerCase() === "reels" ? "reel" : igMatch[1].toLowerCase();
      const code = igMatch[2];
      return {
        kind: "iframe",
        src: `https://www.instagram.com/${type}/${code}/embed/`,
        isVertical: type === "reel" || type === "tv" || vertical,
      };
    }
    if (rawEmbedUrl) {
      return {
        kind: "iframe",
        src: rawEmbedUrl,
        isVertical: vertical,
      };
    }
  }

  // 7. TikTok
  if (rawEmbedUrl.includes("tiktok.com/embed") || item.sourceType === "tiktok") {
    const tkMatch = sourceUrl.match(/\/video\/(\d+)/);
    const src = rawEmbedUrl || (tkMatch?.[1] ? `https://www.tiktok.com/embed/v2/${tkMatch[1]}` : "");
    if (src) {
      return {
        kind: "iframe",
        src,
        isVertical: true,
      };
    }
  }

  // 8. Any other embedUrl
  if (rawEmbedUrl) {
    return {
      kind: "iframe",
      src: rawEmbedUrl,
      isVertical: vertical,
    };
  }

  return null;
}
