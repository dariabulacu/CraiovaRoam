// Test MongoDB connection
const mongoose = require('mongoose');
const config = require('./src/config');
const db = require('./src/config/db');

async function testConnection() {
    console.log('Testing MongoDB connection...');
    try {
        await db.connect();
        console.log('✅ Connection successful!');
        
        // Check if we can list collections
        const collections = await mongoose.connection.db.listCollections().toArray();
        console.log(`Found ${collections.length} collections:`);
        collections.forEach(collection => {
            console.log(`- ${collection.name}`);
        });
        
        // Close the connection
        await db.close();
        console.log('Connection closed');
    } catch (err) {
        console.error('❌ Connection error:', err);
    } finally {
        process.exit(0);
    }
}

testConnection();