const express = require('express');
const router = express.Router();

// Example controller function
const getExampleData = (req, res) => {
    res.json({ message: 'This is an example response' });
};

// Define routes and associate them with controller functions
router.get('/example', getExampleData);

// Export the router
module.exports = router;