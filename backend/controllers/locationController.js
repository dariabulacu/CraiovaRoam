const fs = require('fs');
const path = require('path');

// Load coordinates array ([lat, lon] float pairs) from scripts/coordinates.json
const fs = require('fs');
const path = require('path');

let coordinatesArray = [];
let acceptedCoordinatesArray = [];

try {
  const coordinatesPath = path.join(__dirname, '../scripts/coordinates.json');
  const json = fs.readFileSync(coordinatesPath, 'utf8');
  const data = JSON.parse(json);
  if (Array.isArray(data)) {
    coordinatesArray = data
      .filter((item) => Array.isArray(item) && item.length === 2)
      .map(([lat, lon]) => [parseFloat(lat), parseFloat(lon)])
      .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
  } else {
    console.error('coordinates.json content is not an array');
  }
} catch (err) {
  console.error('Failed to load coordinates.json:', err.message);
}

// Global variable to store user location
let userLocation = null;

const receiveLocation = (req, res) => {
  try {
    const { latitude, longitude, accuracy } = req.body;
    
    // Store location in global variable
    userLocation = {
      latitude,
      longitude,
      accuracy,
      timestamp: new Date()
    };
    

    // TO DO implement an euclidian distance algorithm

    const latitudeFloat = parseFloat(latitude);
    const longitudeFloat = parseFloat(longitude);

    if (Number.isNaN(latitudeFloat) || Number.isNaN(longitudeFloat)) {
      return res.status(400).json({ success: false, message: 'Invalid latitude or longitude' });
    }

    // store floats

    let nearest = null;
    let acceptedLocations = [];
    let maxDist = 500; // 500 meters approximation as an euclidian distance between two gps coordinates

      pairs.forEach((entry, idx) => {
        let lat, lon;

        if (Array.isArray(entry) && entry.length >= 2) {
          [lat, lon] = entry;
        } else if (entry && typeof entry === 'object') {
          lat = parseFloat(entry.latitude ?? entry.lat ?? entry[0]);
          lon = parseFloat(entry.longitude ?? entry.lon ?? entry.lng ?? entry[1]);
        } else {
          return;
        }

        if (Number.isNaN(lat) || Number.isNaN(lon)) return;

        const dist = haversine(latitudeFloat, longitudeFloat, lat, lon);
        // distances.push({ index: idx, lat, lon, distanceMeters: dist });

        if (dist < maxDist) {
          acceptedCoordinatesArray.push({ lat, lon, distanceMeters: dist });
          nearest = { index: idx, lat, lon, distanceMeters: dist };
        }
      });

      acceptedCoordinatesArray.sort((a, b) => a.acceptedCoordinatesArray - b.acceptedCoordinatesArray);
      if (acceptedCoordinatesArray.length > 0) nearest = acceptedCoordinatesArray[0];
      console.log(acceptedCoordinatesArray);


      userLocation.distances = distances;
      userLocation.nearest = nearest;
    } catch (err) {
      console.warn('Could not read/iterate coordinates.json:', err.message);
    }
    userLocation.latitude = latitudeFloat;
    userLocation.longitude = longitudeFloat;

    try {
      const coordsPath = path.join(__dirname, '..', 'data', 'coordinates.json');
      const raw = fs.readFileSync(coordsPath, 'utf8');
      const pairs = JSON.parse(raw);

      const toRad = deg => (deg * Math.PI) / 180;
      const haversine = (lat1, lon1, lat2, lon2) => {
        const R = 6371e3; // meters
        const φ1 = toRad(lat1);
        const φ2 = toRad(lat2);
        const Δφ = toRad(lat2 - lat1);
        const Δλ = toRad(lon2 - lon1);
        const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
      };

      if (!Array.isArray(pairs)) new Error('coordinates.json must be an array');

    // console.log('📍 Location received:', userLocation);
    console.log(acceptedCoordinatesArray)
    res.json({
      success: true,
      message: 'Location received successfully',
      data: acceptedCoordinatesArray
    });
  } catch (error) {
    console.error('❌ Error processing location:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error processing location data'
    });
  }
};

const getLocation = (req, res) => {
  res.json({
    success: true,
    data: userLocation
  });
};

module.exports = {
  receiveLocation,
  getLocation
};