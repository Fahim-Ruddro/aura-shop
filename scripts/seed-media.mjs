import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createClient } from "@supabase/supabase-js";

// Load .env.local manually
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const CATEGORY_QUERIES = {
  "raw-honey-sweeteners": "raw honey jar golden",
  "cold-pressed-oils": "olive mustard cooking oil bottle",
  "artisanal-teas-infusions": "loose leaf tea cup",
  "organic-grains-lentils": "grains rice lentils bowls",
  "pure-spices-herbs": "colorful spices turmeric chili cumin",
  "superfoods-nuts-ghee": "almonds cashews dates nuts",
};

const PRODUCT_QUERIES = {
  "sundarbans-khalisha-raw-honey": "honey jar dipper golden",
  "mustard-flower-raw-honey": "creamy raw honey jar",
  "litchi-blossom-raw-honey": "clear golden honey jar",
  "black-seed-blossom-honey": "dark forest honey jar",
  "jashore-patali-date-jaggery": "jaggery palm sugar blocks",
  "organic-sugarcane-lal-chini": "unrefined brown cane sugar",
  "wood-pressed-deshi-mustard-oil": "mustard seeds and oil",
  "cold-pressed-extra-virgin-coconut-oil": "coconut oil glass jar",
  "cold-pressed-black-seed-oil": "nigella black cumin seeds oil",
  "unrefined-white-sesame-oil": "sesame seeds oil bottle",
  "cold-pressed-groundnut-oil": "peanuts groundnut oil",
  "srimangal-orthodox-black-tea": "black tea loose leaves",
  "organic-panchagarh-green-tea": "green tea loose leaves",
  "sacred-tulsi-ginger-infusion": "herbal ginger tea leaves",
  "blue-butterfly-pea-flower-tea": "butterfly pea blue tea",
  "sylheti-masala-chai-blend": "masala chai spices tea",
  "aromatic-dinajpur-chinigura-rice": "white basmati rice grains",
  "unpolished-lal-biroi-red-rice": "red cargo rice grains",
  "deshi-red-lentils-moshur-dal": "red lentils masoor dal",
  "stone-ground-whole-wheat-atta": "whole wheat flour grains",
  "organic-yellow-mung-dal-sonamug": "yellow mung lentils dal",
  "sun-dried-sylheti-turmeric-powder": "turmeric powder root",
  "bogura-red-chili-powder": "red chili powder dried chilies",
  "single-origin-whole-cumin-seeds": "cumin seeds spice",
  "aromatic-green-cardamom-pods": "green cardamom pods",
  "ceylon-true-cinnamon-quills": "cinnamon sticks quills",
  "cultured-desi-cow-bilona-ghee": "clarified butter ghee jar",
  "organic-black-chia-seeds": "black chia seeds bowl",
  "raw-california-almonds": "raw whole almonds",
  "whole-w240-cashew-nuts": "whole cashew nuts",
  "medjool-jumbo-dates": "medjool dates fruit",
  "moringa-oleifera-leaf-powder": "moringa green powder",
};

const CATEGORY_COLORS = {
  "raw-honey-sweeteners": [217, 119, 6],
  "cold-pressed-oils": [202, 138, 4],
  "artisanal-teas-infusions": [21, 128, 61],
  "organic-grains-lentils": [180, 83, 9],
  "pure-spices-herbs": [185, 28, 28],
  "superfoods-nuts-ghee": [146, 64, 14],
};

// Pure-Node deterministic PNG fallback generator (zero external dependencies)
function createFallbackPng([r, g, b], seedIndex = 1) {
  const width = 640;
  const height = 640;
  const raw = Buffer.alloc((width * 3 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0; // filter None
    const t = y / height;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      const dx = x - width / 2;
      const dy = y - height / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ring = dist < 175 && dist > 158 ? 35 : dist < 140 ? 18 : 0;
      const wave = Math.sin((x + seedIndex * 37) / 45) * 8;
      raw[px] = Math.max(0, Math.min(255, Math.round(r * (1 - 0.25 * t) + ring + wave)));
      raw[px + 1] = Math.max(0, Math.min(255, Math.round(g * (1 - 0.2 * t) + ring)));
      raw[px + 2] = Math.max(0, Math.min(255, Math.round(b * (1 - 0.15 * t) + ring)));
    }
  }

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const compressed = zlib.deflateSync(raw, { level: 6 });

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function fetchPhotoBuffer(query, fallbackColor, seedIndex) {
  try {
    const apiUrl =
      "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
      `&gsrsearch=${encodeURIComponent(query + " filetype:bitmap")}` +
      "&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=800&format=json";

    const res = await fetch(apiUrl, {
      headers: { "User-Agent": "AuraShopSeedScript/1.0 (https://aura-shop-fr.vercel.app)" },
    });
    if (res.ok) {
      const json = await res.json();
      const pages = Object.values(json?.query?.pages || {});
      for (const page of pages) {
        const info = page?.imageinfo?.[0];
        const imgUrl = info?.thumburl || info?.url;
        if (!imgUrl) continue;
        if (!/\.(jpe?g|png|webp)(\?|$)/i.test(imgUrl)) continue;

        const imgRes = await fetch(imgUrl, {
          headers: { "User-Agent": "AuraShopSeedScript/1.0 (https://aura-shop-fr.vercel.app)" },
        });
        if (!imgRes.ok) continue;
        const arrayBuf = await imgRes.arrayBuffer();
        const buf = Buffer.from(arrayBuf);
        if (buf.length > 4000 && buf.length < 1_900_000) {
          const isPng = imgUrl.toLowerCase().includes(".png");
          return {
            buffer: buf,
            ext: isPng ? "png" : "jpg",
            contentType: isPng ? "image/png" : "image/jpeg",
            source: "wikimedia",
          };
        }
      }
    }
  } catch {
    // Fall through to deterministic PNG
  }

  return {
    buffer: createFallbackPng(fallbackColor, seedIndex),
    ext: "png",
    contentType: "image/png",
    source: "generated-png",
  };
}

async function main() {
  const { data: categories, error: catErr } = await supabase
    .from("categories")
    .select("id, slug, name")
    .order("display_order");
  if (catErr) throw catErr;

  const { data: products, error: prodErr } = await supabase
    .from("products")
    .select("id, slug, name, categories(slug)")
    .order("slug");
  if (prodErr) throw prodErr;

  const categoryUrlMap = new Map();
  const productUrlMap = new Map();

  console.log(`Uploading images for ${categories.length} categories...`);
  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i];
    const query = CATEGORY_QUERIES[cat.slug] || cat.name;
    const color = CATEGORY_COLORS[cat.slug] || [22, 163, 74];
    const asset = await fetchPhotoBuffer(query, color, i + 1);
    const storagePath = `categories/${cat.slug}.${asset.ext}`;

    const { error: upErr } = await supabase.storage
      .from("shop-media")
      .upload(storagePath, asset.buffer, {
        contentType: asset.contentType,
        upsert: true,
      });
    if (upErr) throw upErr;

    const { data: pub } = supabase.storage.from("shop-media").getPublicUrl(storagePath);
    const publicUrl = pub.publicUrl;

    const { error: updErr } = await supabase
      .from("categories")
      .update({ image_url: publicUrl })
      .eq("id", cat.id);
    if (updErr) throw updErr;

    categoryUrlMap.set(cat.slug, publicUrl);
    console.log(`  [Category] ${cat.slug} -> ${asset.source} (${storagePath})`);
  }

  console.log(`Uploading images for ${products.length} products...`);
  for (let i = 0; i < products.length; i++) {
    const prod = products[i];
    const catSlug = prod.categories?.slug || "raw-honey-sweeteners";
    const query = PRODUCT_QUERIES[prod.slug] || prod.name;
    const color = CATEGORY_COLORS[catSlug] || [22, 163, 74];
    const asset = await fetchPhotoBuffer(query, color, i + 10);
    const storagePath = `products/${prod.slug}.${asset.ext}`;

    const { error: upErr } = await supabase.storage
      .from("shop-media")
      .upload(storagePath, asset.buffer, {
        contentType: asset.contentType,
        upsert: true,
      });
    if (upErr) throw upErr;

    const { data: pub } = supabase.storage.from("shop-media").getPublicUrl(storagePath);
    const publicUrl = pub.publicUrl;

    const { error: updErr } = await supabase
      .from("products")
      .update({ image_url: publicUrl })
      .eq("id", prod.id);
    if (updErr) throw updErr;

    // Sync primary entry in product_images
    const { data: existingImg } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", prod.id)
      .eq("is_primary", true)
      .maybeSingle();

    if (existingImg) {
      await supabase
        .from("product_images")
        .update({ image_url: publicUrl, alt_text: prod.name })
        .eq("id", existingImg.id);
    } else {
      await supabase.from("product_images").insert({
        product_id: prod.id,
        image_url: publicUrl,
        alt_text: prod.name,
        display_order: 0,
        is_primary: true,
      });
    }

    productUrlMap.set(prod.slug, publicUrl);
    console.log(`  [Product ${i + 1}/${products.length}] ${prod.slug} -> ${asset.source}`);
  }

  // Sync deterministic Supabase Storage URLs into supabase/seed.sql
  const seedPath = path.resolve(process.cwd(), "supabase/seed.sql");
  let seedSql = fs.readFileSync(seedPath, "utf8");
  const marker = "-- ============================================================================\n-- Sync Supabase Storage (shop-media) Image URLs";
  const markerIdx = seedSql.indexOf(marker);
  if (markerIdx !== -1) {
    seedSql = seedSql.slice(0, markerIdx).trimEnd();
  }

  const catUpdates = Array.from(categoryUrlMap.entries())
    .map(([slug, url]) => `UPDATE public.categories SET image_url = '${url}' WHERE slug = '${slug}';`)
    .join("\n");

  const prodUpdates = Array.from(productUrlMap.entries())
    .map(([slug, url]) => `UPDATE public.products SET image_url = '${url}' WHERE slug = '${slug}';`)
    .join("\n");

  const gallerySync = `
INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, p.image_url, p.name, 0, TRUE
FROM public.products p
WHERE p.image_url IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id AND pi.is_primary = TRUE
  );`;

  seedSql = `${seedSql.trimEnd()}\n\n${marker}\n-- ============================================================================\n\n${catUpdates}\n\n${prodUpdates}\n${gallerySync}\n`;
  fs.writeFileSync(seedPath, seedSql, "utf8");

  // Verify public URLs respond HTTP 200
  const sampleUrl = Array.from(productUrlMap.values())[0];
  const checkRes = await fetch(sampleUrl, { method: "HEAD" });
  console.log(`\nDone! Categories updated: ${categoryUrlMap.size}, Products updated: ${productUrlMap.size}`);
  console.log(`Sample public URL HTTP status: ${checkRes.status} (${sampleUrl})`);
}

main().catch((err) => {
  console.error("Seed media failed:", err);
  process.exit(1);
});
