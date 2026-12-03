"use client";

import React, { useState, useEffect } from "react";
import { GalleryItem } from "@/lib/types";
import { Plus, Trash2, X, CheckCircle, Calendar } from "@/components/Icons";
import GalleryMediaPlayer from "@/components/GalleryMediaPlayer";
import { isVideoGalleryItem, isDirectVideoUrl, getPlayableMedia } from "@/lib/media-utils";

export default function AdminGaleriPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<GalleryItem | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "Kegiatan Belajar" as GalleryItem["category"],
    imageUrl: "",
    videoUrl: "",
    mediaType: "image" as "image" | "video",
    date: new Date().toISOString().split("T")[0],
    sourceType: "upload" as NonNullable<GalleryItem["sourceType"]>,
    sourceUrl: "",
    embedUrl: "",
  });

  // Social link state
  const [socialUrlInput, setSocialUrlInput] = useState("");
  const [fetchingSocial, setFetchingSocial] = useState(false);
  const [socialNotice, setSocialNotice] = useState("");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Cloud storage token status (untuk Vercel)
  const [storageStatus, setStorageStatus] = useState<{
    checked: boolean;
    active: boolean;
    mode: string;
  }>({ checked: false, active: true, mode: "local" });
  const [ghTokenInput, setGhTokenInput] = useState("");
  const [activatingToken, setActivatingToken] = useState(false);

  const checkStorageStatus = async () => {
    try {
      const res = await fetch("/api/storage-token", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setStorageStatus({
          checked: true,
          active: data.active,
          mode: data.mode,
        });
      }
    } catch {
      // Abaikan jika gagal mengecek status
    }
  };

  const handleActivateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivatingToken(true);
    setErrorMsg("");
    setMessage("");
    try {
      const res = await fetch("/api/storage-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: ghTokenInput }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setMessage(data.message);
      setGhTokenInput("");
      setStorageStatus({ checked: true, active: true, mode: "github-cloud" });
      fetchGallery();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengaktifkan penyimpanan permanen.");
    } finally {
      setActivatingToken(false);
    }
  };

  const fetchGallery = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setItems(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGallery();
    checkStorageStatus();
  }, []);

  // Fungsi ambil otomatis dari link Instagram / Facebook / YouTube
  const fetchFromSocialUrl = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) return;

    setFetchingSocial(true);
    setErrorMsg("");
    setSocialNotice("");

    try {
      const res = await fetch("/api/social-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const result = await res.json();
      if (!result.success) {
        throw new Error(result.message || "Gagal mengambil data dari tautan tersebut.");
      }

      const meta = result.data;
      setFormData((prev) => ({
        ...prev,
        title: meta.title || prev.title || `Dokumentasi ${meta.sourceType}`,
        description: meta.description || prev.description,
        imageUrl: meta.imageUrl || prev.imageUrl,
        videoUrl: meta.videoUrl || prev.videoUrl,
        mediaType: meta.mediaType === "video" ? "video" : prev.videoUrl ? "video" : "image",
        sourceType: meta.sourceType || "upload",
        sourceUrl: meta.sourceUrl || trimmed,
        embedUrl: meta.embedUrl || "",
      }));

      const platformLabel =
        meta.sourceType === "instagram"
          ? "Instagram"
          : meta.sourceType === "facebook"
          ? "Facebook"
          : meta.sourceType === "youtube"
          ? "YouTube"
          : meta.sourceType === "tiktok"
          ? "TikTok"
          : "Tautan Video/Media";

      setSocialNotice(
        meta.mediaType === "video"
          ? `✓ Video dari ${platformLabel} berhasil terdeteksi & siap diputar di galeri!`
          : meta.description
          ? `✓ Berhasil mengambil media & keterangan otomatis dari ${platformLabel}!`
          : `✓ Tautan ${platformLabel} berhasil dihubungkan! Silakan sesuaikan judul/keterangan jika diperlukan.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengambil informasi dari link sosial media.");
    } finally {
      setFetchingSocial(false);
    }
  };

  // Handler saat link ditempel (paste) langsung otomatis ambil data
  const handleSocialPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData("text");
    if (pastedText && (pastedText.startsWith("http://") || pastedText.startsWith("https://"))) {
      setSocialUrlInput(pastedText);
      fetchFromSocialUrl(pastedText);
    }
  };

  // Handler unggah foto lokal dari komputer / HP dengan kompresi otomatis
  const handlePhotoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("Ukuran file foto maksimal 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1200;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.8);
          setFormData((prev) => ({
            ...prev,
            imageUrl: compressedDataUrl,
          }));
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Handler unggah video lokal pendek dari perangkat (MP4 / WebM / MOV maks. 3.5MB)
  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3.5 * 1024 * 1024) {
      alert(
        "Ukuran file video unggah langsung maksimal 3.5MB agar dapat tersimpan lancar di server online. Untuk video berdurasi panjang/besar, silakan unggah ke YouTube, Instagram Reels, Facebook, TikTok, atau Google Drive lalu tempel tautannya di kotak atas."
      );
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const videoDataUrl = event.target?.result as string;
      if (!videoDataUrl) return;

      setFormData((prev) => ({
        ...prev,
        videoUrl: videoDataUrl,
        mediaType: "video",
        sourceType: "upload",
      }));

      // Otomatis ambil 1 frame sebagai thumbnail sampul agar tampil rapi di galeri & carousel beranda
      try {
        const videoEl = document.createElement("video");
        videoEl.src = videoDataUrl;
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.currentTime = 0.5;
        videoEl.onloadeddata = () => {
          try {
            const canvas = document.createElement("canvas");
            const MAX_WIDTH = 960;
            let width = videoEl.videoWidth || 640;
            let height = videoEl.videoHeight || 360;
            if (width > MAX_WIDTH) {
              height = Math.round((height * MAX_WIDTH) / width);
              width = MAX_WIDTH;
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(videoEl, 0, 0, width, height);
              const thumbDataUrl = canvas.toDataURL("image/jpeg", 0.78);
              setFormData((prev) => ({
                ...prev,
                imageUrl: prev.imageUrl || thumbDataUrl,
              }));
            }
          } catch {
            // abaikan jika browser tidak mendukung capture frame
          }
        };
      } catch {
        // abaikan
      }
    };
    reader.readAsDataURL(file);
  };

  const resetModalForm = () => {
    setFormData({
      title: "",
      description: "",
      category: "Kegiatan Belajar",
      imageUrl: "",
      videoUrl: "",
      mediaType: "image",
      date: new Date().toISOString().split("T")[0],
      sourceType: "upload",
      sourceUrl: "",
      embedUrl: "",
    });
    setSocialUrlInput("");
    setSocialNotice("");
    setErrorMsg("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      setIsModalOpen(false);
      setMessage("Dokumentasi galeri berhasil ditambahkan secara permanen.");
      resetModalForm();
      fetchGallery();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menambahkan dokumentasi galeri.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Yakin ingin menghapus "${title}" dari galeri?`)) return;
    setErrorMsg("");
    setMessage("");

    try {
      const res = await fetch(`/api/gallery/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || "Gagal menghapus item galeri.");
      setMessage("Item galeri berhasil dihapus secara permanen.");
      fetchGallery();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus foto.");
    }
  };

  const renderSourceBadge = (sourceType?: GalleryItem["sourceType"]) => {
    if (sourceType === "instagram") {
      return (
        <span className="absolute top-2 right-2 bg-gradient-to-r from-pink-600 via-purple-600 to-amber-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow">
          Instagram
        </span>
      );
    }
    if (sourceType === "facebook") {
      return (
        <span className="absolute top-2 right-2 bg-blue-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow">
          Facebook
        </span>
      );
    }
    if (sourceType === "youtube") {
      return (
        <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow">
          YouTube
        </span>
      );
    }
    if (sourceType === "tiktok") {
      return (
        <span className="absolute top-2 right-2 bg-slate-900 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow">
          TikTok
        </span>
      );
    }
    if (sourceType === "social") {
      return (
        <span className="absolute top-2 right-2 bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow">
          Sosmed
        </span>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Manajemen Galeri Foto, Video &amp; Sosmed</h1>
          <p className="text-slate-600 text-sm mt-0.5">
            Unggah foto/video langsung atau tempel link Instagram, Facebook, YouTube, TikTok, dan Google Drive (video dapat diputar langsung).
          </p>
        </div>

        <button
          onClick={() => {
            resetModalForm();
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold py-2.5 px-4 rounded-xl shadow-sm text-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Foto / Video / Link</span>
        </button>
      </div>

      {/* Kotak Aktivasi 1-Klik Penyimpanan Permanen di Vercel */}
      {storageStatus.checked && !storageStatus.active && (
        <div className="p-5 bg-amber-50 border-2 border-amber-400 rounded-2xl space-y-3 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-amber-950 text-sm sm:text-base">
                ⚡ Aktifkan Penyimpanan Cloud Permanen (Khusus Server Online Vercel)
              </h3>
              <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                Agar tambah &amp; hapus foto tersimpan permanen langsung dari website Vercel, masukkan{" "}
                <strong>GitHub Token (Classic)</strong> Anda di bawah ini cukup 1 kali saja:
              </p>
            </div>
            <a
              href="https://github.com/settings/tokens/new?description=Database-MTs-Al-Falaahiyyah&scopes=repo"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center shrink-0 bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors"
            >
              1. Ambil Kode Token GitHub &rarr;
            </a>
          </div>

          <form onSubmit={handleActivateToken} className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              required
              value={ghTokenInput}
              onChange={(e) => setGhTokenInput(e.target.value)}
              placeholder="2. Tempel kode token ghp_xxxxxxxxxxxxxxxxxxxx di sini..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-amber-400 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            <button
              type="submit"
              disabled={activatingToken}
              className="bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm px-5 py-2 rounded-xl transition-colors disabled:opacity-50"
            >
              {activatingToken ? "Menghubungkan..." : "3. Aktifkan Permanen"}
            </button>
          </form>
        </div>
      )}

      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 animate-fadeIn">
          <span>⚠️ {errorMsg}</span>
          <button onClick={() => setErrorMsg("")} className="text-red-600 hover:text-red-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Grid Foto & Video Galeri */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">
          Memuat galeri...
        </div>
      ) : items.length === 0 ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-3xl border border-slate-200">
          Belum ada foto atau video yang tersimpan di galeri.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 items-start">
          {items.map((item) => {
            const isVideo = isVideoGalleryItem(item);
            const directVidSrc =
              item.videoUrl || (isDirectVideoUrl(item.imageUrl) ? item.imageUrl : "");
            const thumbImg =
              item.imageUrl && !isDirectVideoUrl(item.imageUrl) ? item.imageUrl : "";

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div
                  onClick={() => setPreviewItem(item)}
                  className="w-full bg-slate-900/5 overflow-hidden relative flex items-center justify-center min-h-[160px] cursor-pointer group"
                >
                  {thumbImg ? (
                    <img
                      src={thumbImg}
                      alt={item.title}
                      className="w-full h-auto max-h-[340px] object-contain"
                    />
                  ) : directVidSrc ? (
                    <video
                      src={directVidSrc}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-auto max-h-[340px] object-contain bg-black pointer-events-none"
                    />
                  ) : item.embedUrl ? (
                    <iframe
                      src={item.embedUrl}
                      title={item.title}
                      className="w-full aspect-video border-0 pointer-events-none"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full aspect-[4/3] flex items-center justify-center text-xs text-slate-400">
                      Media Sosial
                    </div>
                  )}

                  {isVideo && (
                    <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-amber-500/95 text-emerald-950 flex items-center justify-center shadow-xl ring-2 ring-white/50 group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6 ml-0.5" viewBox="0 0 24 24" fill="currentColor">
                          <polygon points="6 4 20 12 6 20 6 4" />
                        </svg>
                      </div>
                    </div>
                  )}

                  <div className="absolute top-2 left-2 flex items-center gap-1">
                    <span className="bg-black/60 backdrop-blur-sm text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded">
                      {item.category}
                    </span>
                    {isVideo && (
                      <span className="bg-amber-500 text-emerald-950 text-[10px] font-black px-2 py-0.5 rounded shadow">
                        ▶ Video
                      </span>
                    )}
                  </div>
                  {renderSourceBadge(item.sourceType)}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm line-clamp-1">{item.title}</h3>
                    {item.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1 whitespace-pre-line">
                        {item.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{item.date}</span>
                      </p>
                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-emerald-700 hover:underline"
                        >
                          Lihat Sumber &rarr;
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="text-xs font-bold text-emerald-800 hover:text-emerald-950 hover:underline"
                    >
                      {isVideo ? "▶ Putar Video" : "Lihat Pratinjau"}
                    </button>
                    <button
                      onClick={() => handleDelete(item.id, item.title)}
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 font-semibold p-1 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Pratinjau & Pemutar Video di Admin */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-slate-950 flex items-center justify-center">
              {isVideoGalleryItem(previewItem) && getPlayableMedia(previewItem) ? (
                <GalleryMediaPlayer item={previewItem} autoplay />
              ) : previewItem.imageUrl && !isDirectVideoUrl(previewItem.imageUrl) ? (
                <img
                  src={previewItem.imageUrl}
                  alt={previewItem.title}
                  className="w-full h-auto max-h-[75vh] object-contain"
                />
              ) : getPlayableMedia(previewItem) ? (
                <GalleryMediaPlayer item={previewItem} autoplay />
              ) : null}

              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black z-10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-1.5">
              <h3 className="font-bold text-slate-900 text-lg">{previewItem.title}</h3>
              {previewItem.description && (
                <p className="text-xs sm:text-sm text-slate-600 whitespace-pre-line">
                  {previewItem.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Foto / Sosial Media */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl relative my-8 max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-bold text-slate-900 mb-1">
              Tambah Dokumentasi Galeri
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Tempel link dari Instagram / Facebook / YouTube / TikTok / Google Drive untuk mengambil media &amp; keterangan otomatis, atau unggah foto/video dari perangkat.
            </p>

            {errorMsg && (
              <div className="mb-4 p-3 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs font-semibold">
                ⚠️ {errorMsg}
              </div>
            )}

            {/* Kotak Import Otomatis dari Instagram / Facebook / YouTube / TikTok */}
            <div className="mb-5 p-4 rounded-2xl bg-gradient-to-br from-purple-50 via-pink-50 to-amber-50 border border-purple-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-950">
                  🔗 Tempel Link Video / Postingan Sosmed
                </label>
                <span className="text-[10px] font-bold bg-white text-purple-800 px-2 py-0.5 rounded-full border border-purple-200">
                  Foto &amp; Video Otomatis
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={socialUrlInput}
                  onChange={(e) => setSocialUrlInput(e.target.value)}
                  onPaste={handleSocialPaste}
                  placeholder="Link Instagram/Reel, Facebook Video, YouTube, TikTok, Google Drive..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-purple-300 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
                <button
                  type="button"
                  disabled={fetchingSocial || !socialUrlInput.trim()}
                  onClick={() => fetchFromSocialUrl(socialUrlInput)}
                  className="bg-purple-800 hover:bg-purple-900 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50 shrink-0"
                >
                  {fetchingSocial ? "Mengambil Data..." : "Ambil Otomatis"}
                </button>
              </div>

              {fetchingSocial && (
                <p className="text-xs text-purple-800 font-semibold animate-pulse">
                  ⏳ Sedang mengambil foto dan keterangan dari tautan sosial media...
                </p>
              )}

              {socialNotice && (
                <p className="text-xs text-emerald-800 bg-emerald-100/80 border border-emerald-300 px-3 py-1.5 rounded-lg font-semibold">
                  {socialNotice}
                </p>
              )}
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Judul Kegiatan *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Otomatis terisi dari link sosmed atau ketik judul kegiatan..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Keterangan / Caption (Otomatis dari Instagram / Facebook)
                </label>
                <textarea
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Keterangan otomatis diambil saat Anda menempelkan link Instagram / Facebook / YouTube, atau tulis manual di sini..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  >
                    <option value="Kegiatan Belajar">Kegiatan Belajar</option>
                    <option value="Ekstrakurikuler">Ekstrakurikuler</option>
                    <option value="PHBI & Keagamaan">PHBI &amp; Keagamaan</option>
                    <option value="Prestasi">Prestasi</option>
                    <option value="Fasilitas">Fasilitas</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Tanggal Kegiatan
                  </label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80 space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-emerald-950">
                  Pratinjau Media / Unggah Foto atau Video
                </label>

                {formData.videoUrl ? (
                  <div className="w-full rounded-xl overflow-hidden bg-black border border-emerald-600 shadow-sm relative">
                    <video
                      src={formData.videoUrl}
                      poster={formData.imageUrl || undefined}
                      controls
                      playsInline
                      className="w-full max-h-[300px] object-contain bg-black"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          videoUrl: "",
                          mediaType: prev.embedUrl ? "video" : "image",
                        }))
                      }
                      className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow"
                    >
                      Hapus Video
                    </button>
                  </div>
                ) : formData.embedUrl && isVideoGalleryItem(formData) ? (
                  <div className="w-full rounded-xl overflow-hidden bg-black border border-emerald-600 shadow-sm">
                    <GalleryMediaPlayer item={formData} autoplay={false} />
                  </div>
                ) : formData.imageUrl ? (
                  <div className="w-full rounded-xl overflow-hidden bg-slate-900/5 border border-emerald-600 shadow-sm relative flex items-center justify-center">
                    <img
                      src={formData.imageUrl}
                      alt="Preview Galeri"
                      className="w-full h-auto max-h-[340px] object-contain"
                    />
                    {renderSourceBadge(formData.sourceType)}
                  </div>
                ) : formData.embedUrl ? (
                  <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-slate-900 border border-emerald-600 shadow-sm relative">
                    <iframe
                      src={formData.embedUrl}
                      title="Preview Embed Sosial Media"
                      className="w-full h-full border-0"
                      allowFullScreen
                    />
                  </div>
                ) : null}

                <div>
                  <span className="text-xs font-semibold text-slate-700 block mb-1">
                    1. Unggah Foto dari Perangkat / HP (Atau Ganti Sampul Video)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileUpload}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-800 file:text-white hover:file:bg-emerald-900 cursor-pointer"
                  />
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-700 block mb-1">
                    2. Unggah Video Pendek dari Perangkat / HP (MP4/WebM, maks. 3.5MB)
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={handleVideoFileUpload}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-600 file:text-white hover:file:bg-amber-700 cursor-pointer"
                  />
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-700 block mb-1">
                    3. Atau Tautan URL Video Langsung (.mp4 / .webm) — Opsional
                  </span>
                  <input
                    type="url"
                    value={formData.videoUrl.startsWith("data:") ? "" : formData.videoUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        videoUrl: val,
                        mediaType: val.trim() ? "video" : prev.embedUrl ? "video" : "image",
                      }));
                    }}
                    placeholder="https://.../video-kegiatan.mp4 (atau gunakan kotak Link Sosmed di atas untuk YouTube/IG/FB/TikTok)"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-700 block mb-1">
                    4. Atau Tautan URL Gambar Sampul Langsung (Opsional)
                  </span>
                  <input
                    type="text"
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    placeholder="Otomatis terisi dari sosmed / unggah foto / frame video..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || fetchingSocial}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold shadow-md transition-colors disabled:opacity-50"
                >
                  {saving ? "Menyimpan..." : "Simpan ke Galeri"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
