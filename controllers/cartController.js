import { CartModel } from '../models/cartModel.js';

export function getCart(req, res, next) {
  try {
    const cart = CartModel.getCartDetails(req.user.id);
    return res.json(cart);
  } catch (err) {
    next(err);
  }
}

export function addToCart(req, res, next) {
  try {
    const productId = Number(req.body.productId);
    const quantity = req.body.quantity ? Number(req.body.quantity) : 1;
    const cart = CartModel.addItem(req.user.id, productId, quantity);
    return res.status(201).json({ message: 'Added to cart.', ...cart });
  } catch (err) {
    next(err);
  }
}

export function mergeCart(req, res, next) {
  try {
    const { items } = req.body;
    const cart = CartModel.mergeGuestItems(req.user.id, items);
    return res.json({ message: 'Cart synchronized.', ...cart });
  } catch (err) {
    next(err);
  }
}

export function updateCartItem(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }
    const quantity = Number(req.body.quantity);
    const cart = CartModel.updateItemQuantity(req.user.id, productId, quantity);
    return res.json({ message: 'Cart updated.', ...cart });
  } catch (err) {
    next(err);
  }
}

export function removeFromCart(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ message: 'Invalid product ID.' });
    }
    const cart = CartModel.removeItem(req.user.id, productId);
    return res.json({ message: 'Item removed from cart.', ...cart });
  } catch (err) {
    next(err);
  }
}
