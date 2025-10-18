const express = require('express');
const cors = require('cors');
const locationRoutes = require('./routes/locationRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.get('/', (req, res) => {
    res.json({ message: 'CraiovaRoam Backend API is running!' });
});

// Use location routes
app.use('/api', locationRoutes);

// Error handling middleware
app.use(errorHandler);

module.exports = app;

