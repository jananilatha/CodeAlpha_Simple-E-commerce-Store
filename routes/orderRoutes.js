import express from 'express';
import { body } from 'express-validator';
import {
  createOrder,
  getMyOrders,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';
import { handleValidationErrors } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [
    body('shippingAddress.fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required.'),
    body('shippingAddress.phone').trim().isLength({ min: 6, max: 30 }).withMessage('Valid phone number is required.'),
    body('shippingAddress.street').trim().isLength({ min: 4, max: 200 }).withMessage('Street address is required.'),
    body('shippingAddress.city').trim().isLength({ min: 2, max: 100 }).withMessage('City is required.'),
    body('shippingAddress.postalCode').trim().isLength({ min: 3, max: 20 }).withMessage('Postal code is required.'),
    body('shippingAddress.country').trim().isLength({ min: 2, max: 80 }).withMessage('Country is required.'),
    body('paymentMethod').isIn(['cod', 'card']).withMessage('Payment method must be cod or card.'),
    handleValidationErrors,
  ],
  createOrder
);

router.get('/my', getMyOrders);
router.get('/', adminOnly, getAllOrders);
router.get('/:id', getOrderById);
router.put(
  '/:id/status',
  adminOnly,
  [
    body('status').isIn(['Pending', 'Shipped', 'Delivered']).withMessage('Status must be Pending, Shipped, or Delivered.'),
    handleValidationErrors,
  ],
  updateOrderStatus
);

export default router;
