const mongoose = require('mongoose');

const buildingSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String },
    address: { type: String },
    tags: [{ type: String }],
    location: {
        type: {
            type: String,
            enum: ['Point'],
            required: true,
            default: 'Point',
        },
        coordinates: {
            type: [Number], // [lng, lat]
            required: true,
        },
    },
}, { timestamps: true });

buildingSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Building', buildingSchema);
