// Simple script to display all buildings from the database
const mongoose = require('mongoose');
const config = require('./src/config');
const { Building } = require('./src/models');

async function showBuildingLocations() {
  console.log('Connecting to MongoDB...');
  
  try {
    // Connect to MongoDB
    await mongoose.connect(config.MONGODB_URI);
    console.log('✅ Connected to MongoDB Atlas\n');
    
    // Get all buildings
    const buildings = await Building.find().sort({ name: 1 });
    
    if (buildings.length === 0) {
      console.log('No buildings found in database. Run seed-buildings.js first.');
      return;
    }
    
    console.log(`Found ${buildings.length} buildings in the database:\n`);
    
    // Display buildings in a table-like format
    console.log('ID\tName\t\t\t\tCoordinates [lng, lat]\t\tTags');
    console.log('-'.repeat(100));
    
    buildings.forEach((building, i) => {
      const id = building._id.toString().slice(-6); // Just show last 6 chars of ID
      const name = building.name.padEnd(30).slice(0, 30);
      const coords = building.location.coordinates.join(', ').padEnd(25);
      const tags = building.tags.join(', ').slice(0, 40);
      
      console.log(`${id}\t${name}\t${coords}\t${tags}`);
    });
    
    console.log('\nDetailed information:');
    console.log('='.repeat(100));
    
    buildings.forEach((building, i) => {
      console.log(`\n${i+1}. ${building.name}`);
      console.log(`   Location: [${building.location.coordinates.join(', ')}]`);
      console.log(`   Address: ${building.address}`);
      console.log(`   Tags: ${building.tags.join(', ')}`);
      console.log(`   Description: ${building.description.slice(0, 100)}${building.description.length > 100 ? '...' : ''}`);
    });
    
  } catch (err) {
    console.error('❌ Error connecting to database:', err.message);
  } finally {
    // Close the connection
    if (mongoose.connection.readyState) {
      await mongoose.connection.close();
      console.log('\nConnection closed');
    }
  }
}

// Run the function
showBuildingLocations();