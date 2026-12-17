import { ProductModel } from '../models/productModel.js';
import { ReviewModel } from '../models/reviewModel.js';

export function getProducts(req, res, next) {
  try {
    const {
      search = '',
      category = '',
      sort = '',
      minPrice = '',
      maxPrice = '',
      inStock = '',
    } = req.query;
    const products = ProductModel.findAll({ search, category, sort, minPrice, maxPrice, inStock });
    const categories = ProductModel.getCategories();
    return res.json({ products, categories });
  } catch (err) {
    next(err);
  }
}

export function getProductById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }

    const product = ProductModel.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const relatedProducts = ProductModel.findRelated(product.category, product.id, 3);
    const reviews = ReviewModel.findByProduct(product.id);
    return res.json({ product, relatedProducts, reviews });
  } catch (err) {
    next(err);
  }
}

export function getProductReviews(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }
    const product = ProductModel.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    const reviews = ReviewModel.findByProduct(id);
    return res.json({ reviews });
  } catch (err) {
    next(err);
  }
}

export function addProductReview(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }
    const product = ProductModel.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const { rating, comment } = req.body;
    const result = ReviewModel.upsertReview({
      productId: id,
      userId: req.user.id,
      authorName: req.user.name,
      rating: Number(rating),
      comment,
    });

    return res.status(201).json({
      message: 'Review published.',
      reviews: result.reviews,
      rating: result.averageRating,
    });
  } catch (err) {
    next(err);
  }
}

export function createProduct(req, res, next) {
  try {
    const { name, description, price, category, image_url, stock, rating } = req.body;
    const product = ProductModel.create({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      category: category.trim(),
      image_url: (image_url && image_url.trim()) || '/images/products/pulse-dac.svg',
      stock: Number(stock),
      rating: rating !== undefined ? Number(rating) : 4.7,
    });
    return res.status(201).json({ message: 'Product created.', product });
  } catch (err) {
    next(err);
  }
}

export function updateProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }

    const product = ProductModel.update(id, req.body);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    return res.json({ message: 'Product updated.', product });
  } catch (err) {
    next(err);
  }
}

export function deleteProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }

    const deleted = ProductModel.remove(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    return res.json({ message: 'Product deleted.' });
  } catch (err) {
    next(err);
  }
}
