import LocationCard from './components/LocationCard';
import LocationDetailsCard from './components/LocationDetailsCard';
import React, { useEffect, useState, useRef } from "react";
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import navigationIcon from './assets/Navigation-04.svg';
import CategorySelector from './components/CategorySelector';
import { resetCategoryPrefs, saveCategoryPrefs } from './utils/categoryPrefs';

// (Leaflet removed) Mapbox GL will be used instead when a token is provided.

class Queue {
  constructor() {
    this.items = [];
  }
  enqueue(item) {
    this.items.push(item); // Add to end
  }
  dequeue() {
    return this.items.shift(); // Remove from front
  }
  peek() {
    return this.items[0];
  }
  isEmpty() {
    return this.items.length === 0;
  }
  size() {
    return this.items.length;
  }
  contains(item) {
    return this.items.some(q => q.id === item.id);
  }
}

let mainQueue = new Queue();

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

function addDistancesToLocations(userLat, userLon, locationsClose) {
  function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth radius in meters
    const toRad = deg => deg * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  return locationsClose.map(loc => ({
    ...loc,
    distance: haversineDistance(userLat, userLon, loc.latitude, loc.longitude)
  }));
}



function App() {
  // Category selection state


  // Reset category preferences on each load
  useEffect(() => {
    resetCategoryPrefs();
  }, []);

  const handleCategorySelection = (categories) => {
    setSelectedCategories(categories);
    sessionStorage.setItem('selectedCategories', JSON.stringify(categories));
    saveCategoryPrefs(categories);
    setShowCategorySelector(false);
    console.log('User selected categories:', categories);

    // Send only preferences (categories) to backend
    fetch('/api/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categories })
    })
      .then((r) => r.json())
      .then((resp) => {
        console.log('Posted preferences:', resp);
        
        // Now get AI recommendations
        console.log('🤖 Requesting AI recommendations...');
        return fetch('/api/recommendations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ categories, count: 8 })
        });
      })
      .then((r) => r.json())
      .then((recommendations) => {
        console.log('✅ Received AI recommendations:', recommendations);
      })
      .catch((e) => console.error('Failed to get recommendations:', e));
  };

  // --- Marker lifecycle logs state ---
  const [markerLogs, setMarkerLogs] = React.useState([]);
  // Helper to add a log
  const addMarkerLog = React.useCallback((msg) => {
    setMarkerLogs(logs => [
      `${new Date().toLocaleTimeString()} ${msg}`,
      ...logs.slice(0, 19)
    ]);
  }, []);
  // Ref to pass log function to updateMapIndicator
  const addMarkerLogRef = React.useRef(addMarkerLog);
  React.useEffect(() => { addMarkerLogRef.current = addMarkerLog; }, [addMarkerLog]);
  const [position, setPosition] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | requesting | success | error
  const [, setError] = useState(null);
  const [permissionState, setPermissionState] = useState("unknown");
  const [, setLogs] = useState([]);
  const mapRef = useRef();
  const watchIdRef = useRef(null);
  const [following, setFollowing] = useState(true); // follow user movements
  const [heading, setHeading] = useState(null);
  const mapContainerRef = useRef(null); // for Mapbox map container
  const mapboxMarkerRef = useRef(null);
  const mapOrientedRef = useRef(false); // whether we've rotated the map to follow compass
  const smoothedHeadingRef = useRef(null); // smoothed heading for rotation
  const headingSamplesRef = useRef([]); // for smoothing compass data
  const lastDisplayedHeadingRef = useRef(null); // last heading shown in UI (for 10° threshold)
  const [, setQueueVersion] = useState(0);

  const [locationsClose, setLocationsClose] = React.useState([]);

  const [showCategorySelector, setShowCategorySelector] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState([]);

  function sendLocationInfoToServer(locationData) {
    const stored = sessionStorage.getItem('selectedCategories');
    const arr = stored ? JSON.parse(stored) : [];
    const payload = {
      ...locationData,
      arr, // or selectedCategories: selectedCategories
    };
    const jsonString = JSON.stringify(payload);
    
  fetch('/api/location', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: jsonString
  })
  .then(response => response.json())
  .then(data => {
    console.log('Location info sent successfully:', data);
    if (data.success && Array.isArray(data.data)) {
      setLocationsClose(data.data);
      for (const loc of data.data) {
        if (!mainQueue.contains(loc)){
          mainQueue.enqueue(loc);
          
        }
      }
    }
  })
  .catch((error) => {
    console.error('Error sending location info:', error);
  });
}


  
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

  // Intentionally no separate getCurrentPosition helper; watchPosition keeps the map updated.

  // Run a one-time getCurrentPosition on mount to establish an initial position (same algorithm as the original)
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          console.debug('Initial getCurrentPosition coords', { latitude, longitude, accuracy });
          addLog(`Initial getCurrentPosition: ${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`);
          let latLon = [latitude, longitude];
          latLon = correctPossibleSwap(latLon);
          setPosition(latLon);
          setAccuracy(accuracy);
          sendLocationInfoToServer({ latitude, longitude, accuracy });
          setStatus('success');
          // update indicator immediately
          try {
            updateMapIndicator(latLon, accuracy, heading);
            if (mapRef.current && mapRef.current.setView) {
              // Use higher initial zoom (18) for first position
              mapRef.current.setView(latLon, 16, { animate: true });
            }
          } catch (e) {}
        },
        (err) => {
          const friendly = friendlyGeolocationError(err);
          addLog(`Initial geolocation error: ${friendly}`);
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
      );
    } catch (ex) {
      addLog(`Exception calling initial getCurrentPosition: ${ex?.message || ex}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Start continuous tracking with watchPosition so the map can follow the user
    if ("geolocation" in navigator) {
      try {
        setStatus("requesting");
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
              const { latitude, longitude, accuracy, heading: hdg } = pos.coords;
              console.debug('watchPosition coords', { latitude, longitude, accuracy, heading: hdg });
              addLog(`Watch: ${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`);
              let latLon = [latitude, longitude];
              latLon = correctPossibleSwap(latLon);
              setPosition(latLon);
              setAccuracy(accuracy);
              if (typeof hdg === "number" && !Number.isNaN(hdg)) {
                setHeading(hdg);
                // Don't use GPS heading for rotation - compass only
              }
              sendLocationInfoToServer({ latitude, longitude, accuracy });
              setStatus("success");

              // Update the map indicator immediately with the new coords
              try {
                updateMapIndicator(latLon, accuracy, hdg);
              } catch (e) {}

              if (mapRef.current && following) {
                try {
                  // Center directly on position (no lookahead offset)
                  mapRef.current.setView(latLon, null, { animate: true });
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

  // Device Orientation API for real-time compass heading (works even when stationary)
  useEffect(() => {
    let orientationHandler = null;

    const startOrientation = () => {
      orientationHandler = (event) => {
        // Get compass heading from device orientation
        let compassHeading = null;
        
        if (event.webkitCompassHeading !== undefined) {
          // iOS provides webkitCompassHeading (0-360, 0 = North)
          compassHeading = event.webkitCompassHeading;
        } else if (event.alpha !== null) {
          // Android uses alpha (0-360, 0 = North when device is flat)
          compassHeading = 360 - event.alpha;
        }

        if (compassHeading !== null && !isNaN(compassHeading)) {
          // Don't set heading directly - let rotateMapToCompass handle it with smoothing
          try {
            // Use compass-only rotation (handles smoothing and 10° threshold internally)
            rotateMapToCompass(compassHeading);
          } catch (e) {
            console.error('Error handling compass heading:', e);
          }
        }
      };

      // Request permission for iOS 13+
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission()
          .then(response => {
            if (response === 'granted') {
              window.addEventListener('deviceorientation', orientationHandler, true);
              addLog('Compass orientation enabled (iOS)');
            } else {
              addLog('Compass permission denied');
            }
          })
          .catch(err => {
            addLog(`Compass permission error: ${err.message}`);
          });
      } else if (window.DeviceOrientationEvent) {
        // Android or older iOS
        window.addEventListener('deviceorientationabsolute', orientationHandler, true);
        window.addEventListener('deviceorientation', orientationHandler, true);
        addLog('Compass orientation enabled');
      } else {
        addLog('Device orientation not supported');
      }
    };

    startOrientation();

    return () => {
      if (orientationHandler) {
        window.removeEventListener('deviceorientation', orientationHandler, true);
        window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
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
      // if enabling follow immediately recenter (preserve zoom)
      if (next && position && mapRef.current) {
        try {
          mapRef.current.setView(position, null, { animate: true });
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
        // Recenter preserves zoom level
        mapRef.current.setView(position, null, { animate: true });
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
  // Attach movestart in the specific map init paths (leaflet whenCreated, mapbox onLoad).
  const onMoveStart = () => {
    setFollowing((prev) => {
      if (prev) addLog("User moved map → following disabled");
      return false;
    });
  };

  // cleanup on unmount: remove movestart handler if present (remove all handlers for event)
  useEffect(() => {
    return () => {
      const map = mapRef.current;
      if (map && map.off) {
        try {
          // call off with only event name to remove all handlers for that event
          map.off('movestart');
        } catch (e) {}
      }
    };
  }, []);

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

  // Haversine distance (meters) between two [lat, lon]
  const haversineDistance = (a, b) => {
    if (!a || !b) return Infinity;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371000;
    const [lat1, lon1] = a;
    const [lat2, lon2] = b;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const rLat1 = toRad(lat1);
    const rLat2 = toRad(lat2);
    const sinDLat = Math.sin(dLat / 2);
    const sinDLon = Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(sinDLat * sinDLat + Math.cos(rLat1) * Math.cos(rLat2) * sinDLon * sinDLon), Math.sqrt(1 - (sinDLat * sinDLat + Math.cos(rLat1) * Math.cos(rLat2) * sinDLon * sinDLon)));
    return R * c;
  };

  

  // Detect if lat/lon are swapped by comparing distances
  const correctPossibleSwap = (newLatLon) => {
    // If we have no previous position, can't detect
    if (!position) return newLatLon;
    const prev = position; // [lat, lon]
    const direct = haversineDistance(prev, newLatLon);
    const swapped = haversineDistance(prev, [newLatLon[1], newLatLon[0]]);
    // If direct distance is huge (>200km) but swapped is small (<50km), assume swap
    if (direct > 200000 && swapped < 50000) {
      addLog(`Detected swapped coords; correcting order`);
      return [newLatLon[1], newLatLon[0]];
    }
    return newLatLon;
  };

  // Leaflet user icon removed; Mapbox marker DOM element is used for Mapbox maps.

  // Create a DOM element for a Mapbox marker with the same appearance
  const createMarkerElement = (headingDeg) => {
    const el = document.createElement('div');
    // Custom navigation arrow marker (points up when rotation is 0)
    el.style.width = '48px';
    el.style.height = '48px';
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.filter = 'drop-shadow(0 4px 8px rgba(0,0,0,0.25))';
    el.style.transform = mapOrientedRef.current ? 'rotate(0deg)' : `rotate(${headingDeg ?? 0}deg)`;
    el.innerHTML = `<img src="${navigationIcon}" alt="navigation" style="width: 100%; height: 100%;" />`;
    return el;
  };

  // Smoothed compass rotation handler with exponential moving average
  const rotateMapToCompass = (compassHeading) => {
    if (typeof compassHeading !== 'number' || Number.isNaN(compassHeading)) return;
    
    // Smooth the heading using exponential moving average with longer window
    const now = Date.now();
    const samples = headingSamplesRef.current;
    
    // Keep last 1000ms of samples for more aggressive smoothing
    samples.push({ t: now, hdg: compassHeading });
    while (samples.length && now - samples[0].t > 1000) samples.shift();
    
    // Calculate circular mean for compass data (handles 0°/360° wraparound)
    let sumX = 0, sumY = 0;
    for (const s of samples) {
      const rad = (s.hdg * Math.PI) / 180;
      sumX += Math.cos(rad);
      sumY += Math.sin(rad);
    }
    const avgRad = Math.atan2(sumY / samples.length, sumX / samples.length);
    let smoothedHeading = (avgRad * 180 / Math.PI);
    if (smoothedHeading < 0) smoothedHeading += 360;
    
    // Apply exponential smoothing with previous value for extra smoothness
    if (smoothedHeadingRef.current !== null) {
      const alpha = 0.15; // Lower smoothing factor = much smoother (was 0.3)
      // Handle wraparound for circular averaging
      let diff = smoothedHeading - smoothedHeadingRef.current;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      smoothedHeading = smoothedHeadingRef.current + alpha * diff;
      if (smoothedHeading < 0) smoothedHeading += 360;
      if (smoothedHeading >= 360) smoothedHeading -= 360;
    }
    smoothedHeadingRef.current = smoothedHeading;
    
    // Only update UI heading if difference is >= 10 degrees
    if (lastDisplayedHeadingRef.current === null) {
      setHeading(Math.round(smoothedHeading));
      lastDisplayedHeadingRef.current = smoothedHeading;
    } else {
      let headingDiff = Math.abs(((smoothedHeading - lastDisplayedHeadingRef.current + 540) % 360) - 180);
      if (headingDiff >= 10) {
        setHeading(Math.round(smoothedHeading));
        lastDisplayedHeadingRef.current = smoothedHeading;
      }
    }
    
    // Only rotate map when following is enabled
    if (!following || !mapRef.current || mapRef.current.type !== 'mapbox') {
      // not following -> just rotate the marker
      mapOrientedRef.current = false;
      if (mapboxMarkerRef.current && mapboxMarkerRef.current.getElement) {
        const el = mapboxMarkerRef.current.getElement();
        if (el) el.style.transform = `rotate(${smoothedHeading}deg)`;
      }
      return;
    }

    // When following, rotate the map to match smoothed compass
    try {
      const mb = mapRef.current.instance;
      if (mb && mb.getBearing) {
        const currentBearing = mb.getBearing();
        // Only update if change is significant (>8°) to prevent jitter
        const diff = Math.abs(((smoothedHeading - currentBearing + 540) % 360) - 180);
        if (diff > 8) {
          if (mb.rotateTo) {
            mb.rotateTo(smoothedHeading, { duration: 800 }); // Even longer duration for smoother rotation
          } else if (mb.easeTo) {
            mb.easeTo({ bearing: smoothedHeading, duration: 800 });
          }
        }
      }
      mapOrientedRef.current = true;
      // when map is oriented, keep marker pointing up
      if (mapboxMarkerRef.current && mapboxMarkerRef.current.getElement) {
        const el = mapboxMarkerRef.current.getElement();
        if (el) el.style.transform = 'rotate(0deg)';
      }
    } catch (e) {
      // ignore rotation errors
    }
  };

  const MAPBOX_TOKEN = process.env.REACT_APP_MAPBOX_TOKEN || window?.__env?.REACT_APP_MAPBOX_TOKEN || null;

  // Coordinate helpers to avoid accidental lat/lon swap
  const toLngLat = (latLon) => {
    // input: [lat, lon] => output: [lon, lat]
    if (!latLon || latLon.length < 2) return latLon;
    return [latLon[1], latLon[0]];
  };

  // helper: create a GeoJSON polygon approximating a circle around center (lat,lon)
  // const createAccuracyPolygon = (center, radiusMeters, points = 48) => {
  //   if (!center || !radiusMeters) return null;
  //   const coords = [];
  //   for (let i = 0; i < points; i++) {
  //     const bearing = (i * 360) / points;
  //     const p = computeDestination(center, bearing, radiusMeters);
  //     coords.push([p[1], p[0]]); // geojson is [lon, lat]
  //   }
  //   // close ring
  //   coords.push(coords[0]);
  //   return {
  //     type: 'Feature',
  //     geometry: {
  //       type: 'Polygon',
  //       coordinates: [coords],
  //     },
  //     properties: {},
  //   };
  // };

  // Update the map indicator (blue dot marker as layer + accuracy polygon) on Mapbox maps
  const updateMapIndicator = (pos, acc, hdg) => {
    if (!MAPBOX_TOKEN) return;
    const wrapper = mapRef.current;
    if (!wrapper || wrapper.type !== 'mapbox') return;
    const mb = wrapper.instance;

    if (!pos) return;
    const lngLat = [pos[1], pos[0]];

    // Update user location layer (map-based, sticks to coordinates)
    const userLocationSource = mb.getSource('user-location');
    if (userLocationSource) {
      try {
        userLocationSource.setData({
          type: 'FeatureCollection',
          features: [{
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: lngLat
            },
            properties: {
              bearing: hdg ?? 0
            }
          }]
        });
      } catch (e) {}
    }

    // Update accuracy polygon
    // if (acc) {
    //   // Cap accuracy radius for a smaller, subtler circle
    //   const cappedAccuracy = Math.min(acc, 12);
    //   const poly = createAccuracyPolygon(pos, cappedAccuracy, 64);
    //   const src = mb.getSource('accuracy');
    //   if (src) {
    //     try {
    //       src.setData({ type: 'FeatureCollection', features: [poly] });
    //     } catch (e) {}
    //   }
    // } else {
    //   const src = mb.getSource('accuracy');
    //   if (src) src.setData({ type: 'FeatureCollection', features: [] });
    // }
  };

  // Public helper to show the user indicator and optionally recenter the map
  const showUserIndicator = (opts = { recenter: true }) => {
    if (!position) return;
    updateMapIndicator(position, accuracy, heading);
    if (opts.recenter && mapRef.current) {
      try {
        // Preserve zoom when showing user indicator
        mapRef.current.setView(position, null, { animate: true });
      } catch (e) {}
    }
  };

  // Initialize Mapbox map when token and container are available
  useEffect(() => {
    if (!MAPBOX_TOKEN) return undefined;
    if (!mapContainerRef.current) return undefined;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    const mb = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v11',
      center: position ? toLngLat(position) : [23.316, 44.33],
      zoom: 18, // Higher initial zoom level
      attributionControl: false,
      touchZoomRotate: true, // Enable pinch zoom and rotation
      dragPan: true,         // Enable drag to pan
    });

    mb.touchZoomRotate.enable();
    mb.dragPan.enable();

    const wrapper = {
      type: 'mapbox',
      instance: mb,
      setView: (latLon, zoom, opts) => {
        try {
          mb.easeTo({ center: toLngLat(latLon), zoom: zoom ?? mb.getZoom(), duration: opts?.animate ? 500 : 0 });
        } catch (e) {
          /* ignore */
        }
      },
      on: (ev, fn) => mb.on(ev, fn),
      off: (ev, fn) => mb.off(ev, fn),
    };

    const onLoad = () => {
      mapRef.current = wrapper;
      addLog('Mapbox map initialized');
      try {
        mb.on('movestart', onMoveStart);
      } catch (e) {}

      // Add accuracy polygon source/layer
      mb.addSource('accuracy', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      mb.addLayer({
        id: 'accuracy-fill',
        type: 'fill',
        source: 'accuracy',
        paint: { 'fill-color': 'rgba(0, 136, 255, 0.08)', 'fill-outline-color': 'rgba(0, 136, 255, 0.22)' },
      });

      // Add custom user position marker as a map image (sticks to coordinates)
      const size = 80;
      const userMarkerImage = {
        width: size,
        height: size,
        data: new Uint8Array(size * size * 4),
        onAdd: function() {
          const canvas = document.createElement('canvas');
          canvas.width = this.width;
          canvas.height = this.height;
          this.context = canvas.getContext('2d');
        },
        render: function() {
          const ctx = this.context;
          const center = size / 2;
          const t = (performance.now() % 2000) / 2000;
          const s = Math.sin(2 * Math.PI * t);
          const p = (s + 1) / 2;
          ctx.clearRect(0, 0, size, size);
          // Pulsing outer ring
          const pulseRadius = 20 + 6 * s;
          const pulseOpacity = 0.25 + 0.25 * p;
          ctx.beginPath();
          ctx.arc(center, center, pulseRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(0, 200, 255, ${pulseOpacity})`;
          ctx.fill();
          // Main gradient circle
          const gradient = ctx.createRadialGradient(center, center, 0, center, center, 12);
          gradient.addColorStop(0, '#00d4ff');
          gradient.addColorStop(1, '#0066ff');
          ctx.shadowBlur = 8;
          ctx.shadowColor = 'rgba(0, 136, 255, 0.6)';
          ctx.beginPath();
          ctx.arc(center, center, 12, 0, Math.PI * 2);
          ctx.fillStyle = gradient;
          ctx.fill();
          ctx.shadowBlur = 0;
          // White center dot
          ctx.beginPath();
          ctx.arc(center, center, 5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.fill();
          // Direction arrow (pointing up)
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.beginPath();
          ctx.moveTo(center, center - 16);
          ctx.lineTo(center + 4, center - 8);
          ctx.lineTo(center, center - 10);
          ctx.lineTo(center - 4, center - 8);
          ctx.closePath();
          ctx.fill();
          this.data = ctx.getImageData(0, 0, this.width, this.height).data;
          mb.triggerRepaint();
          return true;
        }
      };
      mb.addImage('user-marker', userMarkerImage, { pixelRatio: 2 });
      mb.addSource('user-location', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: []
        }
      });
      mb.addLayer({
        id: 'user-location-layer',
        type: 'symbol',
        source: 'user-location',
        layout: {
          'icon-image': 'user-marker',
          'icon-size': 2.0,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map'
        }
      });
      // If we already have a position when the map loads, update the indicator and center
      try {
        if (position) {
          updateMapIndicator(position, accuracy, heading);
          mb.easeTo({ center: toLngLat(position), zoom: 18 });
        }
      } catch (e) {}
    };
    mb.on('load', onLoad);
    return () => {
      try {
        mb.remove();
      } catch (e) {}
      if (mapRef.current && mapRef.current.type === 'mapbox') mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [MAPBOX_TOKEN, mapContainerRef.current]);

  // Update mapbox marker and accuracy polygon when position/accuracy/heading change
  useEffect(() => {
    if (!MAPBOX_TOKEN) return;
    const wrapper = mapRef.current;
    if (!wrapper || wrapper.type !== 'mapbox') return;
    const mb = wrapper.instance;

    // Only update accuracy polygon here - marker is updated by updateMapIndicator
    if (position && Array.isArray(position) && position.length >= 2) {
      // Validate coordinates
      if (typeof position[0] !== 'number' || typeof position[1] !== 'number') return;
      if (isNaN(position[0]) || isNaN(position[1])) return;
      if (position[0] === 0 && position[1] === 0) return; // Ignore [0,0] coordinates
      
      // Update accuracy polygon only
      // if (accuracy) {
      //   // const poly = createAccuracyPolygon(position, accuracy, 64);
      //   const src = mb.getSource('accuracy');
      //   if (src) {
      //     try {
      //       src.setData({ type: 'FeatureCollection', features: [poly] });
      //     } catch (e) {}
      //   }
      // } else {
      //   const src = mb.getSource('accuracy');
      //   if (src) src.setData({ type: 'FeatureCollection', features: [] });
      // }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position, accuracy]);
  // Bottom sheet state and drag handlers
  const COLLAPSED_HEIGHT_PX = 84; // when sheet is collapsed
  const EXPANDED_VH = 70; // percent of viewport the sheet should cover when open
  const [sheetHeight, setSheetHeight] = useState(COLLAPSED_HEIGHT_PX);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const sheetRef = useRef(null);
  const dragStartYRef = useRef(0);
  const startHeightRef = useRef(COLLAPSED_HEIGHT_PX);

  // compute expanded px on demand (handles resizes)
  const getExpandedPx = () => Math.round((window?.innerHeight || 800) * (EXPANDED_VH / 100));

  useEffect(() => {
    const onResize = () => {
      if (sheetOpen) setSheetHeight(getExpandedPx());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [sheetOpen]);

  const openSheet = React.useCallback((animate = true) => {
    setSheetOpen(true);
    setSheetHeight(getExpandedPx());
    if (!animate) {
      setTimeout(() => {}, 0);
    }
  }, []);

  const closeSheet = React.useCallback(() => {
    setSheetOpen(false);
    setSheetHeight(COLLAPSED_HEIGHT_PX);
  }, []);

  const toggleSheet = React.useCallback(() => (sheetOpen ? closeSheet() : openSheet()), [sheetOpen, closeSheet, openSheet]);

  const onDragStart = React.useCallback((clientY) => {
    setIsDragging(true);
    dragStartYRef.current = clientY;
    startHeightRef.current = sheetHeight;
  }, [sheetHeight]);

  const onDragMove = React.useCallback((clientY) => {
    // note: allow move even if isDragging is not set yet to improve responsiveness
    if (!dragStartYRef.current) return;
    const delta = dragStartYRef.current - clientY; // drag up => positive
    const expandedPx = getExpandedPx();
    let next = Math.round(startHeightRef.current + delta);
    if (next < COLLAPSED_HEIGHT_PX) next = COLLAPSED_HEIGHT_PX;
    if (next > expandedPx) next = expandedPx;
    setSheetHeight(next);
  }, []);

  const onDragEnd = React.useCallback((clientY) => {
    // if we weren't dragging there's nothing to end
    if (!dragStartYRef.current) return;
    setIsDragging(false);
    const delta = dragStartYRef.current - clientY;
    const expandedPx = getExpandedPx();
    const midpoint = (expandedPx + COLLAPSED_HEIGHT_PX) / 2;
    const finalHeight = Math.round(startHeightRef.current + delta);
    // reset drag start
    dragStartYRef.current = 0;
    if (finalHeight > midpoint) {
      openSheet();
    } else {
      closeSheet();
    }
  }, [openSheet, closeSheet]);

  // mouse handlers for desktop drag support
  useEffect(() => {
    const onMouseMove = (ev) => {
      if (!isDragging) return;
      onDragMove(ev.clientY);
    };
    const onMouseUp = (ev) => {
      if (!isDragging) return;
      onDragEnd(ev.clientY);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, onDragMove, onDragEnd]);

  useEffect(() => {
        if (sheetOpen) {
          document.body.style.overflow = 'hidden';
        } else {
          document.body.style.overflow = '';
        }
        return () => {
          document.body.style.overflow = '';
        };
      }, [sheetOpen]);

  useEffect(() => {
    const stored = sessionStorage.getItem('selectedCategories');
    if (stored && JSON.parse(stored).length > 0) {
      setShowCategorySelector(false);
      setSelectedCategories(JSON.parse(stored));
    } else {
      setShowCategorySelector(true);
    }
  }, []);

  return (
    
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>

      {/* Category Selector Overlay */}
      {/* check if selectedCategories exists in session storage */}
      
      {/* Category Selector Overlay */}
      {showCategorySelector && (
        <CategorySelector onComplete={handleCategorySelection} />
      )}

      
    {/* Map or waiting message */}
      {/* Map or waiting message */}
      {position ? (
        MAPBOX_TOKEN ? (
          // Mapbox GL container
          <div ref={mapContainerRef} style={{ height: '100%', width: '100%' }} />
        ) : (
          <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100%'}}>
            <div style={{textAlign:'center'}}>
              <h3>Map removed</h3>
              <p style={{maxWidth:360}}>This build has the OpenMap/Leaflet implementation removed. To enable a map, set <code>REACT_APP_MAPBOX_TOKEN</code> and restart the app to use Mapbox GL JS.</p>
            </div>
          </div>
        )
      ) : (
        <h2 style={{ textAlign: "center", marginTop: 32 }}>📡 Getting location...</h2>
      )}

      {/* Bottom sheet (Waze-like) */}
      <div
        ref={sheetRef}
        aria-expanded={sheetOpen}
        onTouchStart={(e) => onDragStart(e.touches[0].clientY)}
        onTouchMove={(e) => { e.preventDefault(); onDragMove(e.touches[0].clientY); }}
        onTouchEnd={(e) => onDragEnd(e.changedTouches[0].clientY)}
        onMouseDown={(e) => onDragStart(e.clientY)}
        style={{
       position: 'fixed',
       left: '50%',
       transform: 'translateX(-50%)',
       bottom: 0,
       width: '100%',
       maxWidth: 760,
       height: sheetHeight,
       maxHeight: '100vh',
       minHeight: 0,
       background: 'rgba(250,250,250,0.98)',
       border: '1px solid rgba(0,0,0,0.06)',
       borderRadius: sheetOpen ? '50px 50px 0 0' : '40px 40px 0 0',
       padding: 12,
       boxShadow: '0 16px 40px rgba(0,0,0,0.18)',
       fontFamily: 'system-ui,Segoe UI,Roboto,Helvetica,Arial',
       fontSize: 14,
       zIndex: 9999,
       display: 'flex',
       flexDirection: 'column',
       alignItems: 'center',
       gap: 12,
       transition: isDragging ? 'none' : 'height 260ms ease, border-radius 260ms ease, bottom 260ms ease',
       overflow: 'hidden',
       touchAction: 'none',
        }}
      >

      

        {/* Drag handle */}
  <div style={{ position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)', width: 44, height: 6, borderRadius: 6, background: 'rgba(0,0,0,0.12)', cursor: 'grab', pointerEvents: 'auto', zIndex: 2 }} onClick={toggleSheet} />

        {!sheetOpen && (
          mainQueue.peek() ? (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', marginRight: '15px' }}>
              <LocationCard
                title={mainQueue.peek().title}
                miniDescription={mainQueue.peek().miniDescription}
                distance={mainQueue.peek().distance}
              />
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginLeft: 16 }}>
                <button
                  style={{ background: '#2ecc40', color: 'white', border: 'none', borderRadius: '50%', width: 36, height: 36, fontSize: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  onClick={async () => {
                    // Show route from user position to location
                    if (!position || !mainQueue.peek()) return;
                    // Mapbox expects [longitude,latitude] for both points
                    const userLat = Array.isArray(position) ? position[0] : null;
                    const userLon = Array.isArray(position) ? position[1] : null;
                    const loc = mainQueue.peek();
                    
                    // Defensive: sometimes data is [lat,lon], sometimes [lon,lat]
                    // Ensure latitude is between -90 and 90, longitude between -180 and 180
                    const [destLat, destLon] = loc.googleMapsLocation.split(',').map(Number);
                   
                    if (!MAPBOX_TOKEN) {
                      addLog('Mapbox token missing, cannot show route');
                      return;
                    }
                    // Always use lon,lat order for Mapbox
                    const url = `https://api.mapbox.com/directions/v5/mapbox/walking/${userLon},${userLat};${destLon},${destLat}?geometries=geojson&access_token=${MAPBOX_TOKEN}`;
                    console.log( 'Fetching route from', userLat, userLon, 'to', destLat, destLon);
                    try {
                      const res = await fetch(url);
                      const data = await res.json();
                      if (!data.routes || !data.routes[0]) {
                        addLog('No route found');
                        return;
                      }
                      const routeGeo = data.routes[0].geometry;
                      // Add or update route on map
                      const wrapper = mapRef.current;
                      if (!wrapper || wrapper.type !== 'mapbox') return;
                      const mb = wrapper.instance;
                      // Remove previous route if exists
                      if (mb.getLayer('route-line')) {
                        mb.removeLayer('route-line');
                      }
                      if (mb.getSource('route')) {
                        mb.removeSource('route');
                      }
                      mb.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: routeGeo } });
                      mb.addLayer({
                        id: 'route-line',
                        type: 'line',
                        source: 'route',
                        layout: { 'line-join': 'round', 'line-cap': 'round' },
                        paint: { 'line-color': '#3b9ddd', 'line-width': 6, 'line-opacity': 0.85 }
                      });
                      // Optionally fit bounds to route
                      if (mb.fitBounds && routeGeo && routeGeo.coordinates) {
                        const coords = routeGeo.coordinates;
                        const bounds = coords.reduce(
                          (b, c) => b.extend(c),
                          new mapboxgl.LngLatBounds(coords[0], coords[0])
                        );
                        mb.fitBounds(bounds, { padding: 60 });
                      }
                      addLog('Route displayed');
                      mainQueue.dequeue();
                      setQueueVersion(v => v + 1);
                    } catch (e) {
                      addLog('Error fetching route: ' + (e?.message || e));
                    }
                  }}
                >
                  ✓
                </button>
                <button
                style={{ background: '#ff4136', color: 'white', border: 'none', borderRadius: '50%', width: 36, height: 36, fontSize: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onClick={() => {
                  mainQueue.dequeue();
                  setQueueVersion(v => v + 1);
                }}
              >
                ✗
              </button>
              </div>
            </div>
          ) : (
            <div style={{ width: '100%', textAlign: 'center', padding: 24, color: '#888' }}>
              No locations nearby.
            </div>
          )
        )}
        
       

        {/* Expanded sheet content when open: larger, well-spaced buttons */}
       
{sheetOpen && (
          <div
            style={{
              width: '100%',
              paddingTop: 60,
              paddingBottom: 12,
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              height: '100%',
              boxSizing: 'border-box'
            }}
          >
            
            {locationsClose.map(location => (
              <LocationDetailsCard
                key={location.id}
                title={location.title}
                category={location.category}
                miniDescription={location.miniDescription}
                fullDescription={location.fullDescription}
                visitingTime={location.visitingTime}
                cost={location.cost}
                googleMapsUrl={location.googleMapsUrl}
                address={location.address}
                openingHours={location.openingHours}
                reviews={location.reviews}
                distance={location.distance}
              />
            ))}

            <LocationDetailsCard
              title="Fantana Purcarului"
              category="Landmarks & Monuments"
              miniDescription="A historic fountain and local landmark in Craiova"
              fullDescription="Fantana Purcarului is a well-known fountain in Craiova, recognized for its historical significance and unique design. This historic fountain has served the community for generations and represents an important piece of Craiova's urban heritage. The fountain's architecture and craftsmanship reflect the period in which it was built, and it continues to be a recognizable landmark for locals. While it may seem modest compared to grander monuments, it holds cultural significance and tells the story of everyday life in historic Craiova. The fountain's location makes it easy to include in a walking tour of the city's historic areas."
              visitingTime="10-20 minutes"
              cost="Free"
              googleMapsUrl="https://maps.app.goo.gl/1jmfwUP6fWhG6aRC6"
              address="Strada Matei Basarab, Craiova, Romania"
              openingHours="24/7"
              reviews={[
                { author: "Matei", rating: 4, text: "Interesting historic fountain with local significance. Worth a quick stop." },
                { author: "Nadia", rating: 3, text: "Small but historic landmark. Good to see while exploring the area." }
              ]}
            />
            <LocationDetailsCard
              title="Madona Dudu Church"
              category="Religious Sites"
              miniDescription="Historic church renowned for exceptional Byzantine mural paintings by Gheorghe Tattarescu"
              fullDescription="The Madona Dudu Church is one of Craiova's most important religious and artistic monuments. Built in the 18th century, the church is famous for its exceptional Byzantine-style mural paintings by renowned artist Gheorghe Tattarescu that cover the interior walls and ceiling. These frescoes depict biblical scenes, saints, and religious figures in vivid colors that have been remarkably well preserved. The church's architecture combines Byzantine and Romanian traditional elements, with a distinctive bell tower and elegant proportions. The name 'Madona Dudu' comes from a local legend about a miraculous icon."
              visitingTime="30-45 minutes"
              cost="Free entry (donations welcome)"
              googleMapsUrl="https://maps.app.goo.gl/pKt1ax14B3JvM5ET7"
              address="Strada Brestei, Craiova, Romania"
              openingHours="Daily: 08:00-19:00"
              reviews={[
                { author: "Simona", rating: 5, text: "The mural paintings are breathtaking. A spiritual and artistic gem." },
                { author: "Florin", rating: 4, text: "Historic and beautiful. Worth a short visit." }
              ]}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;