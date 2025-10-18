const express = require('express');
const config = require('./config');
const db = require('./config/db');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Middleware setup
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes
const routes = require('./routes');
app.use('/api', routes());

// Error handling middleware
app.use(errorHandler);

// Connect to DB then start server
const start = async () => {
    await db.connect();
    const PORT = config.PORT || config.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

start().catch((err) => {
    console.error('Failed to start server', err);
    process.exit(1);
});