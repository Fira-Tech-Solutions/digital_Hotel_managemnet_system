const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');

// Initialize Chapa Hosted Checkout
router.post('/initialize', paymentController.initializePayment);

// Chapa server-to-server webhook / callback (GET and POST)
router.get('/webhook/chapa', paymentController.chapaWebhook);
router.post('/webhook/chapa', paymentController.chapaWebhook);
router.get('/webhook', paymentController.chapaWebhook);
router.post('/webhook', paymentController.chapaWebhook);

// Safe receipt/status polling & verification endpoints for frontend
router.get('/status/:txRef', paymentController.getPaymentStatus);
router.get('/verify/:txRef', paymentController.getPaymentStatus);

module.exports = router;
