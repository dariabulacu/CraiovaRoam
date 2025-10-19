import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function parseLocations() {
    try {
        // Read the JSON file
        const jsonPath = path.join(__dirname, '../../frontend/locations.json');
        const data = await fs.readFile(jsonPath, 'utf8');
        const locationsData = JSON.parse(data);

        // Extract coordinates
        const coordinates = locationsData.craiova_attractions
            .filter(location => location.googleMapsLocation) // Filter out any entries without coordinates
            .map(location => {
                const [lat, lng] = location.googleMapsLocation.split(',').map(coord => parseFloat(coord.trim()));
                return [lat, lng];
            });

        console.log('Coordinates array:');
        console.log(coordinates);
        
        // Write to a new file
        const outputPath = path.join(__dirname, 'coordinates.json');
        await fs.writeFile(outputPath, JSON.stringify(coordinates, null, 2));
        console.log(`\nCoordinates saved to ${outputPath}`);
        
        return coordinates;
    } catch (error) {
        console.error('Error parsing locations:', error);
    }
}

// Run the parser
parseLocations();