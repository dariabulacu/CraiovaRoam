// This script seeds the MongoDB database with sample buildings in Craiova
const mongoose = require('mongoose');
const config = require('./src/config');
const { Building } = require('./src/models');

// Sample buildings in Craiova, Romania with coordinates
const buildings = [
  {
    name: 'Art Museum Craiova',
    description: 'The Art Museum is housed in the Dinu Mihail Palace, a neo-baroque building designed by French architect Paul Gottereau. Built between 1896-1907, it houses an important collection of Romanian and European art.',
    address: 'Calea Unirii nr. 15, Craiova',
    tags: ['museum', 'art', 'cultural', 'historic', 'palace'],
    location: {
      type: 'Point',
      coordinates: [23.7967, 44.3176] // [lng, lat]
    }
  },
  {
    name: 'Jean Mihail Palace (Museum of Art)',
    description: 'Neo-baroque palace built for Jean Mihail, houses the Art Museum of Craiova with Romanian and European art collections.',
    address: 'Calea Unirii nr. 15, Craiova',
    tags: ['palace', 'museum', 'historic', 'architecture'],
    location: {
      type: 'Point',
      coordinates: [23.7967, 44.3176] // [lng, lat]
    }
  },
  {
    name: 'St. Demetrius Cathedral',
    description: 'The main Orthodox cathedral in Craiova, built between 1889-1933, featuring a mix of Byzantine and Romanian architectural elements.',
    address: 'Str. Matei Basarab nr. 16, Craiova',
    tags: ['church', 'cathedral', 'orthodox', 'religious', 'historic'],
    location: {
      type: 'Point',
      coordinates: [23.7966, 44.3195] // [lng, lat]
    }
  },
  {
    name: 'Craiova University Main Building',
    description: 'Historic main building of the University of Craiova, founded in 1947, one of Romania\'s major academic centers.',
    address: 'Str. Alexandru Ioan Cuza nr. 13, Craiova',
    tags: ['university', 'education', 'historic', 'institution'],
    location: {
      type: 'Point',
      coordinates: [23.7953, 44.3191] // [lng, lat]
    }
  },
  {
    name: 'Romanescu Park',
    description: 'One of the largest and most beautiful natural parks in Eastern Europe, designed by French architect Édouard Redont in 1900.',
    address: 'Str. Nicolae Romanescu, Craiova',
    tags: ['park', 'nature', 'recreation', 'lake', 'historic'],
    location: {
      type: 'Point',
      coordinates: [23.8046, 44.3056] // [lng, lat]
    }
  },
  {
    name: 'Marin Sorescu National Theatre',
    description: 'Built between 1967-1973, it\'s a prominent cultural institution in Craiova, hosting performances of the famous Marin Sorescu National Theatre company.',
    address: 'Str. Alexandru Ioan Cuza nr. 11, Craiova',
    tags: ['theatre', 'cultural', 'performing arts', 'modern'],
    location: {
      type: 'Point',
      coordinates: [23.7966, 44.3188] // [lng, lat]
    }
  },
  {
    name: 'English Park',
    description: 'A central park in Craiova with fountains, statues, and relaxation areas, located near the city center.',
    address: 'Str. Alexandru Ioan Cuza, Craiova',
    tags: ['park', 'recreation', 'relaxation', 'central'],
    location: {
      type: 'Point',
      coordinates: [23.7971, 44.3182] // [lng, lat]
    }
  },
  {
    name: 'Museum of Oltenia',
    description: 'Complex museum with archaeology, ethnography, natural sciences and history sections, featuring exhibits from the Oltenia region.',
    address: 'Str. Madona Dudu nr. 14, Craiova',
    tags: ['museum', 'history', 'archaeology', 'cultural', 'ethnography'],
    location: {
      type: 'Point',
      coordinates: [23.7931, 44.3152] // [lng, lat]
    }
  },
  {
    name: 'House of Bania',
    description: 'The oldest civil building in Craiova, built in late 15th century, now housing the ethnographic section of the Museum of Oltenia.',
    address: 'Str. Matei Basarab nr. 16, Craiova',
    tags: ['historic', 'museum', 'medieval', 'cultural'],
    location: {
      type: 'Point',
      coordinates: [23.7949, 44.3207] // [lng, lat]
    }
  },
  {
    name: 'Madona Dudu Church',
    description: 'Beautiful Orthodox church built between 1750-1756, with impressive paintings and architecture.',
    address: 'Str. Madona Dudu, Craiova',
    tags: ['church', 'orthodox', 'religious', 'historic', 'architecture'],
    location: {
      type: 'Point',
      coordinates: [23.7934, 44.3163] // [lng, lat]
    }
  }
];

async function seedBuildings() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // First check if we already have buildings
    const count = await Building.countDocuments();
    console.log(`Current building count: ${count}`);
    
    if (count > 0) {
      console.log('Database already has buildings. Clearing collection before seeding...');
      await Building.deleteMany({});
      console.log('Existing buildings deleted.');
    }
    
    // Insert the buildings
    console.log('Seeding buildings data...');
    const result = await Building.insertMany(buildings);
    console.log(`✅ Successfully added ${result.length} buildings to the database!`);
    
    // List the added buildings
    console.log('\nBuildings added:');
    result.forEach((building, i) => {
      console.log(`${i+1}. ${building.name} [${building.location.coordinates.join(', ')}]`);
    });

    // Create 2dsphere index if it doesn't exist
    console.log('\nEnsuring 2dsphere index on location field...');
    await Building.collection.createIndex({ location: '2dsphere' });
    console.log('Index created or already exists.');

  } catch (err) {
    console.error('❌ Error seeding data:', err);
  } finally {
    console.log('Closing database connection...');
    await mongoose.connection.close();
    process.exit(0);
  }
}

// Run the seed function
seedBuildings();