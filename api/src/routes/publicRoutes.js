const express = require('express');
const router = express.Router();

const hotelController = require('../controllers/hotelController');
const menuController = require('../controllers/menuController');
const tableController = require('../controllers/tableController');
const orderController = require('../controllers/orderController');
const familyPlanController = require('../controllers/familyPlanController');
const stationController = require('../controllers/stationController');
const roomController = require('../controllers/roomController');
const publicBookingRoutes = require('./publicBookingRoutes');
const serviceRequestController = require('../controllers/serviceRequestController');
const guestAgentController = require('../controllers/guestAgentController');

// Hotel profile + theme (used by public website AND menu app for branding)
router.get('/hotel', hotelController.getPublicHotel);
router.get('/stations', stationController.listPublicStations);

// Public rooms & venues (portfolio showcase + booking)
router.get('/rooms', roomController.getPublicRoomTypes);
router.get('/rooms/:id', roomController.getPublicRoomTypeById);
router.get('/venues', tableController.listPublicVenues);
router.use('/bookings', publicBookingRoutes);
router.post('/inquiries', serviceRequestController.createPublicInquiry);

// Menu (guest menu app)
router.get('/menu', menuController.getPublicMenu);

// Table / Location resolution (right after QR scan)
router.get('/tables/:qrToken', tableController.resolveTableByToken);

// Family Plan code verification (customer repeat-visit discount; still requires scanned QR location)
router.post('/family-plans/verify', familyPlanController.verifyFamilyPlan);

// Orders (guest submits + polls status)
router.post('/orders', orderController.createOrder);
router.get('/orders/:id', orderController.getPublicOrder);

// Autonomous AI Guest Concierge (multi-turn Q&A, live availability, SSE stream, booking & ordering)
router.post('/agent/chat', guestAgentController.chatWithConcierge);
router.post('/agent/stream', guestAgentController.streamWithConcierge);

module.exports = router;
