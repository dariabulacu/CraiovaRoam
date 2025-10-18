import React, { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

function App() {
  const [position, setPosition] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const mapRef = useRef();

  useEffect(() => {
    const updateLocation = () => {
      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            console.log("📍 New location:", { latitude, longitude, accuracy }); // DEBUG
            setPosition([latitude, longitude]);
            setAccuracy(accuracy);

            if (mapRef.current) {
              mapRef.current.setView([latitude, longitude], 16, {
                animate: true,
              });
            }
          },
          (err) => console.error("❌ Location error:", err),
          { enableHighAccuracy: true }
        );
      } else {
        console.warn("⚠️ Geolocation not available in this browser.");
      }
    };

    updateLocation(); // first run
    const interval = setInterval(updateLocation, 30000); // every 30s
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ height: "100vh", width: "100%" }}>
      {position ? (
        <MapContainer
          center={position} // Start directly at first location
          zoom={16}
          style={{ height: "100%", width: "100%" }}
          whenCreated={(mapInstance) => {
            mapRef.current = mapInstance;
            console.log("🗺️ Map initialized"); // DEBUG
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={position}>
            <Popup>
              Lat: {position[0].toFixed(5)}, Lon: {position[1].toFixed(5)} <br />
              Accuracy: {accuracy ? `${accuracy}m` : "N/A"}
            </Popup>
          </Marker>

          {accuracy && (
            <Circle
              center={position}
              radius={accuracy}
              pathOptions={{ color: "blue", fillOpacity: 0.1 }}
            />
          )}
        </MapContainer>
      ) : (
        <h2 style={{ textAlign: "center" }}>📡 Getting location...</h2>
      )}
    </div>
  );
}

export default App;
