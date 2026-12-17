import { OrderModel } from '../models/orderModel.js';

export function createOrder(req, res, next) {
  try {
    const { shippingAddress, paymentMethod } = req.body;
    const order = OrderModel.createFromCart(req.user.id, {
      shippingAddress,
      paymentMethod,
    });
    return res.status(201).json({
      message: 'Order placed successfully.',
      order,
    });
  } catch (err) {
    next(err);
  }
}

export function getMyOrders(req, res, next) {
  try {
    const orders = OrderModel.findByUser(req.user.id);
    return res.json({ orders });
  } catch (err) {
    next(err);
  }
}

export function getAllOrders(req, res, next) {
  try {
    const orders = OrderModel.findAll();
    return res.json({ orders });
  } catch (err) {
    next(err);
  }
}

export function getOrderById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid order ID.' });
    }

    const order = OrderModel.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You are not authorized to view this order.' });
    }

    return res.json({ order });
  } catch (err) {
    next(err);
  }
}

export function updateOrderStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid order ID.' });
    }

    const { status } = req.body;
    const order = OrderModel.updateStatus(id, status);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    return res.json({ message: `Order #${order.id} updated to ${status}.`, order });
  } catch (err) {
    next(err);
  }
}
