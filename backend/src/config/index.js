const config = {
    PORT: process.env.PORT || 3000,
    MONGODB_URI: process.env.MONGODB_URI || process.env.DB_URI || 'mongodb://localhost:27017/craiova_roam',
    MONGODB_OPTIONS: {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    },
    JWT_SECRET: process.env.JWT_SECRET || 'your_jwt_secret',
    API_VERSION: process.env.API_VERSION || 'v1',
};

module.exports = config;