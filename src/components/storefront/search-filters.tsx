"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, RotateCcw } from "lucide-react";
import type { Category } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SearchFiltersProps {
  categories: Category[];
  selectedCategory: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
  sort: string;
}

export function SearchFilters({
  categories,
  selectedCategory,
  minPrice,
  maxPrice,
  inStockOnly,
  sort,
}: SearchFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const normalizedSort = sort || "newest";
  const normalizedCategory = selectedCategory || "all";

  const [minInput, setMinInput] = useState(minPrice);
  const [maxInput, setMaxInput] = useState(maxPrice);

  const [localSort, setLocalSort] = useState(normalizedSort);
  const [prevSort, setPrevSort] = useState(normalizedSort);
  if (prevSort !== normalizedSort) {
    setPrevSort(normalizedSort);
    setLocalSort(normalizedSort);
  }

  const [localCategory, setLocalCategory] = useState(normalizedCategory);
  const [prevCategory, setPrevCategory] = useState(normalizedCategory);
  if (prevCategory !== normalizedCategory) {
    setPrevCategory(normalizedCategory);
    setLocalCategory(normalizedCategory);
  }

  const [localInStock, setLocalInStock] = useState(inStockOnly);
  const [prevInStock, setPrevInStock] = useState(inStockOnly);
  if (prevInStock !== inStockOnly) {
    setPrevInStock(inStockOnly);
    setLocalInStock(inStockOnly);
  }

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "" || value === "all") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }

    params.delete("page");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function handlePriceSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    updateParams({
      minPrice: minInput.trim() || null,
      maxPrice: maxInput.trim() || null,
    });
  }

  function handleResetAll() {
    setMinInput("");
    setMaxInput("");
    setLocalSort("newest");
    setLocalCategory("all");
    setLocalInStock(false);
    router.push(pathname);
  }

  const hasActiveFilters = Boolean(
    searchParams.get("q") ||
      selectedCategory ||
      minPrice ||
      maxPrice ||
      inStockOnly ||
      (sort && sort !== "newest")
  );

  return (
    <aside
      aria-label="Search filters"
      className="space-y-6 rounded-xl border bg-card p-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Filter className="h-4 w-4 text-emerald-700" />
          Filters &amp; Sort
        </h2>
        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetAll}
            className="h-7 px-2 text-xs"
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            Reset
          </Button>
        )}
      </div>

      {/* Sort By */}
      <div className="space-y-2">
        <Label htmlFor="search-sort" className="text-xs font-semibold">
          Sort By
        </Label>
        <select
          id="search-sort"
          value={localSort}
          onChange={(e) => {
            const nextSort = e.target.value;
            setLocalSort(nextSort);
            updateParams({
              sort: nextSort === "newest" ? null : nextSort,
            });
          }}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="newest">Newest Arrivals</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {/* Category Filter */}
      <div className="space-y-2">
        <Label htmlFor="search-category" className="text-xs font-semibold">
          Category
        </Label>
        <select
          id="search-category"
          value={localCategory}
          onChange={(e) => {
            const nextCategory = e.target.value;
            setLocalCategory(nextCategory);
            updateParams({
              category: nextCategory === "all" ? null : nextCategory,
            });
          }}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* Price Range (BDT) */}
      <form onSubmit={handlePriceSubmit} className="space-y-2">
        <span className="block text-xs font-semibold">Price Range (৳ BDT)</span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="min-price" className="sr-only">
              Minimum price
            </Label>
            <Input
              id="min-price"
              type="number"
              min={0}
              placeholder="Min ৳"
              value={minInput}
              onChange={(e) => setMinInput(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="max-price" className="sr-only">
              Maximum price
            </Label>
            <Input
              id="max-price"
              type="number"
              min={0}
              placeholder="Max ৳"
              value={maxInput}
              onChange={(e) => setMaxInput(e.target.value)}
            />
          </div>
        </div>
        <Button type="submit" variant="secondary" size="sm" className="w-full">
          Apply Price
        </Button>
      </form>

      {/* In-Stock Only Toggle */}
      <div className="flex items-center gap-2 border-t pt-4">
        <input
          id="in-stock-only"
          type="checkbox"
          checked={localInStock}
          onChange={(e) => {
            const checked = e.target.checked;
            setLocalInStock(checked);
            updateParams({
              inStock: checked ? "true" : null,
            });
          }}
          className="h-4 w-4 rounded border-input accent-emerald-600"
        />
        <Label htmlFor="in-stock-only" className="cursor-pointer text-sm">
          In-stock items only
        </Label>
      </div>
    </aside>
  );
}