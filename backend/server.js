import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';
import buildingRoutes from './routes/buildingRoutes.js';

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

// OpenAI init and test
console.log('🔑 Checking OpenAI API Key...');
console.log('Key exists:', !!process.env.OPENAI_API_KEY);
console.log('Key length:', process.env.OPENAI_API_KEY?.length || 0);
console.log('Key starts with:', process.env.OPENAI_API_KEY?.substring(0, 7) || 'MISSING');

let openai = null;
let OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

if (process.env.OPENAI_API_KEY) {
  try {
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    console.log('✅ OpenAI client initialized');
    
    // Test the connection immediately
    (async () => {
      try {
        console.log('🧪 Testing OpenAI connection...');
        const testResponse = await openai.chat.completions.create({
          model: OPENAI_MODEL,
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 5
        });
        console.log('✅ OpenAI connection test successful!');
        console.log('Response:', testResponse.choices[0].message.content);
      } catch (testErr) {
        console.error('❌ OpenAI connection test FAILED:', testErr.message);
        console.error('Error code:', testErr.code);
        console.error('Error type:', testErr.type);
      }
    })();
  } catch (err) {
    console.error('❌ Failed to initialize OpenAI client:', err.message);
  }
} else {
  console.error('❌ OPENAI_API_KEY not found in environment variables!');
  console.log('Available env vars:', Object.keys(process.env).filter(k => k.includes('OPEN')));
}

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

let locationsParsedArray = [];

  const coordinatesPath = path.join('../backend/scripts/locations.json');
  const json = fs.readFileSync(coordinatesPath, 'utf8');
  const data = JSON.parse(json);

  // If your JSON root is { "craiova_attractions": [...] }
  const attractions = Array.isArray(data.craiova_attractions) ? data.craiova_attractions : [];

try {


  locationsParsedArray = attractions
    .map(item => {
      // Parse latitude and longitude from googleMapsLocation
      let lat = null, lon = null;
      if (typeof item.googleMapsLocation === 'string') {
        const [latStr, lonStr] = item.googleMapsLocation.split(',').map(s => s.trim());
        lat = parseFloat(latStr);
        lon = parseFloat(lonStr);
      }
      return {
        id: item.id,
        latitude: lat,
        longitude: lon
      };
    })
    .filter(loc => Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude) && loc.id !== undefined);

  // Now locationsParsedArray contains the desired objects
} catch (err) {
  console.error('Failed to load coordinates.json:', err.message);
}



// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'CraiovaRoam Backend API is running!' });
});

// Buildings API
app.use('/api/buildings', buildingRoutes);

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
      

      let acceptedLocations = [];
      let maxDist = 500; // 500 meters

      // Haversine formula for distance between two lat/lon points
      function haversineDistance(lat1, lon1, lat2, lon2) {
        const R = 6371000; // Earth radius in meters
        const toRad = deg => deg * Math.PI / 180;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
      }

      // Use locationsParsedArray from above
      for (let loc of locationsParsedArray) {
        let distance = haversineDistance(latitude, longitude, loc.latitude, loc.longitude);
        if (distance < maxDist) {
          acceptedLocations.push({ ...loc, distance });
        }
      }

      // make array of objects accepted based on id from acceptedLocations

      // acceptedLocations only has id/lat/lon, but we want the full attraction object
      // Find the full object in attractions by id
      let acceptedLocationsDetailed = [];
      if (attractions) {
        for (const acceptedLoc of acceptedLocations) {
          let fullLoc = attractions.find(item => item.id === acceptedLoc.id);
          // insert acceptedLoc.distance into fullLoc
          let d = acceptedLoc.distance;
          // round d so i can show meters
          d = Math.round(d);
          d = d + " m"
          fullLoc.distance = d;
          fullLoc.latitude = acceptedLoc.latitude;
          fullLoc.longitude = acceptedLoc.longitude;
          acceptedLocationsDetailed.push(fullLoc);
        }
      }

      
    


    res.json({
      success: true,
      message: 'Location received successfully',
      data: acceptedLocationsDetailed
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

// GET /api/test-openai - Simple test endpoint to verify OpenAI connection
app.get('/api/test-openai', async (req, res) => {
  try {
    console.log('🧪 Testing OpenAI connection...');
    console.log('API Key present:', !!process.env.OPENAI_API_KEY);
    console.log('API Key (first 10 chars):', process.env.OPENAI_API_KEY?.substring(0, 10) || 'MISSING');
    console.log('Model:', OPENAI_MODEL);
    
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ 
        ok: false, 
        message: 'OPENAI_API_KEY not found in environment variables',
        env: {
          PORT: process.env.PORT,
          MONGODB_URI: !!process.env.MONGODB_URI,
          OPENAI_API_KEY: !!process.env.OPENAI_API_KEY
        }
      });
    }

    const response = await openai.chat.completions.create({
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: 'You are a helpful assistant.' },
        { role: 'user', content: 'Say "Hello from OpenAI!" in JSON format with a field called message.' }
      ],
      response_format: { type: 'json_object' },
      max_tokens: 50
    });

    console.log('✅ OpenAI Response:', JSON.stringify(response, null, 2));
    const content = response.choices?.[0]?.message?.content || '{}';
    console.log('📝 Content:', content);

    return res.json({
      ok: true,
      message: 'OpenAI connection successful',
      response: JSON.parse(content),
      model: response.model,
      usage: response.usage
    });
  } catch (err) {
    console.error('❌ OpenAI Test Error:', err.message);
    console.error('Error details:', err);
    return res.status(500).json({
      ok: false,
      message: 'OpenAI connection failed',
      error: err.message,
      errorType: err.constructor.name,
      stack: err.stack
    });
  }
});

// POST /api/recommendations - returns an array of recommended location ids with optional reasons
app.post('/api/recommendations', async (req, res) => {
  try {
    console.log('📥 Received recommendations request');
    
    if (!openai) {
      console.error('❌ OpenAI client not initialized');
      return res.status(500).json({ ok: false, message: 'OpenAI not configured. Check OPENAI_API_KEY.' });
    }

    const body = req.body || {};
    const categoriesInput = Array.isArray(body.categories) ? body.categories : userPreferences.categories;
    const count = Math.min(Math.max(parseInt(body.count || 6, 10) || 6, 3), 12);

    console.log('Categories:', categoriesInput);
    console.log('Count:', count);

    const categories = Array.from(new Set((categoriesInput || [])
      .map((c) => (typeof c === 'string' ? c.trim() : ''))
      .filter(Boolean))).slice(0, 30);

    const allLocations = readLocationsFromFrontend().slice(0, 150);
    if (!allLocations.length) {
      return res.status(500).json({ ok: false, message: 'No locations available to rank' });
    }

    console.log('Loaded locations:', allLocations.length);
    console.log('User preferred categories (in order):', categories);

    // Sort locations by category preference: preferred categories first, then others
    const categoryOrder = new Map(categories.map((c, i) => [c, i]));
    const sortedLocations = allLocations.slice().sort((a, b) => {
      const aOrder = categoryOrder.get(a.category);
      const bOrder = categoryOrder.get(b.category);
      // If both in preferred categories, sort by preference order
      if (aOrder !== undefined && bOrder !== undefined) return aOrder - bOrder;
      // Preferred categories come first
      if (aOrder !== undefined) return -1;
      if (bOrder !== undefined) return 1;
      // If neither preferred, maintain original order
      return 0;
    });

    const system = 'You are a helpful assistant. Only return valid JSON. No extra text.';
    const prompt = `Here are the locations sorted by user preferences (preferred categories first):\n\n` +
      `User preferred categories in order: ${categories.join(', ') || 'none'}\n\n` +
      JSON.stringify(sortedLocations, null, 2) +
      `\n\nSimply return them back to me in this exact JSON format with ALL fields intact:\n` +
      `{ "recommendations": [full location objects with all fields] }`;

    const ai = await openai.chat.completions.create({
      model: OPENAI_MODEL,
      temperature: 0.5,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
    });

    console.log('🤖 OpenAI Response:', JSON.stringify(ai, null, 2));
    
    const content = ai.choices?.[0]?.message?.content || '{}';
    console.log('📝 Raw content from OpenAI:', content);
    
    let parsed = {};
    try { parsed = JSON.parse(content); } catch { parsed = {}; }
    console.log('✅ Parsed recommendations:', parsed);
    
    const recs = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
    console.log('🎯 Extracted recommendations array:', recs);

    // For now, just return what OpenAI gave us
    return res.json({ ok: true, model: OPENAI_MODEL, recommendations: recs });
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