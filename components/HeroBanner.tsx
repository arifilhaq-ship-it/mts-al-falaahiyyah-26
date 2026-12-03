"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Award,
  Calendar,
  ImageIcon,
  ChevronRight,
} from "./Icons";
import { GalleryItem, NewsItem } from "@/lib/types";
import GalleryMediaPlayer from "./GalleryMediaPlayer";
import { isVideoGalleryItem, isDirectVideoUrl, getPlayableMedia } from "@/lib/media-utils";

interface HeroBannerProps {
  heroImage?: string;
  specialProgramLabel?: string;
  specialProgramTitle?: string;
  heroPhotoCaption?: string;
  schoolName?: string;
  gallery?: GalleryItem[];
  news?: NewsItem[];
}

interface CarouselSlide {
  id: string;
  title: string;
  description: string;
  category: string;
  imageUrl: string;
  videoUrl?: string;
  mediaType?: "image" | "video";
  sourceType?: GalleryItem["sourceType"];
  sourceUrl?: string;
  embedUrl?: string;
  date?: string;
}

export default function HeroBanner({
  heroImage,
  specialProgramLabel,
  specialProgramTitle,
  heroPhotoCaption,
  schoolName,
  gallery = [],
  news = [],
}: HeroBannerProps) {
  const bannerPhoto =
    heroImage ||
    "https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&q=80&w=1000";

  const programLabel = specialProgramLabel || "Program Khusus";
  const programTitle = specialProgramTitle || "Tahfidz & Kitab Kuning";
  const photoCaption =
    heroPhotoCaption || "Kampus Cikoneng Kulon, Kec. Ganeas, Kab. Sumedang";
  const activeSchoolName = schoolName || "MTs Al Falaahiyyah";

  // Susun daftar slide dari Galeri Kegiatan Peserta Didik (+ foto utama beranda & berita jika galeri sedikit)
  const slides: CarouselSlide[] = React.useMemo(() => {
    const list: CarouselSlide[] = [];

    // 1. Masukkan semua item dari Galeri Kegiatan (baik foto maupun video)
    for (const item of gallery) {
      const hasMedia =
        (item.imageUrl && item.imageUrl.trim() !== "") ||
        (item.videoUrl && item.videoUrl.trim() !== "") ||
        (item.embedUrl && item.embedUrl.trim() !== "");

      if (hasMedia) {
        list.push({
          id: `gal-${item.id}`,
          title: item.title || `Kegiatan Peserta Didik ${activeSchoolName}`,
          description:
            item.description ||
            `Dokumentasi kegiatan peserta didik di ${activeSchoolName} Cikoneng Kulon, Ganeas, Sumedang.`,
          category: item.category || "Kegiatan Peserta Didik",
          imageUrl: item.imageUrl || "",
          videoUrl: item.videoUrl || "",
          mediaType: item.mediaType,
          sourceType: item.sourceType,
          sourceUrl: item.sourceUrl,
          embedUrl: item.embedUrl,
          date: item.date,
        });
      }
    }

    // 2. Jika foto heroImage belum ada di dalam list, tambahkan sebagai salah satu slide dokumentasi utama
    if (
      bannerPhoto &&
      !list.some((s) => s.imageUrl === bannerPhoto)
    ) {
      list.push({
        id: "hero-main",
        title: `Lingkungan & Aktivitas ${activeSchoolName}`,
        description: photoCaption,
        category: "Profil & Kampus",
        imageUrl: bannerPhoto,
      });
    }

    // 3. Jika total slide masih kurang dari 2, tambahkan dari berita yang memiliki gambar
    if (list.length < 2 && news.length > 0) {
      for (const n of news) {
        if (
          n.coverImage &&
          n.coverImage.trim() !== "" &&
          !list.some((s) => s.imageUrl === n.coverImage)
        ) {
          list.push({
            id: `news-${n.id}`,
            title: n.title,
            description: n.excerpt || n.title,
            category: n.category || "Berita & Kegiatan",
            imageUrl: n.coverImage,
            date: n.date,
          });
        }
      }
    }

    return list;
  }, [gallery, news, bannerPhoto, activeSchoolName, photoCaption]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [isPaused, setIsPaused] = useState(false);
  const [isFullViewOpen, setIsFullViewOpen] = useState(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [fitMode, setFitMode] = useState<"contain" | "cover">("contain");

  const totalSlides = slides.length;
  const safeIndex = totalSlides > 0 ? currentIndex % totalSlides : 0;
  const activeSlide = slides[safeIndex] || {
    id: "fallback",
    title: `Kegiatan Peserta Didik ${activeSchoolName}`,
    description: photoCaption,
    category: "Kegiatan Madrasah",
    imageUrl: bannerPhoto,
  };

  const activeSlideIsVideo = isVideoGalleryItem(activeSlide);
  const activeSlidePlayable = Boolean(getPlayableMedia(activeSlide));

  const nextSlide = useCallback(() => {
    if (totalSlides <= 1) return;
    setIsPlayingVideo(false);
    setDirection("next");
    setCurrentIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const prevSlide = useCallback(() => {
    if (totalSlides <= 1) return;
    setIsPlayingVideo(false);
    setDirection("prev");
    setCurrentIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const goToSlide = useCallback(
    (idx: number) => {
      if (idx === safeIndex) return;
      setIsPlayingVideo(false);
      setDirection(idx > safeIndex ? "next" : "prev");
      setCurrentIndex(idx);
    },
    [safeIndex]
  );

  // Otomatis berganti slide setiap 5 detik (jeda saat kursor di atas, Full View, atau sedang memutar video)
  useEffect(() => {
    if (totalSlides <= 1 || isPaused || isFullViewOpen || isPlayingVideo) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 5000);
    return () => clearInterval(timer);
  }, [totalSlides, isPaused, isFullViewOpen, isPlayingVideo, nextSlide]);

  // Navigasi keyboard saat mode Full View (Layar Penuh) aktif
  useEffect(() => {
    if (!isFullViewOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullViewOpen(false);
      if (e.key === "ArrowRight") nextSlide();
      if (e.key === "ArrowLeft") prevSlide();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullViewOpen, nextSlide, prevSlide]);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-6 sm:py-10 lg:py-14">
      {/* Animasi Keyframes Elegan untuk Carousel, Caption, & Progress Bar */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes floatSlow {
              0%, 100% { transform: translateY(0px); }
              50% { transform: translateY(-6px); }
            }
            @keyframes shimmerGlow {
              0% { background-position: -200% 0; }
              100% { background-position: 200% 0; }
            }
            @keyframes kenBurnsElegance {
              0% { transform: scale(1.04); }
              100% { transform: scale(1); }
            }
            @keyframes captionSlideUp {
              0% { opacity: 0; transform: translateY(12px); }
              100% { opacity: 1; transform: translateY(0); }
            }
            @keyframes progressFill {
              0% { width: 0%; }
              100% { width: 100%; }
            }
            .animate-float-elegant {
              animation: floatSlow 4.5s ease-in-out infinite;
            }
            .shimmer-border {
              background: linear-gradient(90deg, rgba(245,158,11,0.25) 0%, rgba(251,191,36,0.85) 50%, rgba(245,158,11,0.25) 100%);
              background-size: 200% 100%;
              animation: shimmerGlow 5s linear infinite;
            }
            .animate-kenburns {
              animation: kenBurnsElegance 5.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
            }
            .animate-caption-reveal {
              animation: captionSlideUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
            }
            .animate-slide-progress {
              animation: progressFill 5s linear forwards;
            }
          `,
        }}
      />

      {/* Background Islamic Pattern Accent */}
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
          <defs>
            <pattern id="islamic-grid" width="60" height="60" patternUnits="userSpaceOnUse">
              <path d="M30 0 L60 30 L30 60 L0 30 Z" fill="none" stroke="currentColor" strokeWidth="1" />
              <circle cx="30" cy="30" r="10" fill="none" stroke="currentColor" strokeWidth="1" />
              <circle cx="30" cy="30" r="4" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#islamic-grid)" />
        </svg>
      </div>

      {/* Decorative Glow */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        {/* ===================================================================== */}
        {/* BAGIAN ATAS: GALERI CAROUSEL KEGIATAN PESERTA DIDIK & KETERANGAN ELEGAN */}
        {/* ===================================================================== */}
        <div
          className="relative rounded-3xl overflow-hidden shadow-2xl border-2 border-emerald-700/70 bg-emerald-950/95 backdrop-blur-md group"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Bingkai Utama Gambar & Video Carousel Full View dengan Transisi Crossfade & Ken Burns Elegan */}
          <div className="relative w-full h-[340px] sm:h-[460px] md:h-[560px] lg:h-[640px] overflow-hidden bg-emerald-950 select-none">
            {isPlayingVideo && activeSlidePlayable ? (
              /* Mode Pemutaran Video Langsung di Dalam Carousel */
              <div className="relative w-full h-full z-20 bg-black flex items-center justify-center">
                <GalleryMediaPlayer item={activeSlide} autoplay compact />
                <button
                  type="button"
                  onClick={() => setIsPlayingVideo(false)}
                  className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 z-30 inline-flex items-center gap-1.5 bg-emerald-950/90 hover:bg-amber-500 text-white hover:text-emerald-950 border border-emerald-600/70 text-xs font-extrabold px-4 py-2 rounded-full shadow-xl transition-all"
                >
                  <span>⏹ Tutup Video</span>
                </button>
              </div>
            ) : (
              <>
                {/* Render Semua Slide Secara Berlapis untuk Transisi Crossfade + Scale yang Halus */}
                {slides.map((slide, idx) => {
                  const isActive = idx === safeIndex;
                  const slideIsVideo = isVideoGalleryItem(slide);
                  const slideDirectVid =
                    slide.videoUrl || (isDirectVideoUrl(slide.imageUrl) ? slide.imageUrl : "");
                  const slideThumb =
                    slide.imageUrl && !isDirectVideoUrl(slide.imageUrl) ? slide.imageUrl : "";

                  return (
                    <div
                      key={slide.id}
                      aria-hidden={!isActive}
                      className={`absolute inset-0 flex items-center justify-center transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive
                          ? "opacity-100 z-10 scale-100 translate-x-0"
                          : direction === "next"
                          ? "opacity-0 z-0 scale-105 -translate-x-4 pointer-events-none"
                          : "opacity-0 z-0 scale-105 translate-x-4 pointer-events-none"
                      }`}
                    >
                      {/* Ambient Blur Background agar Tidak Ada Ruang Kosong & Terlihat Mewah */}
                      {slideThumb && (
                        <img
                          src={slideThumb}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-45 pointer-events-none"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-transparent to-emerald-950/40 pointer-events-none" />

                      {/* Media Utama */}
                      {slideThumb ? (
                        <img
                          src={slideThumb}
                          alt={slide.title}
                          onClick={() => {
                            if (slideIsVideo && getPlayableMedia(slide)) {
                              setIsPlayingVideo(true);
                            } else {
                              setIsFullViewOpen(true);
                            }
                          }}
                          title={
                            slideIsVideo
                              ? "Klik untuk memutar video kegiatan"
                              : "Klik untuk melihat gambar ukuran penuh (Full View)"
                          }
                          className={`relative z-10 ${
                            slideIsVideo ? "cursor-pointer" : "cursor-zoom-in"
                          } transition-all duration-700 ${
                            isActive ? "animate-kenburns" : ""
                          } ${
                            fitMode === "contain"
                              ? "w-full h-full object-contain"
                              : "w-full h-full object-cover"
                          }`}
                        />
                      ) : slideDirectVid ? (
                        <video
                          src={slideDirectVid}
                          muted
                          playsInline
                          preload="metadata"
                          onClick={() => setIsPlayingVideo(true)}
                          className="relative z-10 w-full h-full object-contain bg-black cursor-pointer"
                        />
                      ) : (
                        <div
                          onClick={() => setIsPlayingVideo(true)}
                          className="relative z-10 w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-950 cursor-pointer gap-3"
                        >
                          <span className="text-sm font-bold text-amber-300">
                            Dokumentasi Video {activeSchoolName}
                          </span>
                        </div>
                      )}

                      {/* Tombol Putar Video di Tengah Slide jika Slide adalah Video */}
                      {isActive && slideIsVideo && getPlayableMedia(slide) && (
                        <button
                          type="button"
                          onClick={() => setIsPlayingVideo(true)}
                          aria-label="Putar Video"
                          className="absolute z-20 flex flex-col items-center gap-2.5 group/play focus:outline-none"
                        >
                          <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-500/95 group-hover/play:bg-amber-400 text-emerald-950 flex items-center justify-center shadow-2xl ring-4 ring-white/40 group-hover/play:scale-110 transition-transform duration-300">
                            <svg className="w-8 h-8 sm:w-10 sm:h-10 ml-1" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="6 4 20 12 6 20 6 4" />
                            </svg>
                          </span>
                          <span className="bg-emerald-950/85 backdrop-blur-md text-amber-300 border border-amber-400/50 text-xs sm:text-sm font-extrabold px-4 py-1.5 rounded-full shadow-xl">
                            ▶ Putar Video
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Badge Atas Kiri: Label Galeri & Kategori */}
                <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 bg-emerald-950/85 backdrop-blur-md border border-emerald-600/60 text-amber-300 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-full shadow-lg">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                    <span>Galeri Kegiatan Peserta Didik</span>
                  </span>
                  {activeSlideIsVideo && (
                    <span className="bg-red-600 text-white text-[11px] sm:text-xs font-black uppercase px-3 py-1 rounded-full shadow-md">
                      ▶ Video
                    </span>
                  )}
                  {activeSlide.category && (
                    <span className="bg-amber-500 text-emerald-950 text-[11px] sm:text-xs font-black uppercase px-3 py-1 rounded-full shadow-md">
                      {activeSlide.category}
                    </span>
                  )}
                </div>

                {/* Badge Atas Kanan: Tombol Putar Video / Full View, Mode Tampilan, Nomor Slide & Semua Galeri */}
                <div className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 z-20 flex flex-wrap items-center justify-end gap-2">
                  {activeSlidePlayable && (
                    <button
                      type="button"
                      onClick={() => setIsPlayingVideo(true)}
                      className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-[11px] sm:text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-lg transition-all"
                      title="Putar video langsung di beranda"
                    >
                      <span>▶ Putar Video</span>
                    </button>
                  )}

                  {/* Tombol Ubah Mode Utuh vs Layar Penuh Bingkai */}
                  {!activeSlideIsVideo && (
                    <button
                      type="button"
                      onClick={() =>
                        setFitMode((prev) => (prev === "contain" ? "cover" : "contain"))
                      }
                      className="inline-flex items-center gap-1.5 bg-emerald-950/85 hover:bg-emerald-800 backdrop-blur-md border border-emerald-600/70 text-emerald-100 text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-full shadow-lg transition-all"
                      title={
                        fitMode === "contain"
                          ? "Ubah ke tampilan memenuhi seluruh bingkai"
                          : "Ubah ke tampilan proporsi foto utuh"
                      }
                    >
                      <svg className="w-3.5 h-3.5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
                      </svg>
                      <span className="hidden md:inline">
                        {fitMode === "contain" ? "Penuhi Bingkai" : "Foto Utuh"}
                      </span>
                    </button>
                  )}

                  {/* Tombol Perbesar Full View (Layar Penuh 100%) */}
                  <button
                    type="button"
                    onClick={() => setIsFullViewOpen(true)}
                    className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-emerald-950 text-[11px] sm:text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-lg transition-all"
                    title="Buka media dalam tampilan layar penuh (Full View)"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 3 21 3 21 9" />
                      <polyline points="9 21 3 21 3 15" />
                      <line x1="21" y1="3" x2="14" y2="10" />
                      <line x1="3" y1="21" x2="10" y2="14" />
                    </svg>
                    <span>Full View</span>
                  </button>

                  {totalSlides > 1 && (
                    <span className="bg-emerald-950/85 backdrop-blur-md border border-emerald-700/70 text-emerald-100 text-xs font-bold px-3 py-1.5 rounded-full shadow">
                      {safeIndex + 1} / {totalSlides}
                    </span>
                  )}

                  <Link
                    href="/galeri"
                    className="hidden sm:inline-flex items-center gap-1 bg-emerald-900/85 hover:bg-amber-500 hover:text-emerald-950 text-emerald-100 text-xs font-bold px-3.5 py-1.5 rounded-full border border-emerald-600/60 transition-all shadow"
                  >
                    <span>Semua Galeri</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {/* Tombol Navigasi Kiri & Kanan */}
                {totalSlides > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prevSlide}
                      aria-label="Slide Sebelumnya"
                      className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-emerald-950/75 hover:bg-amber-500 text-white hover:text-emerald-950 border border-emerald-600/60 backdrop-blur-md flex items-center justify-center shadow-xl transition-all duration-200 hover:scale-105 focus:outline-none"
                    >
                      <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={nextSlide}
                      aria-label="Slide Selanjutnya"
                      className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-emerald-950/75 hover:bg-amber-500 text-white hover:text-emerald-950 border border-emerald-600/60 backdrop-blur-md flex items-center justify-center shadow-xl transition-all duration-200 hover:scale-105 focus:outline-none"
                    >
                      <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </>
                )}

                {/* Baris Progress Bar Transisi Otomatis Elegan di Dasar Bingkai Foto */}
                {totalSlides > 1 && !isPaused && !isFullViewOpen && !isPlayingVideo && (
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-emerald-900/60 z-20 overflow-hidden">
                    <div
                      key={`progress-${safeIndex}`}
                      className="h-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 animate-slide-progress"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Panel Keterangan Kegiatan yang Elegan di Bawah Gambar Carousel */}
          <div className="relative z-20 bg-gradient-to-r from-emerald-950 via-emerald-900/95 to-emerald-950 border-t border-amber-500/30 px-5 sm:px-8 py-5 sm:py-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div
                key={`caption-${activeSlide.id}`}
                className="space-y-1.5 max-w-4xl animate-caption-reveal"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-amber-300 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>{activeSchoolName}</span>
                  </span>
                  {activeSlide.date && (
                    <>
                      <span className="text-emerald-500">•</span>
                      <span className="inline-flex items-center gap-1 text-emerald-200">
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                        <span>{formatDate(activeSlide.date)}</span>
                      </span>
                    </>
                  )}
                </div>

                <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold text-white tracking-tight leading-snug">
                  {activeSlide.title}
                </h2>

                {activeSlide.description && (
                  <p className="text-xs sm:text-sm md:text-base text-emerald-100/90 leading-relaxed line-clamp-2 sm:line-clamp-3">
                    {activeSlide.description}
                  </p>
                )}
              </div>

              {/* Indikator Titik Slide & Tombol Galeri */}
              <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-emerald-800/60">
                {totalSlides > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {slides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => goToSlide(idx)}
                        aria-label={`Pilih slide ${idx + 1}`}
                        className={`h-2.5 rounded-full transition-all duration-500 ${
                          idx === safeIndex
                            ? "w-9 bg-amber-400 shadow-sm shadow-amber-400/50"
                            : "w-2.5 bg-emerald-700 hover:bg-emerald-500"
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-4">
                  {activeSlidePlayable && (
                    <button
                      type="button"
                      onClick={() => setIsPlayingVideo((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-300 hover:text-amber-200 transition-colors"
                    >
                      <span>{isPlayingVideo ? "⏹ Tutup Video" : "▶ Putar Video"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsFullViewOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-200 hover:text-amber-300 transition-colors"
                  >
                    <span>{activeSlideIsVideo ? "Full View Video" : "Perbesar Gambar"}</span>
                  </button>
                  <Link
                    href="/galeri"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 transition-colors"
                  >
                    <span>Lihat Dokumentasi Lainnya</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* MODAL LIGHTBOX FULL VIEW (TAMPILAN GAMBAR LAYAR PENUH 100%)           */}
        {/* ===================================================================== */}
        {isFullViewOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col justify-between p-3 sm:p-6 animate-caption-reveal"
            onClick={() => setIsFullViewOpen(false)}
          >
            {/* Baris Atas Modal Full View */}
            <div
              className="flex items-center justify-between gap-4 max-w-7xl w-full mx-auto z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5">
                <span className="bg-amber-500 text-emerald-950 text-xs font-black uppercase px-3 py-1 rounded-full">
                  {activeSlide.category || "Galeri Kegiatan"}
                </span>
                {totalSlides > 1 && (
                  <span className="text-emerald-200 text-xs sm:text-sm font-bold">
                    Foto {safeIndex + 1} dari {totalSlides}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsFullViewOpen(false)}
                className="inline-flex items-center gap-1.5 bg-emerald-900/90 hover:bg-amber-500 text-white hover:text-emerald-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-full border border-emerald-600/60 transition-all shadow-lg"
              >
                <span>Tutup Full View</span>
                <span className="text-base leading-none">&times;</span>
              </button>
            </div>

            {/* Area Media Utama Full Screen (Mendukung Foto & Pemutaran Video) */}
            <div
              className="relative flex-1 flex items-center justify-center my-2 sm:my-4 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {activeSlideIsVideo && activeSlidePlayable ? (
                <div className="w-full max-w-5xl max-h-[75vh] rounded-xl overflow-hidden shadow-2xl bg-black">
                  <GalleryMediaPlayer item={activeSlide} autoplay />
                </div>
              ) : (
                <img
                  key={`full-${activeSlide.id}`}
                  src={activeSlide.imageUrl}
                  alt={activeSlide.title}
                  className="max-w-[96vw] max-h-[75vh] w-auto h-auto object-contain rounded-xl shadow-2xl transition-all duration-500"
                />
              )}

              {totalSlides > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevSlide}
                    aria-label="Foto Sebelumnya"
                    className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-emerald-950/80 hover:bg-amber-500 text-white hover:text-emerald-950 border border-emerald-600/60 flex items-center justify-center shadow-2xl transition-all"
                  >
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={nextSlide}
                    aria-label="Foto Selanjutnya"
                    className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-emerald-950/80 hover:bg-amber-500 text-white hover:text-emerald-950 border border-emerald-600/60 flex items-center justify-center shadow-2xl transition-all"
                  >
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </>
              )}
            </div>

            {/* Keterangan Lengkap di Bawah Modal Full View */}
            <div
              className="max-w-4xl w-full mx-auto bg-emerald-950/90 border border-emerald-700/60 rounded-2xl px-5 py-4 text-center space-y-1.5 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base sm:text-xl font-extrabold text-white">
                {activeSlide.title}
              </h3>
              {activeSlide.description && (
                <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                  {activeSlide.description}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* BAGIAN BAWAH (DI BAWAH GAMBAR CAROUSEL):                              */}
        {/* TEXT MADRASAH UNGGUL BERKARAKTER ISLAMI & MENDIDIK GENERASI QUR'ANI   */}
        {/* ===================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-2">
          {/* Kolom Utama: Badge, Judul Besar, Deskripsi, dan Tombol PPDB */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-5">
            {/* Badge Kementerian & Lokasi */}
            <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2 bg-emerald-800/80 border border-emerald-600/50 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-emerald-100 shadow-inner">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Madrasah Unggul Berkarakter Islami</span>
              <span className="text-emerald-400">•</span>
              <span className="text-amber-300">Ganeas, Sumedang</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Mendidik Generasi <br className="hidden sm:inline" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-amber-200">
                Qur&apos;ani &amp; Berprestasi
              </span>
            </h1>

            <p className="text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              Selamat datang di website resmi{" "}
              <strong className="text-white">{activeSchoolName} Cikoneng Kulon</strong>, Kecamatan Ganeas, Kabupaten Sumedang. Memadukan kurikulum nasional, nilai pesantren salaf, dan penguasaan sains teknologi.
            </p>

            {/* Tombol Tindakan */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5 pt-2">
              <Link
                href="/ppdb"
                className="inline-flex items-center justify-center gap-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-extrabold px-6 py-3.5 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 text-base"
              >
                <span>Daftar Peserta Didik Baru (PPDB)</span>
                <ArrowRight className="w-5 h-5" />
              </Link>

              <Link
                href="/profil"
                className="inline-flex items-center justify-center gap-2 bg-emerald-900/80 hover:bg-emerald-800 text-white border border-emerald-700/80 font-bold px-6 py-3.5 rounded-xl transition-all duration-200 text-base hover:border-emerald-500"
              >
                <BookOpen className="w-5 h-5 text-amber-400" />
                <span>Profil Madrasah</span>
              </Link>
            </div>
          </div>

          {/* Kolom Pendamping: Kartu Program Khusus Elegan & Poin Keunggulan */}
          <div className="lg:col-span-5 space-y-5">
            {/* Kartu Program Khusus dengan Animasi Elegan */}
            <div className="animate-float-elegant p-[2px] rounded-2xl shimmer-border shadow-xl">
              <div className="bg-gradient-to-r from-emerald-950/95 via-emerald-900/95 to-emerald-950/95 backdrop-blur-md rounded-2xl px-5 py-4 flex items-center justify-between gap-4 border border-emerald-700/40">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-emerald-950 shrink-0 shadow-md">
                    <span className="absolute -inset-0.5 rounded-xl bg-amber-400/40 animate-ping opacity-30" />
                    <GraduationCap className="w-6 h-6 relative z-10" />
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{programLabel}</span>
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-white tracking-tight mt-0.5">
                      {programTitle}
                    </div>
                  </div>
                </div>

                <Link
                  href="/akademik"
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200 bg-emerald-800/70 hover:bg-emerald-800 px-3.5 py-2 rounded-xl border border-emerald-600/50 transition-all shrink-0"
                >
                  <span>Detail</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Poin Keunggulan Cepat */}
            <div className="bg-emerald-900/50 border border-emerald-800/80 rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3.5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-800/80 border border-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm text-white font-bold">Bimbingan Akhlak</div>
                  <div className="text-[11px] text-emerald-300">Pembiasaan adab &amp; karakter Islami</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-800/80 border border-emerald-700 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm text-white font-bold">Tahfidzul Qur&apos;an</div>
                  <div className="text-[11px] text-emerald-300">Target hafalan terarah &amp; bersanad</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-800/80 border border-emerald-700 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm text-white font-bold">Prestasi &amp; Ekstrakurikuler</div>
                  <div className="text-[11px] text-emerald-300">Pengembangan bakat akademik &amp; seni</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

