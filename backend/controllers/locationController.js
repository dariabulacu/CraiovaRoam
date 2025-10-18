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