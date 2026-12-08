"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Edit2,
  Image as ImageIcon,
  Loader2,
  Plus,
  Power,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createBannerAction,
  deleteBannerAction,
  toggleBannerActiveAction,
  updateBannerAction,
} from "@/actions/banners";
import type { HomeBanner } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface BannersManagerProps {
  banners: HomeBanner[];
  canWrite: boolean;
}

export function BannersManager({ banners, canWrite }: BannersManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [editingBanner, setEditingBanner] = useState<HomeBanner | null>(null);

  const [badgeText, setBadgeText] = useState("100% Authentic Bangladesh Origin");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Shop All Products");
  const [ctaHref, setCtaHref] = useState("/search");
  const [secondaryLabel, setSecondaryLabel] = useState("");
  const [secondaryHref, setSecondaryHref] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);

  function openCreateForm() {
    setEditingBanner(null);
    setBadgeText("100% Authentic Bangladesh Origin");
    setTitle("");
    setSubtitle("");
    setCtaLabel("Shop All Products");
    setCtaHref("/search");
    setSecondaryLabel("");
    setSecondaryHref("");
    setImageUrl("");
    setDisplayOrder(String(banners.length + 1));
    setIsActive(true);
    setShowForm(true);
  }

  function openEditForm(banner: HomeBanner) {
    setEditingBanner(banner);
    setBadgeText(banner.badge_text);
    setTitle(banner.title);
    setSubtitle(banner.subtitle);
    setCtaLabel(banner.cta_label);
    setCtaHref(banner.cta_href);
    setSecondaryLabel(banner.secondary_cta_label);
    setSecondaryHref(banner.secondary_cta_href);
    setImageUrl(banner.image_url ?? "");
    setDisplayOrder(String(banner.display_order));
    setIsActive(banner.is_active);
    setShowForm(true);
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = {
      badge_text: badgeText,
      title,
      subtitle,
      cta_label: ctaLabel,
      cta_href: ctaHref,
      secondary_cta_label: secondaryLabel,
      secondary_cta_href: secondaryHref,
      image_url: imageUrl.trim() || null,
      display_order: Number(displayOrder || 1),
      is_active: isActive,
    };

    startTransition(async () => {
      const res = editingBanner
        ? await updateBannerAction(editingBanner.id, payload)
        : await createBannerAction(payload);

      if (res.error) {
        toast.error(res.error);
        return;
      }

      toast.success(
        editingBanner ? "Home banner updated." : "Home banner published."
      );
      setShowForm(false);
      setEditingBanner(null);
      router.refresh();
    });
  }

  function handleToggleActive(banner: HomeBanner) {
    startTransition(async () => {
      const res = await toggleBannerActiveAction(banner.id, !banner.is_active);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Banner ${!banner.is_active ? "activated" : "hidden from storefront"}.`
      );
      router.refresh();
    });
  }

  function handleDelete(banner: HomeBanner) {
    startTransition(async () => {
      const res = await deleteBannerAction(banner.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Banner deleted.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {canWrite && (
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={openCreateForm}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Home Banner
          </Button>
        </div>
      )}

      {showForm && canWrite && (
        <Card className="border-emerald-300">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                {editingBanner ? "Edit Home Banner" : "Create Home Page Banner"}
              </CardTitle>
              <CardDescription>
                Active banner #1 becomes the main storefront hero; additional
                active banners appear in the promotional showcase strip.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowForm(false)}
              aria-label="Close banner form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="banner-badge">Badge Pill Text</Label>
                  <Input
                    id="banner-badge"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="100% Authentic Bangladesh Origin"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="banner-title">Headline *</Label>
                  <Input
                    id="banner-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Pure Organic Pantry Staples, Delivered Across Bangladesh."
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="banner-subtitle">Subtitle / Description</Label>
                <Textarea
                  id="banner-subtitle"
                  rows={2}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Highlight seasonal harvests, free delivery thresholds, or promo codes..."
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="banner-cta-label">Primary Button Label *</Label>
                  <Input
                    id="banner-cta-label"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banner-cta-href">Primary Button Link *</Label>
                  <Input
                    id="banner-cta-href"
                    value={ctaHref}
                    onChange={(e) => setCtaHref(e.target.value)}
                    placeholder="/search"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banner-sec-label">Secondary Label</Label>
                  <Input
                    id="banner-sec-label"
                    value={secondaryLabel}
                    onChange={(e) => setSecondaryLabel(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banner-sec-href">Secondary Link</Label>
                  <Input
                    id="banner-sec-href"
                    value={secondaryHref}
                    onChange={(e) => setSecondaryHref(e.target.value)}
                    placeholder="/search?inStock=true"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="banner-image">
                    Background / Feature Image URL (Optional)
                  </Label>
                  <Input
                    id="banner-image"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banner-order">Display Order</Label>
                  <Input
                    id="banner-order"
                    type="number"
                    min="1"
                    max="100"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-emerald-600"
                />
                Show banner on live storefront home page
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {isPending && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  {editingBanner ? "Save Banner" : "Publish Banner"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-emerald-600" />
            Storefront Banners ({banners.length})
          </CardTitle>
          <CardDescription>
            Ordered by display priority. Changes go live on the home page
            immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {banners.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
              No custom banners configured yet. Click &ldquo;Add Home
              Banner&rdquo; to create one.
            </div>
          ) : (
            <div className="space-y-4">
              {banners.map((banner) => (
                <div
                  key={banner.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        Order #{banner.display_order}
                      </Badge>
                      {banner.is_active ? (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Hidden</Badge>
                      )}
                      {banner.badge_text && (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          {banner.badge_text}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {banner.title}
                    </h3>
                    {banner.subtitle && (
                      <p className="line-clamp-2 max-w-2xl text-xs text-muted-foreground">
                        {banner.subtitle}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Primary CTA: <strong>{banner.cta_label}</strong> →{" "}
                      <code>{banner.cta_href}</code>
                      {banner.secondary_cta_label && (
                        <>
                          {" "}
                          • Secondary: <strong>{banner.secondary_cta_label}</strong>{" "}
                          → <code>{banner.secondary_cta_href}</code>
                        </>
                      )}
                    </p>
                  </div>

                  {canWrite && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditForm(banner)}
                      >
                        <Edit2 className="mr-1 h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleToggleActive(banner)}
                      >
                        <Power className="mr-1 h-3.5 w-3.5" />
                        {banner.is_active ? "Hide" : "Activate"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(banner)}
                        aria-label={`Delete banner ${banner.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}