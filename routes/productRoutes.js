import express from 'express';
import { body } from 'express-validator';
import {
  getProducts,
  getProductById,
  getProductReviews,
  addProductReview,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';
import { handleValidationErrors } from '../middleware/validateMiddleware.js';

const router = express.Router();

const productValidation = [
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Product name is required (2-120 chars).'),
  body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be at least 10 characters.'),
  body('price').isFloat({ min: 0.01 }).withMessage('Price must be greater than 0.'),
  body('category').trim().notEmpty().withMessage('Category is required.'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer.'),
  body('rating').optional().isFloat({ min: 0, max: 5 }).withMessage('Rating must be between 0 and 5.'),
  handleValidationErrors,
];

router.get('/', getProducts);
router.get('/:id', getProductById);
router.get('/:id/reviews', getProductReviews);
router.post(
  '/:id/reviews',
  protect,
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5 stars.'),
    body('comment').trim().isLength({ min: 4, max: 800 }).withMessage('Review comment must be at least 4 characters.'),
    handleValidationErrors,
  ],
  addProductReview
);
router.post('/', protect, adminOnly, productValidation, createProduct);
router.put(
  '/:id',
  protect,
  adminOnly,
  [
    body('name').optional().trim().isLength({ min: 2, max: 120 }),
    body('description').optional().trim().isLength({ min: 10, max: 2000 }),
    body('price').optional().isFloat({ min: 0.01 }),
    body('category').optional().trim().notEmpty(),
    body('stock').optional().isInt({ min: 0 }),
    body('rating').optional().isFloat({ min: 0, max: 5 }),
    handleValidationErrors,
  ],
  updateProduct
);
router.delete('/:id', protect, adminOnly, deleteProduct);

export default router;
