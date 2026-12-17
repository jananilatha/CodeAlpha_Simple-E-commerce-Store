import db from '../config/db.js';
import { CartModel } from './cartModel.js';

const TAX_RATE = 0.08;

function hydrateOrder(orderRow) {
  if (!orderRow) return null;
  const items = db
    .prepare(
      `SELECT id, product_id AS productId, name, price, quantity, image_url
       FROM order_items
       WHERE order_id = ?
       ORDER BY id ASC`
    )
    .all(orderRow.id);

  let parsedAddress = orderRow.shipping_address;
  try {
    parsedAddress = JSON.parse(orderRow.shipping_address);
  } catch {
    // Keep string if legacy
  }

  return {
    id: orderRow.id,
    userId: orderRow.user_id,
    customerName: orderRow.customer_name || undefined,
    customerEmail: orderRow.customer_email || undefined,
    shippingAddress: parsedAddress,
    paymentMethod: orderRow.payment_method,
    subtotal: orderRow.subtotal,
    tax: orderRow.tax,
    totalPrice: orderRow.total_price,
    status: orderRow.status,
    createdAt: orderRow.created_at,
    items,
  };
}

export const OrderModel = {
  createFromCart(userId, { shippingAddress, paymentMethod }) {
    const placeOrderTx = db.transaction(() => {
      const cart = CartModel.getCartDetails(userId);
      if (!cart.items || cart.items.length === 0) {
        const err = new Error('Your cart is empty');
        err.statusCode = 400;
        throw err;
      }

      // Verify stock and decrement atomically
      let subtotal = 0;
      const verifiedItems = [];

      for (const item of cart.items) {
        const product = db
          .prepare('SELECT id, name, price, stock, image_url FROM products WHERE id = ?')
          .get(item.productId);

        if (!product) {
          const err = new Error(`Product "${item.name}" is no longer available`);
          err.statusCode = 400;
          throw err;
        }
        if (product.stock < item.quantity) {
          const err = new Error(`Insufficient stock for "${product.name}". Available: ${product.stock}`);
          err.statusCode = 400;
          throw err;
        }

        const decResult = db
          .prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?')
          .run(item.quantity, product.id, item.quantity);

        if (decResult.changes === 0) {
          const err = new Error(`Insufficient stock for "${product.name}"`);
          err.statusCode = 400;
          throw err;
        }

        subtotal += Number(product.price) * Number(item.quantity);
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          price: Number(product.price),
          quantity: Number(item.quantity),
          image_url: product.image_url,
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      const tax = Number((subtotal * TAX_RATE).toFixed(2));
      const totalPrice = Number((subtotal + tax).toFixed(2));

      const orderRes = db
        .prepare(
          `INSERT INTO orders (user_id, shipping_address, payment_method, subtotal, tax, total_price, status)
           VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
        )
        .run(userId, JSON.stringify(shippingAddress), paymentMethod, subtotal, tax, totalPrice);

      const orderId = orderRes.lastInsertRowid;
      const insertItemStmt = db.prepare(
        `INSERT INTO order_items (order_id, product_id, name, price, quantity, image_url)
         VALUES (?, ?, ?, ?, ?, ?)`
      );

      for (const item of verifiedItems) {
        insertItemStmt.run(orderId, item.productId, item.name, item.price, item.quantity, item.image_url);
      }

      CartModel.clearCart(userId);
      return orderId;
    });

    const newOrderId = placeOrderTx();
    return this.findById(newOrderId);
  },

  findByUser(userId) {
    const rows = db
      .prepare(
        `SELECT id, user_id, shipping_address, payment_method, subtotal, tax, total_price, status, created_at
         FROM orders
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(userId);
    return rows.map(hydrateOrder);
  },

  findAll() {
    const rows = db
      .prepare(
        `SELECT o.id, o.user_id, o.shipping_address, o.payment_method, o.subtotal, o.tax, o.total_price, o.status, o.created_at,
                u.name AS customer_name, u.email AS customer_email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         ORDER BY o.created_at DESC, o.id DESC`
      )
      .all();
    return rows.map(hydrateOrder);
  },

  findById(id) {
    const row = db
      .prepare(
        `SELECT o.id, o.user_id, o.shipping_address, o.payment_method, o.subtotal, o.tax, o.total_price, o.status, o.created_at,
                u.name AS customer_name, u.email AS customer_email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE o.id = ?`
      )
      .get(id);
    return hydrateOrder(row);
  },

  updateStatus(id, status) {
    const result = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    if (result.changes === 0) return null;
    return this.findById(id);
  },
};
