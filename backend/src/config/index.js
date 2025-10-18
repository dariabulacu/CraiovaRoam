const config = {
    PORT: process.env.PORT || 3000,
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb+srv://bogdanc2206_db_user:du95mTyZyx1ZaFNJ@firstcluster.wgp2iy9.mongodb.net/?retryWrites=true&w=majority&appName=Firstcluster',
    MONGODB_OPTIONS: {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    },
    JWT_SECRET: process.env.JWT_SECRET || 'your_jwt_secret',
    API_VERSION: process.env.API_VERSION || 'v1',
};

module.exports = config;