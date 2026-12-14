const express = require('express');
const router = express.Router();

const bookingController = require('../controllers/bookingController');
const {
  validateRequest,
  publicQuoteSchema,
  publicBookingSchema,
} = require('../middleware/bookingValidation');

// Authoritative NBE FX & Ministry of Revenues tax quote
router.post('/quote', validateRequest(publicQuoteSchema), bookingController.quotePublicBooking);

// No-signup reservation creation + 20-minute room hold + online payment initiation
router.post('/initiate', validateRequest(publicBookingSchema), bookingController.initiatePublicBooking);
router.post('/', validateRequest(publicBookingSchema), bookingController.createPublicBooking);

// Passwordless OTP lookup fallback for guests who lost their magic link
router.post('/public/lookup/request-otp', bookingController.requestPublicLookupOtp);
router.post('/public/lookup/verify-otp', bookingController.verifyPublicLookupOtp);

// Magic-link tokenized reservation retrieval, PDF ticket, pre-check-in KYC & preference updates
router.get('/public/:ref/pdf', bookingController.downloadPublicBookingPdf);
router.post('/public/:ref/pre-checkin', bookingController.submitPublicPreCheckIn);
router.get('/public/:ref', bookingController.getPublicBookingByToken);
router.patch('/public/:ref', bookingController.updatePublicBookingPreferences);

module.exports = router;
