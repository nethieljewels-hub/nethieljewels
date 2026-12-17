"use client";

import React, { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { TableSkeleton } from "@/components/ui/Skeletons";
import Modal from "@/components/ui/Modal";
import MediaUpload from "@/components/ui/MediaUpload";
import { useToast } from "@/context/ToastContext";
import {
  Plus,
  Search,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle,
  Image as ImageIcon,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

interface HeroBanner {
  id: string;
  title: string | null;
  subtitle: string | null;
  media_url: string;
  media_type: "image" | "video";
  mobile_media_url?: string | null;
  mobile_media_type?: "image" | "video" | null;
  button_text: string | null;
  button_link: string | null;
  display_order?: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export default function HeroBannersPage() {
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { showToast } = useToast();
  const supabase = createClient();

  // Add/Edit Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Form fields
  const [mediaTab, setMediaTab] = useState<"desktop" | "mobile">("desktop");
  const [formMediaUrl, setFormMediaUrl] = useState<string | null>(null);
  const [formMediaType, setFormMediaType] = useState<"image" | "video">("image");
  const [formMobileMediaUrl, setFormMobileMediaUrl] = useState<string | null>(null);
  const [formMobileMediaType, setFormMobileMediaType] = useState<"image" | "video">("image");
  const [formActive, setFormActive] = useState(true);
  const [formDisplayOrder, setFormDisplayOrder] = useState<number>(1);
  const [formLoading, setFormLoading] = useState(false);
  const [hasOrderColumn, setHasOrderColumn] = useState(true);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  // Delete Modal States
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchBanners = React.useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("hero_banners")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      if (error.message?.toLowerCase().includes("display_order")) {
        setHasOrderColumn(false);
        const fallback = await supabase
          .from("hero_banners")
          .select("*")
          .order("created_at", { ascending: true });
        if (fallback.error) {
          showToast(fallback.error.message, "error");
        } else {
          setBanners(fallback.data || []);
        }
      } else {
        showToast(error.message, "error");
      }
    } else {
      setHasOrderColumn(true);
      setBanners(data || []);
    }
    setLoading(false);
  }, [supabase, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBanners();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchBanners]);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedId(null);
    setMediaTab("desktop");
    setFormMediaUrl(null);
    setFormMediaType("image");
    setFormMobileMediaUrl(null);
    setFormMobileMediaType("image");
    setFormActive(true);
    const maxOrder = banners.reduce(
      (max, b) => Math.max(max, b.display_order ?? 0),
      0
    );
    setFormDisplayOrder(banners.length > 0 ? maxOrder + 1 : 1);
    setModalOpen(true);
  };

  const handleOpenEdit = (banner: HeroBanner) => {
    setIsEditing(true);
    setSelectedId(banner.id);
    setMediaTab("desktop");
    setFormMediaUrl(banner.media_url);
    setFormMediaType(banner.media_type);
    setFormMobileMediaUrl(banner.mobile_media_url || null);
    setFormMobileMediaType(banner.mobile_media_type || "image");
    setFormActive(banner.active);
    setFormDisplayOrder(banner.display_order ?? 0);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMediaUrl) {
      showToast("Desktop media file is required.", "error");
      return;
    }

    setFormLoading(true);

    const normalizedOrder = Number.isFinite(formDisplayOrder)
      ? Math.max(0, Math.floor(formDisplayOrder))
      : 0;

    const bannerData = {
      title: null,
      subtitle: null,
      media_url: formMediaUrl,
      media_type: formMediaType,
      mobile_media_url: formMobileMediaUrl || null,
      mobile_media_type: formMobileMediaUrl ? formMobileMediaType : null,
      button_text: null,
      button_link: null,
      active: formActive,
      ...(hasOrderColumn ? { display_order: normalizedOrder } : {}),
    };

    if (isEditing && selectedId) {
      const { error } = await supabase
        .from("hero_banners")
        .update(bannerData)
        .eq("id", selectedId);

      if (error) {
        showToast(error.message, "error");
      } else {
        showToast("Hero banner updated successfully.", "success");
        setModalOpen(false);
        fetchBanners();
      }
    } else {
      const { error } = await supabase.from("hero_banners").insert([bannerData]);

      if (error) {
        showToast(error.message, "error");
      } else {
        showToast("Hero banner created successfully.", "success");
        setModalOpen(false);
        fetchBanners();
      }
    }

    setFormLoading(false);
  };

  const handleMoveOrder = async (index: number, direction: "prev" | "next") => {
    if (!hasOrderColumn) {
      showToast("Run the display_order migration in Supabase to reorder banners.", "error");
      return;
    }
    const targetIndex = direction === "prev" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= banners.length) return;

    const reordered = [...banners];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);

    setReorderingId(moved.id);

    const updates = reordered.map((b, idx) =>
      supabase
        .from("hero_banners")
        .update({ display_order: idx + 1 })
        .eq("id", b.id)
    );

    const results = await Promise.all(updates);
    const failed = results.find((res) => res.error);

    if (failed?.error) {
      showToast(failed.error.message, "error");
    } else {
      showToast("Banner order updated.", "success");
      await fetchBanners();
    }
    setReorderingId(null);
  };

  const handleToggleActive = async (banner: HeroBanner) => {
    const { error } = await supabase
      .from("hero_banners")
      .update({ active: !banner.active })
      .eq("id", banner.id);

    if (error) {
      showToast(error.message, "error");
    } else {
      showToast(`Banner ${banner.active ? "disabled" : "enabled"} successfully.`, "success");
      fetchBanners();
    }
  };

  const handleOpenDelete = (id: string) => {
    setDeleteId(id);
    setDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);

    const { error } = await supabase.from("hero_banners").delete().eq("id", deleteId);

    if (error) {
      showToast(error.message, "error");
    } else {
      showToast("Banner deleted successfully.", "success");
      setDeleteOpen(false);
      fetchBanners();
    }

    setDeleteLoading(false);
  };

  const handleMediaChange = (val: string | string[] | null) => {
    const url = val as string | null;
    setFormMediaUrl(url);
    if (url) {
      const isVideo =
        url.includes("/video/") ||
        url.endsWith(".mp4") ||
        url.endsWith(".mov") ||
        url.endsWith(".webm") ||
        url.includes("video/quicktime");
      setFormMediaType(isVideo ? "video" : "image");
    }
  };

  const handleMobileMediaChange = (val: string | string[] | null) => {
    const url = val as string | null;
    setFormMobileMediaUrl(url);
    if (url) {
      const isVideo =
        url.includes("/video/") ||
        url.endsWith(".mp4") ||
        url.endsWith(".mov") ||
        url.endsWith(".webm") ||
        url.includes("video/quicktime");
      setFormMobileMediaType(isVideo ? "video" : "image");
    }
  };

  const filtered = banners.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return b.media_url && b.media_url.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-neutral-200 dark:border-neutral-850 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[10px] font-light tracking-[0.25em] text-neutral-500 uppercase">
            Homepage Graphics
          </span>
          <h1 className="font-serif-luxury text-3xl font-light tracking-wider uppercase mt-1">
            Hero Banners
          </h1>
        </div>
        <button
          onClick={handleOpenAdd}
          className="flex cursor-pointer items-center justify-center space-x-2 bg-black dark:bg-white px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white dark:text-black transition-colors hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-sm select-none"
        >
          <Plus size={14} />
          <span>Add Banner</span>
        </button>
      </div>

      <div className="space-y-4">
        <div className="relative max-w-sm">
          <span className="absolute inset-y-0 left-3 flex items-center text-neutral-500">
            <Search size={14} />
          </span>
          <input
            type="text"
            placeholder="SEARCH BANNERS..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-sm border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-10 py-2.5 text-xs tracking-wider uppercase text-black dark:text-white placeholder-neutral-600 focus:border-black dark:focus:border-neutral-500 focus:outline-none"
          />
        </div>

        {!hasOrderColumn && !loading && (
          <div className="rounded-sm border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
            Display order column is not yet added to your database. Run the migration{" "}
            <code className="font-mono text-[11px] underline">
              supabase/migrations/20261217000000_add_hero_banner_display_order.sql
            </code>{" "}
            in Supabase SQL Editor to enable custom banner ordering.
          </div>
        )}

        {loading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : filtered.length === 0 ? (
          <div className="rounded-sm border border-neutral-200 dark:border-neutral-800 bg-neutral-50/30 dark:bg-neutral-50 dark:bg-neutral-900/30 p-12 text-center">
            <ImageIcon className="mx-auto text-neutral-700 mb-4" size={40} />
            <h3 className="text-xs font-semibold tracking-widest text-neutral-600 dark:text-neutral-400 uppercase">
              No banners found
            </h3>
            <p className="mt-1 text-xs font-light text-neutral-500">
              Add homepage banners or loop videos to showcase your collection features.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {filtered.map((banner, index) => (
              <div
                key={banner.id}
                className="rounded-sm border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 flex flex-col overflow-hidden"
              >
                <div className="relative aspect-video w-full border-b border-neutral-200 dark:border-neutral-850 bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center overflow-hidden">
                  {banner.media_type === "video" ? (
                    <video
                      src={banner.media_url}
                      className="object-cover w-full h-full"
                      muted
                      loop
                      autoPlay
                      playsInline
                    />
                  ) : (
                    <img
                      src={banner.media_url}
                      alt={banner.title || ""}
                      className="object-cover w-full h-full"
                    />
                  )}

                  <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                    <span className="bg-black/90 backdrop-blur-sm border border-neutral-300 dark:border-neutral-700 px-2 py-0.5 text-[8px] font-bold tracking-wider text-white uppercase rounded-xs">
                      #{index + 1}
                    </span>
                    <span className="bg-black/80 backdrop-blur-sm border border-neutral-300 dark:border-neutral-700 px-2 py-0.5 text-[8px] font-semibold tracking-wider text-white uppercase rounded-xs">
                      Desktop
                    </span>
                    {banner.mobile_media_url ? (
                      <span className="bg-emerald-950/80 border border-emerald-700 px-2 py-0.5 text-[8px] font-semibold tracking-wider text-emerald-300 uppercase rounded-xs">
                        Mobile Custom
                      </span>
                    ) : (
                      <span className="bg-black/60 border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 text-[8px] font-light tracking-wider text-neutral-600 dark:text-neutral-400 uppercase rounded-xs">
                        Mobile Fallback
                      </span>
                    )}
                  </div>

                  <div className="absolute top-2 right-2 flex space-x-1.5">
                    <button
                      onClick={() => handleToggleActive(banner)}
                      title={banner.active ? "Active" : "Disabled"}
                      className={`p-1.5 rounded-sm focus:outline-none shadow-md cursor-pointer ${
                        banner.active
                          ? "bg-white text-emerald-600 dark:bg-neutral-900 dark:text-emerald-400"
                          : "bg-white text-red-600 dark:bg-neutral-900 dark:text-red-400 border border-neutral-200 dark:border-neutral-800"
                      }`}
                    >
                      {banner.active ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    </button>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-850">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Order: {banner.display_order ?? 0}
                    </span>
                    {hasOrderColumn && !search.trim() && (
                      <div className="flex items-center space-x-1 ml-1">
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(index, "prev")}
                          disabled={index === 0 || reorderingId !== null}
                          title="Move earlier"
                          className="p-1 rounded-sm border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowLeft size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(index, "next")}
                          disabled={index === filtered.length - 1 || reorderingId !== null}
                          title="Move later"
                          className="p-1 rounded-sm border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowRight size={11} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleOpenEdit(banner)}
                      className="flex cursor-pointer items-center border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 px-3 py-1.5 text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-900 hover:border-neutral-500 rounded-sm focus:outline-none"
                    >
                      <Edit2 size={10} className="mr-1" /> Edit
                    </button>
                    <button
                      onClick={() => handleOpenDelete(banner.id)}
                      className="flex cursor-pointer items-center border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 px-3 py-1.5 text-[9px] uppercase tracking-widest text-red-700 dark:text-red-400 hover:bg-red-600 hover:text-white dark:hover:bg-red-900 dark:hover:text-red-100 rounded-sm focus:outline-none"
                    >
                      <Trash2 size={10} className="mr-1" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEditing ? "Edit Banner" : "Add Banner"}
        description={
          isEditing ? "Modify your hero banner elements." : "Create a new visual display component."
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {/* Tabbed Media Selection */}
          <div className="space-y-3 border-b border-neutral-200 dark:border-neutral-850 pb-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-semibold tracking-widest text-neutral-600 dark:text-neutral-400 uppercase">
                Banner Media Asset *
              </label>
              <div className="flex bg-neutral-100 dark:bg-neutral-950 p-1 rounded-sm border border-neutral-200 dark:border-neutral-850 text-[9px] font-semibold tracking-wider uppercase">
                <button
                  type="button"
                  onClick={() => setMediaTab("desktop")}
                  className={`px-3 py-1 rounded-xs transition-colors cursor-pointer ${
                    mediaTab === "desktop"
                      ? "bg-white text-black font-bold"
                      : "text-neutral-600 dark:text-neutral-400 hover:text-black dark:text-white"
                  }`}
                >
                  Desktop {formMediaUrl ? "✓" : "*"}
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTab("mobile")}
                  className={`px-3 py-1 rounded-xs transition-colors cursor-pointer ${
                    mediaTab === "mobile"
                      ? "bg-white text-black font-bold"
                      : "text-neutral-600 dark:text-neutral-400 hover:text-black dark:text-white"
                  }`}
                >
                  Mobile {formMobileMediaUrl ? "✓" : "(Optional)"}
                </button>
              </div>
            </div>

            {mediaTab === "desktop" ? (
              <div className="space-y-1.5 animate-fade-in">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-neutral-700 dark:text-neutral-300 font-medium">Desktop View Media</span>
                  <span className="text-neutral-600 dark:text-neutral-400 font-light">Recommended size: <strong className="text-black dark:text-white font-medium">1920 × 900 px</strong></span>
                </div>
                <MediaUpload
                  bucket="banners"
                  value={formMediaUrl}
                  onChange={handleMediaChange}
                  accept="image/png, image/jpeg, image/webp, video/mp4"
                />
              </div>
            ) : (
              <div className="space-y-1.5 animate-fade-in">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-neutral-700 dark:text-neutral-300 font-medium">Mobile View Media</span>
                  <span className="text-neutral-600 dark:text-neutral-400 font-light">Recommended size: <strong className="text-black dark:text-white font-medium">1080 × 1350 px</strong></span>
                </div>
                <MediaUpload
                  bucket="banners"
                  value={formMobileMediaUrl}
                  onChange={handleMobileMediaChange}
                  accept="image/png, image/jpeg, image/webp, video/mp4"
                />
                <p className="text-[10px] text-neutral-500 font-light pt-1">
                  * If left blank, your Desktop banner will automatically be used on mobile devices.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="banner-display-order"
              className="block text-[10px] font-semibold tracking-widest text-neutral-600 dark:text-neutral-400 uppercase"
            >
              Display Order
            </label>
            <input
              id="banner-display-order"
              type="number"
              min={0}
              step={1}
              value={formDisplayOrder}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setFormDisplayOrder(Number.isNaN(val) ? 0 : val);
              }}
              className="w-full rounded-sm border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-xs text-black dark:text-white focus:border-black dark:focus:border-neutral-500 focus:outline-none"
            />
            <p className="text-[10px] text-neutral-500 font-light">
              Lower numbers show first (e.g., 1 = First banner, 2 = Second banner).
            </p>
          </div>

          <button
            type="submit"
            disabled={formLoading}
            className="w-full cursor-pointer bg-black dark:bg-white text-white dark:text-black py-2.5 text-xs font-semibold uppercase tracking-widest hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-50 rounded-sm mt-3"
          >
            {formLoading ? "Saving..." : "Save Banner"}
          </button>
        </form>
      </Modal>

      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Banner"
        description="Are you sure you want to permanently delete this homepage hero banner? This action is irreversible."
        actionText="Delete"
        onAction={handleDelete}
        actionLoading={deleteLoading}
        danger
      />
    </div>
  );
}
