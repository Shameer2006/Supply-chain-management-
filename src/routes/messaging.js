const express = require('express');
const SecureMessage = require('../models/SecureMessage');
const logger = require('../utils/logger');

const router = express.Router();

// Send secure message
router.post('/send', async (req, res) => {
  try {
    const { recipientIds, content, shipmentId, messageType = 'text' } = req.body;

    const message = new SecureMessage({
      senderId: req.user.id,
      recipientIds,
      content: {
        text: content.text,
        attachments: content.attachments || [],
        encrypted: false // TODO: Implement encryption
      },
      shipmentId,
      messageType
    });

    await message.save();

    // Emit real-time message
    const io = req.app.get('io');
    recipientIds.forEach(recipientId => {
      io.to(`user-${recipientId}`).emit('new-message', {
        messageId: message._id,
        senderId: req.user.id,
        senderName: req.user.name,
        content: message.content,
        timestamp: message.timestamp
      });
    });

    res.json({
      success: true,
      message: 'Message sent successfully',
      data: { message }
    });
  } catch (error) {
    logger.error('Message send error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get messages for a shipment
router.get('/shipment/:shipmentId', async (req, res) => {
  try {
    const { shipmentId } = req.params;
    
    const messages = await SecureMessage.find({
      shipmentId,
      $or: [
        { senderId: req.user.id },
        { recipientIds: req.user.id }
      ]
    })
    .populate('senderId', 'name type')
    .sort({ timestamp: 1 });

    res.json({
      success: true,
      data: { messages }
    });
  } catch (error) {
    logger.error('Messages fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;