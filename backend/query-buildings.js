// This script tests the building API endpoints using native http module (no dependencies)
const http = require('http');

// API base URL settings
const API_HOST = 'localhost';
const API_PORT = 3000;
const API_BASE = '/api';

// Simple utility to print results in a readable format
const prettyPrint = (obj) => console.log(JSON.stringify(obj, null, 2));

// Function to make a HTTP request to our API
function apiRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: `${API_BASE}${path}`,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };
    
    const req = http.request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(responseData ? JSON.parse(responseData) : {});
          } catch (error) {
            reject(new Error(`Invalid JSON response: ${error.message}`));
          }
        } else {
          reject(new Error(`HTTP Error: ${res.statusCode} - ${responseData || 'No response data'}`));
        }
      });
    });
    
    req.on('error', (error) => {
      reject(new Error(`Request failed: ${error.message}`));
    });
    
    if (data) {
      req.write(JSON.stringify(data));
    }
    
    req.end();
  });
}

// Test functions
async function testGetAllBuildings() {
  console.log('\nTesting GET all buildings:');
  try {
    const data = await apiRequest('GET', '/buildings');
    console.log(`✓ Success! Retrieved ${data.length} buildings.`);
    return data;
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
    return null;
  }
}

async function testGetBuildingById(id) {
  console.log(`\nTesting GET building by ID (${id}):`);
  try {
    const data = await apiRequest('GET', `/buildings/${id}`);
    console.log(`✓ Success! Retrieved building: ${data.name}`);
    prettyPrint(data);
    return data;
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
    return null;
  }
}

async function testNearbyBuildings(lat, lng, radius) {
  console.log(`\nTesting GET nearby buildings (${lat}, ${lng}, ${radius}m):`);
  try {
    const data = await apiRequest('GET', `/buildings/nearby?lat=${lat}&lng=${lng}&radius=${radius}`);
    console.log(`✓ Success! Found ${data.length} nearby buildings:`);
    data.forEach(building => {
      console.log(`- ${building.name} (${building._id})`);
    });
    return data;
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
    return null;
  }
}

async function testCreateBuilding() {
  console.log(`\nTesting POST new building:`);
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
    const data = await apiRequest('POST', '/buildings', newBuilding);
    console.log(`✓ Success! Created building:`);
    prettyPrint(data);
    return data;
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
    return null;
  }
}

async function testUpdateBuilding(id) {
  console.log(`\nTesting PUT update building (${id}):`);
  const updates = {
    description: "Updated description with more historical details. This building is a landmark in Craiova.",
    tags: ["updated", "historic", "landmark"]
  };
  
  try {
    const data = await apiRequest('PUT', `/buildings/${id}`, updates);
    console.log(`✓ Success! Updated building:`);
    prettyPrint(data);
    return data;
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
    return null;
  }
}

async function testDeleteBuilding(id) {
  console.log(`\nTesting DELETE building (${id}):`);
  try {
    const data = await apiRequest('DELETE', `/buildings/${id}`);
    console.log(`✓ Success! Deleted building:`);
    prettyPrint(data);
    return data;
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
    return null;
  }
}

// Main function to run all tests
async function runTests() {
  try {
    console.log('==== TESTING BUILDING API ====');
    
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
      console.log('No buildings found in database. Make sure to run seed-buildings.js first.');
    }
    
    console.log('\n==== API TESTING COMPLETE ====');
  } catch (err) {
    console.error(`Test runner error: ${err.message}`);
  }
}

// Check if the server is running first
apiRequest('GET', '/')
  .then(() => {
    console.log(`Server is running at http://${API_HOST}:${API_PORT}${API_BASE}`);
    runTests();
  })
  .catch(err => {
    console.error(`Error: Cannot connect to server at http://${API_HOST}:${API_PORT}${API_BASE}`);
    console.error('Make sure to start the server with: node src/server.js');
    console.error(`Full error: ${err.message}`);
  });