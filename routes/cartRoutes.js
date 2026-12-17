import express from 'express';
import { body } from 'express-validator';
import {
  getCart,
  addToCart,
  mergeCart,
  updateCartItem,
  removeFromCart,
} from '../controllers/cartController.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleValidationErrors } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getCart);

router.post(
  '/',
  [
    body('productId').isInt({ min: 1 }).withMessage('Valid productId is required.'),
    body('quantity').optional().isInt({ min: 1, max: 99 }).withMessage('Quantity must be between 1 and 99.'),
    handleValidationErrors,
  ],
  addToCart
);

router.post(
  '/merge',
  [
    body('items').isArray().withMessage('Items must be an array.'),
    handleValidationErrors,
  ],
  mergeCart
);

router.put(
  '/:productId',
  [
    body('quantity').isInt({ min: 0, max: 99 }).withMessage('Quantity must be between 0 and 99.'),
    handleValidationErrors,
  ],
  updateCartItem
);

router.delete('/:productId', removeFromCart);

export default router;
