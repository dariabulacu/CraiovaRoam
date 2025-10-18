const express = require('express');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Middleware setup - using built-in Express middleware instead of bodyParser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes
app.use('/api', routes());

// Error handling middleware
app.use(errorHandler);

module.exports = app;