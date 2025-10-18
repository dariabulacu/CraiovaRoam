import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';

const app = express();
const PORT = Number(process.env.PORT) || 6000; // align with CRA proxy

// Debug: Check if environment variables are loaded
console.log('MONGODB_URI:', process.env.MONGODB_URI ? 'Found' : 'Not found');
console.log('PORT:', process.env.PORT);

// Temporary hardcoded values for testing
const MONGODB_URI = process.env.MONGODB_URI;

// Middleware
app.use(cors());
app.use(express.json());

// Global variable to store location data
let userLocation = null;
// In-memory store for last submitted user preferences (categories only)
let userPreferences = { categories: [] };

// OpenAI init
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

function readLocationsFromFrontend() {
  // Try public/locations.json first, then root frontend/locations.json
  const candidates = [
    path.join(process.cwd(), '..', 'frontend', 'public', 'locations.json'),
    path.join(process.cwd(), '..', 'frontend', 'locations.json')
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf8');
        const json = JSON.parse(raw);
        const arr = Array.isArray(json?.craiova_attractions) ? json.craiova_attractions : [];
        return arr;
      }
    } catch (e) {
      console.warn('Failed reading locations at', p, e?.message);
    }
  }
  return [];
}

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'CraiovaRoam Backend API is running!' });
});

// POST /api/location - Receive location from frontend
app.post('/api/location', (req, res) => {
  try {
    const { latitude, longitude, accuracy } = req.body;
    
    // Store location in global variable
    userLocation = {
      latitude,
      longitude,
      accuracy,
      timestamp: new Date()
    };
    
    console.log('📍 Location received:', userLocation);
    
    res.json({
      success: true,
      message: 'Location received successfully',
      data: userLocation
    });
  } catch (error) {
    console.error('❌ Error processing location:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error processing location data'
    });
  }
});

// GET /api/location - Get stored location (for debugging)
app.get('/api/location', (req, res) => {
  res.json({
    success: true,
    data: userLocation
  });
});

// POST /api/preferences - Receive user category preferences only
app.post('/api/preferences', (req, res) => {
  try {
    const { categories } = req.body || {};
    if (!Array.isArray(categories)) {
      return res.status(400).json({ success: false, message: 'categories must be an array of strings' });
    }
    // Normalize input: strings, trim, remove empties/duplicates
    const norm = Array.from(new Set(categories
      .map((c) => (typeof c === 'string' ? c.trim() : ''))
      .filter(Boolean)));
    userPreferences = { categories: norm };
    console.log(`🎛️ Preferences received: ${norm.join(', ')}`);
    return res.json({ success: true, count: norm.length });
  } catch (err) {
    console.error('❌ Error processing preferences:', err);
    return res.status(500).json({ success: false, message: 'Error processing preferences' });
  }
});

// GET /api/preferences - Return last submitted preferences (for debugging)
app.get('/api/preferences', (req, res) => {
  return res.json({ success: true, data: userPreferences });
});

// POST /api/recommendations - returns an array of recommended location ids with optional reasons
app.post('/api/recommendations', async (req, res) => {
  try {
    const body = req.body || {};
    const categoriesInput = Array.isArray(body.categories) ? body.categories : userPreferences.categories;
    const count = Math.min(Math.max(parseInt(body.count || 6, 10) || 6, 3), 12);

    const categories = Array.from(new Set((categoriesInput || [])
      .map((c) => (typeof c === 'string' ? c.trim() : ''))
      .filter(Boolean))).slice(0, 30);

    const allLocations = readLocationsFromFrontend().slice(0, 150);
    if (!allLocations.length) {
      return res.status(500).json({ ok: false, message: 'No locations available to rank' });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ ok: false, message: 'Missing OPENAI_API_KEY' });
    }

    const minimal = allLocations.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      address: a.address,
    }));

    const system = 'You are a concise travel assistant for Craiova. Only return valid JSON. No extra text.';
    const prompt = `Preferred categories (ordered): ${categories.join(' | ') || '(none)'}\n` +
      `Desired max: ${count}\n` +
      `Locations (id | title | category | address):\n` +
      minimal.map(l => `- ${l.id} | ${l.title} | ${l.category} | ${l.address || ''}`).join('\n') +
      `\n\nRules:\n` +
      `- Choose up to N items that best match earlier categories.\n` +
      `- Prefer diversity but respect order.\n` +
      `- Output a JSON object: { "recommendations": [{ "id": number, "reason": string }] }`;

    const ai = await openai.chat.completions.create({
      model: OPENAI_MODEL,
      temperature: 0.5,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
    });

    const content = ai.choices?.[0]?.message?.content || '{}';
    let parsed = {};
    try { parsed = JSON.parse(content); } catch { parsed = {}; }
    const recs = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];

    // sanitize and cap
    const setIds = new Set(minimal.map(l => String(l.id)));
    const clean = recs
      .map(r => ({ id: r?.id, reason: typeof r?.reason === 'string' ? r.reason : undefined }))
      .filter(r => r.id !== undefined && setIds.has(String(r.id)))
      .slice(0, count);

    // simple fallback if AI returns nothing
    let result = clean;
    if (!result.length) {
      const order = new Map(categories.map((c, i) => [c, i]));
      result = minimal
        .slice()
        .sort((a, b) => (order.get(a.category) ?? 1e9) - (order.get(b.category) ?? 1e9))
        .slice(0, count)
        .map(l => ({ id: l.id, reason: `Matches ${l.category}` }));
    }

    return res.json({ ok: true, model: OPENAI_MODEL, recommendations: result });
  } catch (err) {
    console.error('AI recommendations error:', err);
    return res.status(500).json({ ok: false, message: 'Failed to generate recommendations' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📍 Location API: http://localhost:${PORT}/api/location`);
});