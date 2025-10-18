import Building from '../models/Building.js';

export const createBuilding = async (req, res, next) => {
  try {
    const { name, description, address, tags, location, externalId } = req.body;
    const payload = { name, description, address, tags, location };
    if (externalId != null) payload.externalId = externalId;
    const b = await Building.create(payload);
    res.status(201).json(b);
  } catch (err) {
    next(err);
  }
};

export const getBuilding = async (req, res, next) => {
  try {
    const { id } = req.params;
    let b = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      b = await Building.findById(id);
    }
    if (!b && !Number.isNaN(parseInt(id, 10))) {
      b = await Building.findOne({ externalId: parseInt(id, 10) });
    }
    if (!b) return res.status(404).json({ message: 'Not found' });
    res.json(b);
  } catch (err) {
    next(err);
  }
};

export const updateBuilding = async (req, res, next) => {
  try {
    const { id } = req.params;
    let b = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      b = await Building.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!b && !Number.isNaN(parseInt(id, 10))) {
      b = await Building.findOneAndUpdate({ externalId: parseInt(id, 10) }, req.body, { new: true });
    }
    if (!b) return res.status(404).json({ message: 'Not found' });
    res.json(b);
  } catch (err) {
    next(err);
  }
};

export const deleteBuilding = async (req, res, next) => {
  try {
    const { id } = req.params;
    let b = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      b = await Building.findByIdAndDelete(id);
    }
    if (!b && !Number.isNaN(parseInt(id, 10))) {
      b = await Building.findOneAndDelete({ externalId: parseInt(id, 10) });
    }
    if (!b) return res.status(404).json({ message: 'Not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
};

// GET nearby buildings: /api/buildings/nearby?lat=&lng=&radius=meters
export const getNearby = async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radius = parseFloat(req.query.radius) || 500; // meters

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ message: 'lat and lng are required query params' });
    }

    const buildings = await Building.find({
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: radius,
        },
      },
    }).limit(200);

    res.json(buildings);
  } catch (err) {
    next(err);
  }
};

