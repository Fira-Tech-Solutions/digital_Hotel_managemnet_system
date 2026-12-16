#!/usr/bin/env node
/**
 * Migrates existing non-Cloudinary MenuItem.imageUrl and Hotel.logoUrl images
 * to Cloudinary CDN and updates PostgreSQL records in place.
 */
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { PrismaClient } = require('@prisma/client');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} = require('../src/services/cloudinary.service');

const prisma = new PrismaClient();

const SEED_IMAGE_FALLBACKS = {
  'sambusa trio': 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=1200&q=85',
  'kitfo bites': 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=85',
  'gomen starter': 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=85',
  'doro wat': 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=1200&q=85',
  'tibs': 'https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=1200&q=85',
  'beyaynetu platter': 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=85',
  'grilled tilapia': 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1200&q=85',
  'tehina cake': 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=1200&q=85',
  'dabo kolo parfait': 'https://images.unsplash.com/photo-1579372786545-d24232daf58c?auto=format&fit=crop&w=1200&q=85',
  'ethiopian coffee ceremony': 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=85',
  'honey wine (tej)': 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1200&q=85',
  'tropical fruit juice': 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=1200&q=85',
  'local st. george beer': 'https://images.unsplash.com/photo-1569919659476-f0852f6834b7?auto=format&fit=crop&w=1200&q=85',
};

function isAlreadyCloudinary(url) {
  return typeof url === 'string' && url.includes('res.cloudinary.com');
}

function slugify(str) {
  return String(str || 'image')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'image';
}

async function resolveImageBuffer(url) {
  if (/^https?:\/\//i.test(url)) {
    let lastError;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} fetching ${url}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        return Buffer.from(arrayBuffer);
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, attempt * 600));
      }
    }
    throw lastError;
  }

  // Handle local uploads paths like /uploads/... or uploads/...
  const cleanRel = url.replace(/^\/+/, '');
  const candidates = [
    path.resolve(__dirname, '..', cleanRel),
    path.resolve(__dirname, '../public', cleanRel),
    path.resolve(__dirname, '../uploads', path.basename(cleanRel)),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return fs.promises.readFile(candidate);
    }
  }

  throw new Error(`Local image file not found for URL: ${url}`);
}

async function migrateMenuItems() {
  const items = await prisma.menuItem.findMany({
    select: { id: true, name: true, imageUrl: true },
    orderBy: { sortOrder: 'asc' },
  });

  let migrated = 0;
  let skipped = 0;
  const failures = [];

  for (const item of items) {
    if (isAlreadyCloudinary(item.imageUrl)) {
      skipped += 1;
      continue;
    }

    const sourceUrl =
      item.imageUrl || SEED_IMAGE_FALLBACKS[String(item.name || '').trim().toLowerCase()];

    if (!sourceUrl) {
      skipped += 1;
      continue;
    }

    try {
      const buffer = await resolveImageBuffer(sourceUrl);
      const uploaded = await uploadBufferToCloudinary(buffer, {
        folder: 'menu',
        publicId: `menu-${item.id.slice(0, 8)}-${slugify(item.name)}`,
      });

      await prisma.menuItem.update({
        where: { id: item.id },
        data: { imageUrl: uploaded.url },
      });

      migrated += 1;
      console.log(`[MENU] Migrated "${item.name}" -> ${uploaded.url}`);
    } catch (err) {
      failures.push({ id: item.id, name: item.name, error: err.message });
      console.error(`[MENU] Failed "${item.name}": ${err.message}`);
    }
  }

  return { total: items.length, migrated, skipped, failures };
}

async function migrateHotels() {
  const hotels = await prisma.hotel.findMany({
    select: { id: true, name: true, logoUrl: true },
  });

  let migrated = 0;
  let skipped = 0;
  const failures = [];

  for (const hotel of hotels) {
    if (!hotel.logoUrl || isAlreadyCloudinary(hotel.logoUrl)) {
      skipped += 1;
      continue;
    }

    try {
      const buffer = await resolveImageBuffer(hotel.logoUrl);
      const uploaded = await uploadBufferToCloudinary(buffer, {
        folder: 'branding',
        publicId: `hotel-${hotel.id.slice(0, 8)}-${slugify(hotel.name)}`,
      });

      await prisma.hotel.update({
        where: { id: hotel.id },
        data: { logoUrl: uploaded.url },
      });

      migrated += 1;
      console.log(`[HOTEL] Migrated logo for "${hotel.name}" -> ${uploaded.url}`);
    } catch (err) {
      failures.push({ id: hotel.id, name: hotel.name, error: err.message });
      console.error(`[HOTEL] Failed logo for "${hotel.name}": ${err.message}`);
    }
  }

  return { total: hotels.length, migrated, skipped, failures };
}

const ROOM_IMAGE_FALLBACKS = {
  'deluxe room': 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80',
  'executive room': 'https://images.unsplash.com/photo-1590490360182-c33d7f9d02f3?w=1200&q=80',
  'junior suite': 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80',
  'premium suite': 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200&q=80',
  'presidential suite': 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80',
};

async function migrateRoomTypes() {
  const roomTypes = await prisma.roomType.findMany({
    select: { id: true, name: true, images: true },
  });

  let migrated = 0;
  let skipped = 0;
  const failures = [];

  for (const rt of roomTypes) {
    const existing = Array.isArray(rt.images) ? rt.images.filter(Boolean) : [];
    const needsMigration =
      existing.length === 0 || existing.some((url) => !isAlreadyCloudinary(url));

    if (!needsMigration) {
      skipped += 1;
      continue;
    }

    const sources =
      existing.length > 0
        ? existing
        : [
            ROOM_IMAGE_FALLBACKS[String(rt.name || '').trim().toLowerCase()] ||
              ROOM_IMAGE_FALLBACKS['deluxe room'],
          ];

    try {
      const nextImages = [];
      for (let i = 0; i < sources.length; i += 1) {
        const src = sources[i];
        if (isAlreadyCloudinary(src)) {
          nextImages.push(src);
          continue;
        }
        const buffer = await resolveImageBuffer(src);
        const uploaded = await uploadBufferToCloudinary(buffer, {
          folder: 'rooms',
          publicId: `room-${rt.id.slice(0, 8)}-${slugify(rt.name)}-${i + 1}`,
        });
        nextImages.push(uploaded.url);
      }

      await prisma.roomType.update({
        where: { id: rt.id },
        data: { images: nextImages },
      });
      migrated += 1;
      console.log(`[ROOM] Migrated "${rt.name}" -> ${nextImages[0]}`);
    } catch (err) {
      failures.push({ id: rt.id, name: rt.name, error: err.message });
      console.error(`[ROOM] Failed "${rt.name}": ${err.message}`);
    }
  }

  return { total: roomTypes.length, migrated, skipped, failures };
}

async function main() {
  if (!isCloudinaryConfigured()) {
    console.error('Cloudinary credentials are not configured in api/.env.');
    process.exit(1);
  }

  console.log(
    `Starting Cloudinary migration (cloud: ${process.env.CLOUDINARY_CLOUD_NAME}, folder: ${process.env.CLOUDINARY_FOLDER || process.env.CLOUDINARY_UPLOAD_FOLDER || 'hms/melka-adama'})...`
  );

  const menuSummary = await migrateMenuItems();
  const hotelSummary = await migrateHotels();
  const roomSummary = await migrateRoomTypes();

  console.log('\nMigration summary:');
  console.log(
    `  Menu items: total=${menuSummary.total}, migrated=${menuSummary.migrated}, skipped=${menuSummary.skipped}, failed=${menuSummary.failures.length}`
  );
  console.log(
    `  Hotels:     total=${hotelSummary.total}, migrated=${hotelSummary.migrated}, skipped=${hotelSummary.skipped}, failed=${hotelSummary.failures.length}`
  );
  console.log(
    `  Room types: total=${roomSummary.total}, migrated=${roomSummary.migrated}, skipped=${roomSummary.skipped}, failed=${roomSummary.failures.length}`
  );

  if (
    menuSummary.failures.length > 0 ||
    hotelSummary.failures.length > 0 ||
    roomSummary.failures.length > 0
  ) {
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error('Fatal migration error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
