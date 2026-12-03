"use client";

import React from "react";
import { getPlayableMedia, MediaLikeItem } from "@/lib/media-utils";

interface GalleryMediaPlayerProps {
  item: MediaLikeItem & { title?: string };
  autoplay?: boolean;
  className?: string;
  compact?: boolean;
}

export default function GalleryMediaPlayer({
  item,
  autoplay = true,
  className = "",
  compact = false,
}: GalleryMediaPlayerProps) {
  const playable = getPlayableMedia(item, { autoplay });

  if (!playable) {
    return (
      <div className="w-full aspect-video bg-slate-950 text-slate-300 flex items-center justify-center text-sm p-6 text-center">
        Video tidak dapat dimuat langsung. Silakan buka melalui tautan sumber.
      </div>
    );
  }

  if (playable.kind === "html5") {
    return (
      <div className={`w-full bg-black flex items-center justify-center ${className}`}>
        <video
          key={playable.src}
          src={playable.src}
          poster={playable.poster}
          controls
          autoPlay={autoplay}
          playsInline
          preload="metadata"
          className={
            compact
              ? "w-full h-full max-h-full object-contain bg-black"
              : "w-full h-auto max-h-[75vh] object-contain bg-black"
          }
        >
          Browser Anda tidak mendukung pemutaran video HTML5.
        </video>
      </div>
    );
  }

  // Embed iframe player
  if (compact) {
    return (
      <div className={`w-full h-full bg-black flex items-center justify-center ${className}`}>
        <iframe
          key={playable.src}
          src={playable.src}
          title={item.title || "Video Galeri"}
          className={
            playable.isVertical
              ? "w-full max-w-[420px] h-full border-0 bg-black"
              : "w-full h-full border-0 bg-black"
          }
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  if (playable.isVertical) {
    return (
      <div className={`w-full bg-slate-950 flex items-center justify-center py-2 ${className}`}>
        <div className="w-full max-w-[420px] h-[540px] sm:h-[620px] rounded-xl overflow-hidden bg-black shadow-2xl">
          <iframe
            key={playable.src}
            src={playable.src}
            title={item.title || "Video Galeri"}
            className="w-full h-full border-0 bg-white"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full aspect-video bg-black ${className}`}>
      <iframe
        key={playable.src}
        src={playable.src}
        title={item.title || "Video Galeri"}
        className="w-full h-full border-0 bg-black"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  );
}
