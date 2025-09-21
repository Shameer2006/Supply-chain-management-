const express = require('express');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const Stakeholder = require('../models/Stakeholder');
const logger = require('../utils/logger');

const router = express.Router();

// Validation schemas
const registerSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  type: Joi.string().valid('farmer', 'processor', 'exporter', 'importer', 'retailer', 'regulator', 'logistics').required(),
  contactInfo: Joi.object({
    phone: Joi.string(),
    website: Joi.string().uri(),
    contactPerson: Joi.string()
  }),
  location: Joi.object({
    street: Joi.string(),
    city: Joi.string(),
    state: Joi.string(),
    country: Joi.string().required(),
    postalCode: Joi.string(),
    coordinates: Joi.object({
      latitude: Joi.number(),
      longitude: Joi.number()
    })
  })
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

// Register new stakeholder
router.post('/register', async (req, res) => {
  try {
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ 
        success: false, 
        message: error.details[0].message 
      });
    }

    // Check if stakeholder already exists
    const existingStakeholder = await Stakeholder.findOne({ email: value.email });
    if (existingStakeholder) {
      return res.status(409).json({ 
        success: false, 
        message: 'Stakeholder with this email already exists' 
      });
    }

    // Create new stakeholder
    const stakeholder = new Stakeholder(value);
    await stakeholder.save();

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: stakeholder._id, 
        email: stakeholder.email, 
        type: stakeholder.type,
        role: stakeholder.role 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    logger.info(`New stakeholder registered: ${stakeholder.email} (${stakeholder.type})`);

    res.status(201).json({
      success: true,
      message: 'Stakeholder registered successfully',
      data: {
        token,
        stakeholder: {
          id: stakeholder._id,
          name: stakeholder.name,
          email: stakeholder.email,
          type: stakeholder.type,
          role: stakeholder.role
        }
      }
    });
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Login stakeholder
router.post('/login', async (req, res) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ 
        success: false, 
        message: error.details[0].message 
      });
    }

    // Find stakeholder
    const stakeholder = await Stakeholder.findOne({ email: value.email });
    if (!stakeholder) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Check if account is active
    if (!stakeholder.isActive) {
      return res.status(403).json({ 
        success: false, 
        message: 'Account is deactivated' 
      });
    }

    // Verify password
    const isPasswordValid = await stakeholder.comparePassword(value.password);
    if (!isPasswordValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Update last login
    stakeholder.lastLogin = new Date();
    await stakeholder.save();

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: stakeholder._id, 
        email: stakeholder.email, 
        type: stakeholder.type,
        role: stakeholder.role 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    logger.info(`Stakeholder logged in: ${stakeholder.email}`);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        stakeholder: {
          id: stakeholder._id,
          name: stakeholder.name,
          email: stakeholder.email,
          type: stakeholder.type,
          role: stakeholder.role,
          reputation: stakeholder.reputation
        }
      }
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Get current stakeholder profile
router.get('/profile', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Access denied. No token provided.' 
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const stakeholder = await Stakeholder.findById(decoded.id).select('-password');
    
    if (!stakeholder) {
      return res.status(404).json({ 
        success: false, 
        message: 'Stakeholder not found' 
      });
    }

    res.json({
      success: true,
      data: { stakeholder }
    });
  } catch (error) {
    logger.error('Profile fetch error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

module.exports = router;