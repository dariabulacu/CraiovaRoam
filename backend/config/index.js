const config = {
    PORT: process.env.PORT || 3001,
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb+srv://firstcluster.wgp2iy9.mongodb.net/?authSource=%24external&authMechanism=MONGODB-X509&retryWrites=true&w=majority&appName=Firstcluster',
    NODE_ENV: process.env.NODE_ENV || 'development',
    API_PREFIX: '/api',
};

module.exports = config;

