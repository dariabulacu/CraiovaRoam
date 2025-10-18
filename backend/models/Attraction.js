import mongoose from 'mongoose';

const ReviewSchema = new mongoose.Schema({}, { strict: false, _id: false });

const AttractionSchema = new mongoose.Schema(
  {
    id: { type: Number, index: true, unique: true },
    category: { type: String },
    title: { type: String }, // keep optional per request
    miniDescription: { type: String },
    fullDescription: { type: String },
    visitingTime: { type: String },
    cost: { type: String },
    googleMapsLocation: { type: String }, // preserve as string "lat, lng"
    googleMapsUrl: { type: String },
    address: { type: String },
    openingHours: { type: String },
    website: { type: String },
    note: { type: String },
    reviews: { type: [ReviewSchema], default: [] },
  },
  { timestamps: true, strict: true }
);

const Attraction = mongoose.models.Attraction || mongoose.model('Attraction', AttractionSchema);
export default Attraction;
