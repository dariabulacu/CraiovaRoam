import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 6001;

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

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📍 Location API: http://localhost:${PORT}/api/location`);
});