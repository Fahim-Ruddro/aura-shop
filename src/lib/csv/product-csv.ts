import type { ProductStatus } from "@/types/database";

export const PRODUCT_IMPORT_TEMPLATE_CSV = [
  "name,slug,category,brand,country_of_origin,price,sale_price,stock,status,short_description,full_description,image_url,tags",
  '"Organic Black Seed Honey","organic-black-seed-honey","honey-sweeteners","Aura Harvest","Bangladesh",850,790,25,"active","Pure raw kalojira flower honey harvested in Rajshahi.","Unfiltered raw black seed honey rich in natural enzymes and antioxidants.","","organic,honey,kalojira"',
  '"Cold-Pressed Coconut Oil 500ml","cold-pressed-coconut-oil-500ml","cold-pressed-oils","Aura Naturals","Bangladesh",620,,18,"active","Virgin cold-pressed coconut oil for cooking and wellness.","Extracted from fresh Bangladeshi coconuts without heat or solvents.","","coconut,oil,virgin"',
].join("\r\n");

export interface ParsedCsvProductRow {
  rowNumber: number;
  name: string;
  slug: string;
  category: string;
  brand: string;
  country_of_origin: string;
  price: number;
  sale_price: number | null;
  stock: number;
  status: ProductStatus;
  short_description: string;
  full_description: string;
  image_url: string;
  tags_input: string;
}

function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * RFC-4180 CSV parser supporting quoted cells, escaped quotes, and CRLF/LF newlines.
 */
export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

export function parseProductImportCsv(rawCsv: string): {
  rows: ParsedCsvProductRow[];
  errors: string[];
} {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) {
    return {
      rows: [],
      errors: ["CSV file must contain a header row and at least one product row."],
    };
  }

  const headers = matrix[0].map((h) => h.toLowerCase().trim());
  const colIndex = (key: string) => headers.indexOf(key);

  const nameIdx = colIndex("name");
  const priceIdx = colIndex("price");
  if (nameIdx === -1 || priceIdx === -1) {
    return {
      rows: [],
      errors: ['CSV header must include at least "name" and "price" columns.'],
    };
  }

  const getVal = (cells: string[], key: string): string => {
    const idx = colIndex(key);
    return idx >= 0 && idx < cells.length ? cells[idx].trim() : "";
  };

  const parsedRows: ParsedCsvProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i += 1) {
    const cells = matrix[i];
    const rowNumber = i + 1;
    const name = getVal(cells, "name");
    if (!name) {
      errors.push(`Row ${rowNumber}: Product "name" is required.`);
      continue;
    }

    const rawPrice = Number(getVal(cells, "price"));
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      errors.push(`Row ${rowNumber} (${name}): "price" must be greater than 0.`);
      continue;
    }

    const saleStr = getVal(cells, "sale_price");
    const salePrice = saleStr ? Number(saleStr) : null;
    if (
      salePrice !== null &&
      (!Number.isFinite(salePrice) || salePrice <= 0 || salePrice >= rawPrice)
    ) {
      errors.push(
        `Row ${rowNumber} (${name}): "sale_price" must be positive and less than regular price.`
      );
      continue;
    }

    const stockStr = getVal(cells, "stock");
    const stock = stockStr ? Math.max(0, Math.floor(Number(stockStr))) : 0;

    const rawStatus = getVal(cells, "status").toLowerCase();
    const status: ProductStatus =
      rawStatus === "draft" || rawStatus === "archived" ? rawStatus : "active";

    const slug = slugifyText(getVal(cells, "slug") || name);

    parsedRows.push({
      rowNumber,
      name,
      slug,
      category: getVal(cells, "category"),
      brand: getVal(cells, "brand") || "Aura Shop",
      country_of_origin: getVal(cells, "country_of_origin") || "Bangladesh",
      price: rawPrice,
      sale_price: salePrice,
      stock: Number.isFinite(stock) ? stock : 0,
      status,
      short_description: getVal(cells, "short_description") || name,
      full_description:
        getVal(cells, "full_description") ||
        getVal(cells, "short_description") ||
        name,
      image_url: getVal(cells, "image_url"),
      tags_input: getVal(cells, "tags"),
    });
  }

  return { rows: parsedRows, errors };
}