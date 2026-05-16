# RailPredict System Architecture

RailPredict is an intelligent train tracking and prediction system designed for real-time analysis of railway movements.

## 1. System Overview
The system follows a modular client-server architecture:

```mermaid
graph TD
    A[Frontend: Vanilla JS, CSS3] <-->|Rest API / WebSockets| B[Backend: Node.js Express]
    B --> C[Simulation Engine]
    B --> D[Prediction Engine]
    C -->|Real-time Data| B
    D -->|Calculated Stats| B
    B --> E[In-memory Data / Mock Store]
```

## 2. Components

### Frontend (React + Vite)
- **SPA Architecture**: Built with React for a dynamic and responsive user experience.
- **Socket.io-client**: Receives real-time train movement updates from the backend simulation.
- **Service Worker**: Provides offline capabilities by caching core assets and API responses.
- **Crossing Monitor**: A specialized component that tracks and predicts meeting points with oncoming trains.
- **Crowd Analysis**: Crowdsourced reporting system for compartment-wise passenger density.

### Backend (Node.js + Express + MongoDB)
- **Express Server**: REST APIs for train searching, crowd reporting, and prediction requests.
- **Socket.io**: Broadcasts live simulation data to all connected clients every 2 seconds.
- **Simulation Engine**: mimics real-world train physics, including variable speeds, station halts, and random operational delays.
- **Knowledge Engine**:
    - **Crossing Predictor**: Analyzes relative velocities and distances to find intersection points on shared routes.
    - **Crowd Aggregator**: Processes user reports with a minimum threshold (3+ reports) for high-confidence status display.

## 3. Core Algorithm: Crossing Prediction
The system uses a linear intersection model:
1. Normalize positions of both trains to a common KM scale.
2. Calculate relative speed $V_{rel} = V_1 + V_2$.
3. Distance between $D = |Pos_2 - Pos_1|$.
4. Time to intersect $T = D / V_{rel}$.
5. Maps the intersection KM to the nearest station in the schedule database.

## 4. Offline & PWA Support
- **Asset Caching**: Service worker caches JS, CSS, and HTML.
- **Data Persistence**: `localStorage` stores the last known `liveState` of all trains.
- **UI State**: The app detects `navigator.onLine` and switches to a "Cached Mode" with clear visual indicators if disconnected.
