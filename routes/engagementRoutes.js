import express from 'express';
import { body } from 'express-validator';
import { subscribeNewsletter, submitContactMessage } from '../controllers/engagementController.js';
import { handleValidationErrors } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.post(
  '/newsletter',
  [
    body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
    handleValidationErrors,
  ],
  subscribeNewsletter
);

router.post(
  '/contact',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be at least 2 characters.'),
    body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
    body('message').trim().isLength({ min: 8, max: 1200 }).withMessage('Message must be at least 8 characters.'),
    handleValidationErrors,
  ],
  submitContactMessage
);

export default router;
