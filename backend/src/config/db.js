require('dotenv').config();
const mongoose = require('mongoose');
const config = require('./index');

const connect = async () => {
    const uri = config.MONGODB_URI;
    try {
        await mongoose.connect(uri, config.MONGODB_OPTIONS);
        console.log('Connected to MongoDB Atlas');
    } catch (err) {
        console.error('Failed to connect to MongoDB:', err.message);
        process.exit(1);
    }
};

const close = async () => {
    await mongoose.disconnect();
};

process.on('SIGINT', async () => {
    await close();
    process.exit(0);
});

module.exports = { connect, close };
