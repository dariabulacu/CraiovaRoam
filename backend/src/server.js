require('dotenv').config(); // Load .env file if exists
const express = require('express');
const config = require('./config');
const db = require('./config/db');
const errorHandler = require('./middlewares/errorHandler');
const app = require('./app');

// Connect to DB then start server
const start = async () => {
    try {
        // Connect to MongoDB
        await db.connect();
        
        // Start the server
        const PORT = config.PORT || 3000;
        const server = app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
            console.log(`API available at http://localhost:${PORT}/api`);
        });
        
        // Handle graceful shutdown
        const gracefulShutdown = async () => {
            console.log('Shutting down gracefully...');
            server.close(async () => {
                await db.close();
                console.log('Server closed');
                process.exit(0);
            });
            
            // Force close after timeout
            setTimeout(() => {
                console.error('Could not close connections in time, forcing shutdown');
                process.exit(1);
            }, 10000);
        };
        
        process.on('SIGTERM', gracefulShutdown);
        process.on('SIGINT', gracefulShutdown);
        
    } catch (err) {
        console.error('Failed to start server:', err.message);
        process.exit(1);
    }
};

start();