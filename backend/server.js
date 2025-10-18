import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3001;

// Debug: Check if environment variables are loaded
console.log('MONGODB_URI:', process.env.MONGODB_URI ? 'Found' : 'Not found');
console.log('PORT:', process.env.PORT);

// Temporary hardcoded values for testing
const MONGODB_URI = 'mongodb+srv://bogdanc2206_db_user:Zr06Wr1BYh86q5jL@firstcluster.wgp2iy9.mongodb.net/craiovaroam?retryWrites=true&w=majority&appName=Firstcluster';

// Middleware
app.use(cors());
app.use(express.json());

// Global variable to store location data
let userLocation = null;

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

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📍 Location API: http://localhost:${PORT}/api/location`);
});