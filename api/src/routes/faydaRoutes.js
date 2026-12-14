const express = require('express');
const router = express.Router();
const faydaController = require('../controllers/faydaController');

// Public feature flag & status check for Checkout, Pre-Check-In & Front Desk
router.get('/status', faydaController.getStatus);

// Initiate VeriFayda 2.0 (eSignet OIDC) authorization or return Coming Soon payload when flag is false
router.get('/authorize', faydaController.authorize);
router.post('/authorize', faydaController.authorize);

// eSignet OIDC redirect callback
router.get('/callback', faydaController.callback);

// Fetch normalized, PII-safe verified identity profile to auto-fill Checkout / Check-In forms
router.get('/session/:sessionId', faydaController.getSession);

module.exports = router;
