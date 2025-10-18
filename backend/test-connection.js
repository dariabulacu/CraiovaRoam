// Simple MongoDB connection test
const mongoose = require('mongoose');
const config = require('./src/config');

async function testConnection() {
  console.log('Testing connection to MongoDB...');
  try {
    await mongoose.connect(config.MONGODB_URI);
    console.log('✅ Successfully connected to MongoDB!');
    
    // Get collection info
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log(`Found ${collections.length} collections:`);
    collections.forEach(collection => {
      console.log(`- ${collection.name}`);
    });
    
    // If we have a buildings collection, count documents
    if (collections.some(c => c.name === 'buildings')) {
      const count = await mongoose.connection.db.collection('buildings').countDocuments();
      console.log(`Buildings collection has ${count} documents`);
    }
    
  } catch (err) {
    console.error('❌ Connection error:', err.message);
  } finally {
    if (mongoose.connection.readyState) {
      await mongoose.connection.close();
      console.log('Connection closed');
    }
    process.exit(0);
  }
}

testConnection();