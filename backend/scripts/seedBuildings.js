import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Building from '../models/Building.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function seed() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI not set');

  const jsonPath = path.resolve(__dirname, '../../frontend/locations.json');
  if (!fs.existsSync(jsonPath)) throw new Error(`locations.json not found at ${jsonPath}`);

  const raw = fs.readFileSync(jsonPath, 'utf-8');
  const data = JSON.parse(raw);
  const items = data.craiova_attractions || [];

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');

  let inserted = 0;
  let updated = 0;

  for (const it of items) {
    const {
      id,
      title,
      miniDescription,
      fullDescription,
      address,
      category,
      cost,
      visitingTime,
      googleMapsLocation,
      googleMapsUrl,
      openingHours,
      website,
      note,
    } = it;

    // Parse coordinates from "lat, lng"
    let lat, lng;
    if (typeof googleMapsLocation === 'string') {
      const parts = googleMapsLocation.split(',').map((s) => parseFloat(s.trim()));
      if (parts.length === 2 && parts.every((n) => !isNaN(n))) {
        [lat, lng] = parts;
      }
    }

    const doc = {
      externalId: id,
      name: title,
      description: fullDescription || miniDescription,
      address,
      tags: category ? [category] : [],
      location: lat != null && lng != null ? { type: 'Point', coordinates: [lng, lat] } : undefined,
    };

    // Build update object only with defined fields
    const update = { $set: {} };
    for (const [k, v] of Object.entries(doc)) {
      if (v !== undefined) update.$set[k] = v;
    }

    const res = await Building.updateOne({ externalId: id }, update, { upsert: true });
    if (res.upsertedCount && res.upsertedCount > 0) inserted++;
    else if (res.matchedCount > 0) updated++;
  }

  console.log(`Seed completed. Inserted: ${inserted}, Updated: ${updated}`);
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seeding failed:', err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
