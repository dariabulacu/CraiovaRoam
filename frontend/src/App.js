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

function friendlyGeolocationError(err) {
  // Map code to friendly message
  switch (err?.code) {
    case 1:
      return "Permission denied. User blocked geolocation.";
    case 2:
      return "Position unavailable. The device couldn't determine location.";
    case 3:
      return "Timeout. The request took too long to get the location.";
    default:
      return err?.message || "Unknown geolocation error";
  }
}

function sendLocationInfoToServer(locationData) {
  fetch('/api/location-info/sendlocationinfo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(locationData)
  })
  .then(response => response.json())
  .then(data => {
    console.log('Location info sent successfully:', data);
  })
  .catch((error) => {
    console.error('Error sending location info:', error);
  });
}

function App() {
  const [position, setPosition] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | requesting | success | error
  const [error, setError] = useState(null);
  const [permissionState, setPermissionState] = useState("unknown");
  const [logs, setLogs] = useState([]);
  const mapRef = useRef();

  const addLog = (msg) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => {
      const next = [`[${time}] ${msg}`, ...prev];
      return next.slice(0, 12); // keep last 12 entries
    });
  };

  // Query permissions API for 'geolocation' if available
  useEffect(() => {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((p) => {
          setPermissionState(p.state);
          addLog(`Permissions API: geolocation state = ${p.state}`);
          p.onchange = () => {
            setPermissionState(p.state);
            addLog(`Permissions API: geolocation changed → ${p.state}`);
          };
        })
        .catch((err) => {
          addLog(`Permissions query failed: ${err?.message || err}`);
        });
    } else {
      addLog("Permissions API not supported in this browser.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateLocation = (opts = { enableHighAccuracy: true }) => {
    setStatus("requesting");
    setError(null);
    addLog("Requesting location...");
    if ("geolocation" in navigator) {
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            addLog(`Got location: ${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`);
            setPosition([latitude, longitude]);
            setAccuracy(accuracy);
            sendLocationInfoToServer({ latitude, longitude, accuracy });
            setStatus("success");

            if (mapRef.current) {
              try {
                mapRef.current.setView([latitude, longitude], 16, {
                  animate: true,
                });
              } catch (e) {
                addLog(`Map setView failed: ${e?.message || e}`);
              }
            }
          },
          (err) => {
            const friendly = friendlyGeolocationError(err);
            const detail = `Error ${err?.code ?? "?"}: ${friendly}`;
            addLog(detail);
            setError({ code: err?.code ?? null, message: friendly });
            setStatus("error");
            // If permission denied, also update permissionState if Permissions API not available
            if (err?.code === 1 && permissionState === "unknown") {
              setPermissionState("denied");
            }
          },
          { enableHighAccuracy: opts.enableHighAccuracy ?? true, timeout: 15000, maximumAge: 5000 }
        );
      } catch (ex) {
        addLog(`Exception calling geolocation: ${ex?.message || ex}`);
        setError({ code: null, message: ex?.message || "Exception requesting geolocation" });
        setStatus("error");
      }
    } else {
      addLog("Geolocation API not available in this browser.");
      setError({ code: null, message: "Geolocation API not available" });
      setStatus("error");
    }
  };

  useEffect(() => {
    // First attempt
    updateLocation();
    // Poll every 30s
    const interval = setInterval(updateLocation, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper to render a readable permission state
  const renderPermission = () => {
    if (permissionState === "granted") return "granted ✅";
    if (permissionState === "denied") return "denied ❌";
    if (permissionState === "prompt") return "prompt (ask user) ⚠️";
    return permissionState;
  };

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      {/* Map or waiting message */}
      {position ? (
        <MapContainer
          center={position}
          zoom={16}
          style={{ height: "100%", width: "100%" }}
          whenCreated={(mapInstance) => {
            mapRef.current = mapInstance;
            addLog("Map initialized");
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={position}>
            <Popup>
              Lat: {position[0].toFixed(5)}, Lon: {position[1].toFixed(5)} <br />
              Accuracy: {accuracy ? `${Math.round(accuracy)} m` : "N/A"}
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
        <h2 style={{ textAlign: "center", marginTop: 32 }}>📡 Getting location...</h2>
      )}

      {/* Debug overlay */}
      <div
        style={{
          position: "absolute",
          right: 12,
          top: 12,
          width: 360,
          maxHeight: "80vh",
          overflow: "auto",
          background: "rgba(255,255,255,0.95)",
          border: "1px solid rgba(0,0,0,0.08)",
          borderRadius: 8,
          padding: 12,
          boxShadow: "0 6px 18px rgba(0,0,0,0.12)",
          fontFamily: "system-ui,Segoe UI,Roboto,Helvetica,Arial",
          fontSize: 13,
          zIndex: 9999,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <strong style={{ fontSize: 14 }}>Debug · Geolocation</strong>
          <div>
            <button
              onClick={() => {
                addLog("Manual retry pressed");
                updateLocation();
              }}
              style={{
                marginRight: 8,
                padding: "6px 8px",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Retry
            </button>
            <button
              onClick={() => {
                setLogs([]);
                addLog("Cleared logs");
              }}
              style={{
                padding: "6px 8px",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Clear
            </button>
          </div>
        </div>

        <div style={{ marginBottom: 8 }}>
          <div><strong>Status:</strong> {status}</div>
          <div><strong>Permission:</strong> {renderPermission()}</div>
          <div>
            <strong>Last position:</strong>{" "}
            {position ? `${position[0].toFixed(6)}, ${position[1].toFixed(6)}` : "n/a"}
          </div>
          <div><strong>Accuracy:</strong> {accuracy ? `${Math.round(accuracy)} m` : "n/a"}</div>
          <div style={{ color: error ? "crimson" : "inherit", marginTop: 6 }}>
            <strong>Error:</strong> {error ? `${error.message} ${error.code ? `(code ${error.code})` : ""}` : "none"}
          </div>
        </div>

        <div style={{ borderTop: "1px solid #eee", paddingTop: 8 }}>
          <strong>Event log</strong>
          <div style={{ marginTop: 6, maxHeight: 240, overflow: "auto", fontSize: 12 }}>
            {logs.length === 0 ? (
              <div style={{ color: "#666" }}>No events yet</div>
            ) : (
              <ul style={{ listStyle: "none", paddingLeft: 6, margin: 0 }}>
                {logs.map((l, i) => (
                  <li key={i} style={{ padding: "4px 0", borderBottom: "1px dashed #f0f0f0" }}>
                    <code style={{ whiteSpace: "pre-wrap" }}>{l}</code>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div style={{ marginTop: 8, fontSize: 12, color: "#444" }}>
          Notes:
          <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>
            <li>Geolocation requires HTTPS or localhost to work in most browsers.</li>
            <li>Check your browser's site permissions if "Permission denied" appears.</li>
            <li>Open DevTools console for raw browser errors if needed.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default App;