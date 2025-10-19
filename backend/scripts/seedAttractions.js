import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Attraction from '../models/Attraction.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function run() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is not set');
    process.exit(1);
  }

  const jsonPath = path.resolve(__dirname, '../../frontend/locations.json');
  if (!fs.existsSync(jsonPath)) {
    console.error('locations.json not found at', jsonPath);
    process.exit(1);
  }

  const raw = fs.readFileSync(jsonPath, 'utf-8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error('Failed parsing locations.json:', e.message);
    process.exit(1);
  }

  const items = Array.isArray(data.craiova_attractions) ? data.craiova_attractions : [];
  if (!items.length) {
    console.error('No items found under craiova_attractions');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');

  // Replace entire collection to guarantee structure preservation
  await Attraction.deleteMany({});
  const result = await Attraction.insertMany(items, { ordered: false });
  console.log(`Seeded attractions: ${result.length}`);

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(async (err) => {
  console.error('Seeding failed:', err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
