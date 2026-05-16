const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/track-my-train';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB connection error:', err));

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  }
});

app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// Import routes
const trainRoutes = require('./api/trains');
const predictionRoutes = require('./api/predictions');
const crowdRoutes = require('./api/crowd');
const liveTrainRoute = require('./api/liveTrain');
app.use('/api/trains', trainRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/crowd', crowdRoutes);
app.use('/api/live', liveTrainRoute);
app.use('/api/crossing', require('./api/crossing'));
app.use('/api/levelcrossing', require('./api/levelcrossing'));


// Simulation Engine (to be implemented)
const simulationEngine = require('./engine/simulation');
simulationEngine.start(io);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
