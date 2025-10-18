const sendLocationInfo = (req, res) => {
    // Logic to handle sending location info
    console.log('Location info:', req.body);
    res.json({ message: 'Location info received', data: req.body });
    

}

module.exports = {
    sendLocationInfo
};