# Track My Train - System Design & Architecture

## 1. Overview
"Track My Train" is a production-ready railway intelligence platform. Unlike standard tracking apps, it focuses on **predictive analytics**, **decision support**, and **environmental awareness** (weather, crowds, gate timings).

## 2. Tech Stack (MERN)
- **Frontend**: React (Vite), Modern CSS3 (Glassmorphism), Socket.io-client.
- **Backend**: Node.js, Express, Socket.io (Real-time updates).
- **Database**: MongoDB (Mongoose) for Schedules, Historical Delays, and Station Metadata.
- **Intelligence**: Custom Prediction Engine for Crossing Analysis and Gate Timing.

## 3. Database Schema (MongoDB)

### `Train` Model
- `trainNumber`: String (Key)
- `name`: String
- `source`: String
- `destination`: String
- `runsOn`: [String] (Days)
- `schedule`: Array of `{ station, arrival, departure, distance }`
- `historicalPunctuality`: Number (Score 0-100)

### `Station` Model
- `code`: String (Key)
- `name`: String
- `isSingleLine`: Boolean (Critical for crossing prediction)
- `location`: `{ lat, lng, kmMarker }`

### `LevelCrossing` Model
- `id`: String
- `nearStation`: String
- `kmMarker`: Number
- `avgClosureDuration`: Number

## 4. Core Algorithms

### A. Smart Train Crossing Predictor
- **Input**: Train A (Up) and Train B (Down) positions/speeds.
- **Logic**: 
  - $D_{rel} = |Pos_A - Pos_B|$
  - $V_{rel} = V_A + V_B$
  - $T_{cross} = D_{rel} / V_{rel}$
  - $Pos_{cross} = Pos_A + (V_A \times T_{cross})$
- **Output**: Nearest station to $Pos_{cross}$, crossing time, and confidence (based on current delay variability).

### B. Railway Gate Smart Timer
- **Logic**: Closures trigger when a train is within $X$ km of a gate.
- **formula**: $T_{close} = (D_{gate} - D_{safe}) / V_{curr}$
- **Reopen Prediction**: $T_{reopen} = T_{pass} + Buffer$

### C. Arrival Confidence Score
- Calculated based on:
  - Historical delay on the current section.
  - Weather impact (rain/fog reducing speed).
  - Number of crossings expected (more crossings = lower confidence on single lines).

## 5. UI/UX Flow
1. **Search**: Simple Source & Destination input.
2. **Train List**: Primary trains + "Opposite Flow" analysis visibility.
3. **Live Dashboard**:
   - Time-Distance Line Graph (showing where the crossing occurs).
   - Gate Timer Countdown.
   - Delay Explainer (e.g., "Waiting for crossing at X station").
   - Crowd Estimation Badge.

## 6. Folder Structure
```text
/backend
  /src
    /models       (Mongoose Schemas)
    /api          (REST Endpoints)
    /engine       (Prediction & Simulation)
    /data         (Seed data/Schedules)
/frontend
  /src
    /components   (Reusable UI)
    /hooks        (Socket & Data hooks)
    /pages        (Search, Results, Details)
```
