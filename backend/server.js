import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import fs from 'fs';
import path from 'path';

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

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📍 Location API: http://localhost:${PORT}/api/location`);
});