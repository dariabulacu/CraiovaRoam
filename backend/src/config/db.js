require('dotenv').config();
const mongoose = require('mongoose');
const config = require('./index');

const connect = async () => {
    let uri = config.MONGODB_URI;

    // Support placeholder insertion for URIs like mongodb+srv://user:<db_password>@... 
    const password = process.env.DB_PASSWORD || process.env.MONGODB_PASSWORD || '';
    if (uri && uri.includes('<db_password>')) {
        if (!password) {
            console.error('DB_PASSWORD is not set but required by MONGODB_URI');
            process.exit(1);
        }
        uri = uri.replace('<db_password>', encodeURIComponent(password));
    }
    try {
    await mongoose.connect(uri, config.MONGODB_OPTIONS);
        console.log('Connected to MongoDB');
    } catch (err) {
        console.error('Failed to connect to MongoDB', err);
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
