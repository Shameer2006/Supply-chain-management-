const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const { createServer } = require('http');
const { Server } = require('socket.io');

// Load environment variables
dotenv.config();

// Import routes
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const traceabilityRoutes = require('./routes/traceability');
const inventoryRoutes = require('./routes/inventory');
const complianceRoutes = require('./routes/compliance');
const analyticsRoutes = require('./routes/analytics');
const messagingRoutes = require('./routes/messaging');
const financialRoutes = require('./routes/financial');

// Import middleware
const authMiddleware = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Security middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Database connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tea-supply-chain', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => logger.info('Connected to MongoDB'))
.catch(err => logger.error('MongoDB connection error:', err));

// Socket.io for real-time updates
io.on('connection', (socket) => {
  logger.info('User connected:', socket.id);
  
  socket.on('join-shipment', (shipmentId) => {
    socket.join(`shipment-${shipmentId}`);
  });
  
  socket.on('disconnect', () => {
    logger.info('User disconnected:', socket.id);
  });
});

// Make io available to routes
app.set('io', io);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', authMiddleware, productRoutes);
app.use('/api/traceability', authMiddleware, traceabilityRoutes);
app.use('/api/inventory', authMiddleware, inventoryRoutes);
app.use('/api/compliance', authMiddleware, complianceRoutes);
app.use('/api/analytics', authMiddleware, analyticsRoutes);
app.use('/api/messaging', authMiddleware, messagingRoutes);
app.use('/api/financial', authMiddleware, financialRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  logger.info(`Tea Supply Chain server running on port ${PORT}`);
});

module.exports = app;