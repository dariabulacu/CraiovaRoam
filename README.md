# CraiovaRoam

![CraiovaRoam banner](https://dummyimage.com/1200x240/1e293b/ffffff&text=CraiovaRoam)

[![Explore Game](https://img.shields.io/badge/Explore-Copilot-2563eb?style=for-the-badge)](#vision-and-gameplay-loop)
[![Geofencing](https://img.shields.io/badge/Geofencing-Enabled-16a34a?style=for-the-badge)](#core-features)
[![City Culture](https://img.shields.io/badge/City-Culture-f59e0b?style=for-the-badge)](#motivation)

---

## Table of Contents

- [Introduction](#introduction)
- [Description](#description)
- [Motivation](#motivation)
- [Vision and gameplay loop](#vision-and-gameplay-loop)
- [Core features](#core-features)

---

## Introduction

A mobile app that helps you discover the hidden gems of Craiova. With an interactive map and game-like progression, CraiovaRoam turns your visit into an unforgettable cultural adventure.

## Description

Combining technology, culture, and exploration, CraiovaRoam uses GPS-based location tracking to guide players through the city. When you enter the perimeter of a cultural monument, a pop-up appears with engaging information, images, and fun facts.

## Motivation

We want a local guide that’s always available, offering accurate information and a unique, playful experience. CraiovaRoam also aims to support the cultural life of Craiova by raising awareness of local heritage and promoting both landmarks and lesser-known places that foster belonging and familiarity.

[Back to top ↑](#craiovaroam)

---

## Vision and gameplay loop

- Explore: Walk around the city using an interactive map with cultural points of interest (POIs).
- Discover: Enter a geofenced perimeter; get a pop-up with rich info (text, images, audio, AR optional).


[Back to top ↑](#craiovaroam)

---

## Core features

- Geofenced monuments
  - Accurate perimeter detection (radius or polygon) with enter/exit events
  - Smart throttling to preserve battery; background mode support where allowed
  - One-time pop-up per visit with snooze/dismiss options
- Monument info pop-up
  - Title, short description, gallery, fun facts, opening hours, ticket info
  - Optional audio guide and accessibility-friendly text sizes/contrast
- Map and navigation
  - Interactive map with clustering and filters (era, type, difficulty, distance)
  - “Nearby” view and “compass” direction to closest monument

---

[Back to top ↑](#craiovaroam)


## Tech stack

- Frontend
  - React (Create React App, react-scripts 5)
  - Mapbox GL JS 3.x for map rendering and routing overlay
  - Local/session storage for category preferences and UX state
- Backend
  - Node.js + Express
  - MongoDB with Mongoose
  - CORS, dotenv, and OpenAI SDK (optional)
- Data
  - `frontend/locations.json` and `frontend/public/locations.json`
  - Scripts to parse and seed MongoDB collections from the locations file

---

## Quick start (Windows PowerShell)

Open two terminals—one for backend, one for frontend.

1) Install deps

```powershell
# Backend
cd "backend"; npm install

# Frontend (in a new terminal)
cd "frontend"; npm install
```

2) Configure environment

- Backend file: `backend/.env`

```dotenv
# Must match the frontend proxy (see frontend/package.json)
PORT=6000

# Replace with your MongoDB connection string
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/<db>?retryWrites=true&w=majority

# Optional (only if you use AI endpoints)
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

- Frontend Mapbox token: create `frontend/.env` (or provide via window.__env)

```dotenv
REACT_APP_MAPBOX_TOKEN=pk.YourPublicMapboxToken
```

3) Run apps

```powershell
# Backend
cd "backend"; npm start

# Frontend (in another terminal)
cd "frontend"; npm start
```

Frontend: http://localhost:3000

Backend:  http://localhost:6000 (proxy target)

---



## Frontend behavior at a glance

- Geolocation permission prompt; smooth compass-based rotation
- Bottom sheet shows next nearby suggestion; Accept (✓) draws a walking route to destination
- CategorySelector modal saves preferences in storage and posts to `/api/preferences`
- Mapbox layers render POIs and dynamic route overlays

---

## Scripts

Backend

```json
{
  "start": "node server.js",
  "dev": "nodemon server.js",
  "seed:attractions": "node ./scripts/seedAttractions.js"
}
```

Frontend

```json
{
  "start": "react-scripts start",
  "build": "react-scripts build",
  "test": "react-scripts test",
  "eject": "react-scripts eject"
}
```

---

## Notes

- Do not commit `.env` files. Use `.env.example` if you need to share defaults.
- Keep frontend proxy and backend `PORT` aligned (default: 6000) for local dev.

