const config = {
    PORT: process.env.PORT || 3001,
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb+srv://bogdanc2206_db_user:du95mTyZyx1ZaFNJ@firstcluster.wgp2iy9.mongodb.net/?retryWrites=true&w=majority&appName=Firstcluster',
    NODE_ENV: process.env.NODE_ENV || 'development',
    API_PREFIX: '/api',
};

module.exports = config;