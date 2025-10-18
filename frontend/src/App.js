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
  const watchIdRef = useRef(null);
  const [following, setFollowing] = useState(true); // follow user movements
  const [heading, setHeading] = useState(null);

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
    // Start continuous tracking with watchPosition so the map can follow the user
    if ("geolocation" in navigator) {
      try {
        setStatus("requesting");
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            const { latitude, longitude, accuracy, heading: hdg } = pos.coords;
            addLog(`Watch: ${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`);
            const latLon = [latitude, longitude];
            setPosition(latLon);
            setAccuracy(accuracy);
            if (typeof hdg === "number" && !Number.isNaN(hdg)) {
              setHeading(hdg);
            }
            sendLocationInfoToServer({ latitude, longitude, accuracy });
            setStatus("success");

            if (mapRef.current && following) {
              try {
                // If heading is available, compute a lookahead point so the map faces the heading
                if (typeof hdg === "number" && !Number.isNaN(hdg)) {
                  // look 40 meters ahead by default
                  const lookahead = computeDestination(latLon, hdg, 40);
                  mapRef.current.setView(lookahead, 16, { animate: true });
                } else {
                  mapRef.current.setView(latLon, 16, { animate: true });
                }
              } catch (e) {
                addLog(`Map setView failed: ${e?.message || e}`);
              }
            }
          },
          (err) => {
            const friendly = friendlyGeolocationError(err);
            const detail = `Watch error ${err?.code ?? "?"}: ${friendly}`;
            addLog(detail);
            setError({ code: err?.code ?? null, message: friendly });
            setStatus("error");
            if (err?.code === 1 && permissionState === "unknown") {
              setPermissionState("denied");
            }
          },
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 }
        );
      } catch (ex) {
        addLog(`Exception starting watchPosition: ${ex?.message || ex}`);
        setError({ code: null, message: ex?.message || "Exception starting watchPosition" });
        setStatus("error");
      }
    } else {
      addLog("Geolocation API not available in this browser.");
      setError({ code: null, message: "Geolocation API not available" });
      setStatus("error");
    }

    return () => {
      if (watchIdRef.current != null && navigator.geolocation && navigator.geolocation.clearWatch) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper to render a readable permission state
  const renderPermission = () => {
    if (permissionState === "granted") return "granted ✅";
    if (permissionState === "denied") return "denied ❌";
    if (permissionState === "prompt") return "prompt (ask user) ⚠️";
    return permissionState;
  };

  // Toggle follow mode (map recenters automatically while following)
  const toggleFollowing = () => {
    setFollowing((prev) => {
      const next = !prev;
      addLog(next ? "Following enabled" : "Following disabled");
      // if enabling follow immediately recenter
      if (next && position && mapRef.current) {
        try {
          mapRef.current.setView(position, 16, { animate: true });
        } catch (e) {
          addLog(`Map setView failed: ${e?.message || e}`);
        }
      }
      return next;
    });
  };

  const recenter = () => {
    if (position && mapRef.current) {
      try {
        mapRef.current.setView(position, 16, { animate: true });
        setFollowing(true);
        addLog("Recenter pressed, following enabled");
      } catch (e) {
        addLog(`Map setView failed: ${e?.message || e}`);
      }
    } else {
      addLog("Recenter pressed but no position available");
    }
  };

  // If the user interacts with the map (drags, zooms), stop following
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onMoveStart = () => {
      // only stop following if it was previously enabled
      setFollowing((prev) => {
        if (prev) addLog("User moved map → following disabled");
        return false;
      });
    };
    map.on("movestart", onMoveStart);
    return () => {
      map.off("movestart", onMoveStart);
    };
  }, [mapRef.current]);

  // Optional polling: call getCurrentPosition every 30s when polling is enabled
  // compute destination point (lat/lon) given start, bearing (deg) and distance (meters)
  const computeDestination = (latLon, bearingDeg, distanceM) => {
    const R = 6371000; // earth radius in meters
    const [lat, lon] = latLon;
    const bearing = (bearingDeg * Math.PI) / 180;
    const φ1 = (lat * Math.PI) / 180;
    const λ1 = (lon * Math.PI) / 180;
    const δ = distanceM / R;
    const sinφ2 = Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(bearing);
    const φ2 = Math.asin(sinφ2);
    const y = Math.sin(bearing) * Math.sin(δ) * Math.cos(φ1);
    const x = Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2);
    const λ2 = λ1 + Math.atan2(y, x);
    const lat2 = (φ2 * 180) / Math.PI;
    const lon2 = ((λ2 * 180) / Math.PI + 540) % 360 - 180; // normalize
    return [lat2, lon2];
  };

  // build a small, rounded user icon that can rotate with heading
  const userIcon = position
    ? L.divIcon({
        html: `<div style="width:36px;height:36px;border-radius:18px;background:#ff5a5f;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,0.18);transform:rotate(${heading ?? 0}deg);">
                  <svg width=14 height=14 viewBox=\"0 0 24 24\" fill=\"white\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M12 2L15 12L12 10L9 12L12 2Z\"/></svg>
               </div>`,
        className: "",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      })
    : null;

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

          <Marker position={position} icon={userIcon}>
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

      {/* Compact mobile HUD */}
      <div
        style={{
          position: "absolute",
          left: 12,
          top: 12,
          minWidth: 120,
          background: "rgba(255,255,255,0.95)",
          border: "1px solid rgba(0,0,0,0.06)",
          borderRadius: 10,
          padding: "8px 10px",
          boxShadow: "0 6px 18px rgba(0,0,0,0.12)",
          fontFamily: "system-ui,Segoe UI,Roboto,Helvetica,Arial",
          fontSize: 13,
          zIndex: 9999,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 5, background: status === "success" ? "#33c37d" : status === "requesting" ? "#f5a623" : "#ccc" }} />
            <div style={{ fontWeight: 600 }}>{status}</div>
          </div>

          {/* Compass */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 40, height: 40, borderRadius: 8, background: "white", display: "flex", alignItems: "center", justifyContent: "center", border: '1px solid rgba(0,0,0,0.08)', boxShadow: '0 2px 6px rgba(0,0,0,0.06)' }} aria-hidden>
              <div style={{ transform: `rotate(${heading ?? 0}deg)`, transition: "transform 220ms linear" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" fill="#fff" stroke="#ddd" />
                  {/* Needle: top half red, bottom half gray */}
                  <path d="M12 4 L14 12 L12 10 L10 12 Z" fill="#ff5a5f" />
                  <path d="M12 20 L14 12 L12 14 L10 12 Z" fill="#bbb" />
                  {/* Small N label */}
                  <text x="12" y="6.5" textAnchor="middle" fontSize="6" fill="#333" fontFamily="sans-serif">N</text>
                </svg>
              </div>
            </div>
            <div style={{ fontSize: 12, color: heading == null ? '#888' : '#111', minWidth: 36, textAlign: 'right' }}>{heading == null ? '—' : `${Math.round(heading)}°`}</div>
          </div>
        </div>
        <div style={{ marginTop: 6, color: "#444" }}>
          <div style={{ fontSize: 12 }}>Perm: {renderPermission()}</div>
          <div style={{ fontSize: 12 }}>Acc: {accuracy ? `${Math.round(accuracy)} m` : "n/a"}</div>
        </div>
        <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
          <button
            onClick={toggleFollowing}
            style={{
              flex: 1,
              padding: "8px 10px",
              borderRadius: 8,
              background: following ? "#007aff" : "#eee",
              color: following ? "white" : "#222",
              border: "none",
              fontWeight: 600,
            }}
          >
            {following ? "Following" : "Follow"}
          </button>
          <button
            onClick={recenter}
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              background: "white",
              border: "1px solid #ddd",
              fontWeight: 600,
            }}
          >
            Recenter
          </button>
        </div>
        {/* spacer for additional controls if needed */}
        <div style={{ marginTop: 8, display: "flex", justifyContent: "center" }}>
          <button
            onClick={() => {
              setLogs([]);
              addLog("Cleared logs");
            }}
            style={{
              padding: "6px 8px",
              borderRadius: 8,
              background: "#fff",
              border: "1px solid #eee",
              fontSize: 12,
            }}
          >
            Clear logs
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;