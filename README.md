# RailPredict - Intelligent Train Tracking & Prediction

RailPredict is a state-of-the-art train tracking system that goes beyond static status. It uses real-time physics simulation and a custom prediction engine to analyze train crossings and gate closures.

## Features
- **Real-time Tracking**: Live speed, location, and delay updates via WebSockets.
- **Intelligent ETA**: Dynamic calculation based on current conditions and historical delay propagation.
- **Crossing Prediction**: Intelligent analysis of two opposite trains to predict exact meeting time and KM.
- **Gate Alerts**: Predictive closure times for level crossings based on train approach.
- **Premium UI**: Modern glassmorphism design with reactive components.

## Tech Stack
- **Frontend**: Vanilla HTML5, CSS3, JavaScript (ES6+), Socket.io-client.
- **Backend**: Node.js, Express, Socket.io.
- **Simulation**: Physics-based movement simulator.

## Getting Started
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development environment:
   ```bash
   npm run dev
   ```
3. Access the website:
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:5000`

## Project Structure
- `backend/`: Node.js server and engines.
- `frontend/`: Premium web interface.
- `ARCHITECTURE.md`: Detailed system design.
- `ALGORITHMS.md`: Documentation of prediction logic.
