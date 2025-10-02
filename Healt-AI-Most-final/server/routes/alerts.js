const express = require('express');
const Alert = require('../models/Alert');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get alerts for doctor
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const alerts = await Alert.find({ doctorId: req.user.userId })
      .populate('patientId', 'name disease phone')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(alerts);
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ message: 'Error fetching alerts' });
  }
});

// Mark alert as read
router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    if (alert.doctorId.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    alert.isRead = true;
    alert.readAt = new Date();
    await alert.save();

    res.json(alert);
  } catch (error) {
    console.error('Error marking alert as read:', error);
    res.status(500).json({ message: 'Error updating alert' });
  }
});

// Get alert statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'ngo') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const stats = await Alert.aggregate([
      { $match: { doctorId: req.user.userId } },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 },
          unread: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } }
        }
      }
    ]);

    const totalAlerts = await Alert.countDocuments({ doctorId: req.user.userId });
    const unreadAlerts = await Alert.countDocuments({ 
      doctorId: req.user.userId, 
      isRead: false 
    });

    res.json({
      total: totalAlerts,
      unread: unreadAlerts,
      byPriority: stats
    });
  } catch (error) {
    console.error('Error fetching alert stats:', error);
    res.status(500).json({ message: 'Error fetching alert statistics' });
  }
});

module.exports = router;