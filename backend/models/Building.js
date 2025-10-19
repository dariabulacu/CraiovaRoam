import mongoose from 'mongoose';

const BuildingSchema = new mongoose.Schema(
  {
    // Optional external identifier to map from locations.json id for upserts
    externalId: { type: Number, unique: true, sparse: true },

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
  },
  { timestamps: true }
);

BuildingSchema.index({ location: '2dsphere' });

const Building = mongoose.models.Building || mongoose.model('Building', BuildingSchema);
export default Building;
