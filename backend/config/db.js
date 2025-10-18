const mongoose = require('mongoose');
const config = require('./index');

const connect = async () => {
    try {
        // Simple username/password authentication
        await mongoose.connect(config.MONGODB_URI);
        console.log('✅ Connected to MongoDB Atlas');
        return mongoose.connection;
    } catch (err) {
        console.error('❌ Failed to connect to MongoDB:', err.message);
        process.exit(1);
    }
};

const close = async () => {
    if (mongoose.connection.readyState) {
        await mongoose.connection.close();
        console.log('MongoDB connection closed');
    }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
    await close();
    process.exit(0);
});

module.exports = { connect, close };
