// This script tests the building API endpoints
const axios = require('axios');

// API base URL
const API_URL = 'http://localhost:3000/api';

// Simple utility to print results in a readable format
const prettyPrint = (obj) => console.log(JSON.stringify(obj, null, 2));

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

// Test functions
async function testGetAllBuildings() {
  console.log(`\n${colors.blue}Testing GET all buildings:${colors.reset}`);
  try {
    const response = await axios.get(`${API_URL}/buildings`);
    console.log(`${colors.green}✓ Success! Retrieved ${response.data.length} buildings.${colors.reset}`);
    return response.data;
  } catch (err) {
    console.error(`${colors.red}✗ Error: ${err.message}${colors.reset}`);
    if (err.response) {
      console.error(`Status: ${err.response.status}`);
      console.error(`Data:`, err.response.data);
    }
    return null;
  }
}

async function testGetBuildingById(id) {
  console.log(`\n${colors.blue}Testing GET building by ID (${id}):${colors.reset}`);
  try {
    const response = await axios.get(`${API_URL}/buildings/${id}`);
    console.log(`${colors.green}✓ Success! Retrieved building: ${response.data.name}${colors.reset}`);
    prettyPrint(response.data);
    return response.data;
  } catch (err) {
    console.error(`${colors.red}✗ Error: ${err.message}${colors.reset}`);
    if (err.response) {
      console.error(`Status: ${err.response.status}`);
      console.error(`Data:`, err.response.data);
    }
    return null;
  }
}

async function testNearbyBuildings(lat, lng, radius) {
  console.log(`\n${colors.blue}Testing GET nearby buildings (${lat}, ${lng}, ${radius}m):${colors.reset}`);
  try {
    const response = await axios.get(`${API_URL}/buildings/nearby?lat=${lat}&lng=${lng}&radius=${radius}`);
    console.log(`${colors.green}✓ Success! Found ${response.data.length} nearby buildings:${colors.reset}`);
    response.data.forEach(building => {
      console.log(`- ${building.name} (${building._id})`);
    });
    return response.data;
  } catch (err) {
    console.error(`${colors.red}✗ Error: ${err.message}${colors.reset}`);
    if (err.response) {
      console.error(`Status: ${err.response.status}`);
      console.error(`Data:`, err.response.data);
    }
    return null;
  }
}

async function testCreateBuilding() {
  console.log(`\n${colors.blue}Testing POST new building:${colors.reset}`);
  const newBuilding = {
    name: "Craiova City Hall",
    description: "The administrative center of Craiova, housed in a historic building.",
    address: "Str. Alexandru Ioan Cuza nr. 7, Craiova",
    tags: ["government", "historic", "administrative"],
    location: {
      type: "Point",
      coordinates: [23.7969, 44.3184] // [lng, lat]
    }
  };
  
  try {
    const response = await axios.post(`${API_URL}/buildings`, newBuilding);
    console.log(`${colors.green}✓ Success! Created building:${colors.reset}`);
    prettyPrint(response.data);
    return response.data;
  } catch (err) {
    console.error(`${colors.red}✗ Error: ${err.message}${colors.reset}`);
    if (err.response) {
      console.error(`Status: ${err.response.status}`);
      console.error(`Data:`, err.response.data);
    }
    return null;
  }
}

async function testUpdateBuilding(id) {
  console.log(`\n${colors.blue}Testing PUT update building (${id}):${colors.reset}`);
  const updates = {
    description: "Updated description with more historical details. This building is a landmark in Craiova.",
    tags: ["updated", "historic", "landmark"]
  };
  
  try {
    const response = await axios.put(`${API_URL}/buildings/${id}`, updates);
    console.log(`${colors.green}✓ Success! Updated building:${colors.reset}`);
    prettyPrint(response.data);
    return response.data;
  } catch (err) {
    console.error(`${colors.red}✗ Error: ${err.message}${colors.reset}`);
    if (err.response) {
      console.error(`Status: ${err.response.status}`);
      console.error(`Data:`, err.response.data);
    }
    return null;
  }
}

async function testDeleteBuilding(id) {
  console.log(`\n${colors.blue}Testing DELETE building (${id}):${colors.reset}`);
  try {
    const response = await axios.delete(`${API_URL}/buildings/${id}`);
    console.log(`${colors.green}✓ Success! Deleted building:${colors.reset}`);
    prettyPrint(response.data);
    return response.data;
  } catch (err) {
    console.error(`${colors.red}✗ Error: ${err.message}${colors.reset}`);
    if (err.response) {
      console.error(`Status: ${err.response.status}`);
      console.error(`Data:`, err.response.data);
    }
    return null;
  }
}

// Main function to run all tests
async function runTests() {
  try {
    console.log(`${colors.cyan}==== TESTING BUILDING API ====${colors.reset}`);
    
    // First, get all buildings to see what's in the database
    const allBuildings = await testGetAllBuildings();
    
    if (allBuildings && allBuildings.length > 0) {
      // Test getting a specific building
      const targetBuilding = allBuildings[0];
      await testGetBuildingById(targetBuilding._id);
      
      // Test nearby buildings search (using center of Craiova)
      await testNearbyBuildings(44.3179, 23.7979, 1000);
      
      // Test creating a new building
      const newBuilding = await testCreateBuilding();
      
      // Test updating a building if we created one successfully
      if (newBuilding) {
        await testUpdateBuilding(newBuilding._id);
        // Test deleting the building we just created
        await testDeleteBuilding(newBuilding._id);
      }
    } else {
      console.log(`${colors.yellow}No buildings found in database. Make sure to run seed-buildings.js first.${colors.reset}`);
    }
    
    console.log(`\n${colors.cyan}==== API TESTING COMPLETE ====${colors.reset}`);
  } catch (err) {
    console.error(`${colors.red}Test runner error: ${err.message}${colors.reset}`);
  }
}

// Check if the server is running first
axios.get(API_URL)
  .then(() => {
    console.log(`${colors.green}Server is running at ${API_URL}${colors.reset}`);
    runTests();
  })
  .catch(err => {
    console.error(`${colors.red}Error: Cannot connect to server at ${API_URL}${colors.reset}`);
    console.error(`${colors.yellow}Make sure to start the server with: npm run dev${colors.reset}`);
    console.error(`Full error: ${err.message}`);
  });