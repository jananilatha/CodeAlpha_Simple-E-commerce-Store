import db from '../config/db.js';

const TAX_RATE = 0.08;

export const CartModel = {
  getOrCreateCart(userId) {
    let cart = db.prepare('SELECT id, user_id FROM carts WHERE user_id = ?').get(userId);
    if (!cart) {
      const result = db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(userId);
      cart = { id: result.lastInsertRowid, user_id: userId };
    }
    return cart;
  },

  getCartDetails(userId) {
    const cart = this.getOrCreateCart(userId);
    const items = db
      .prepare(
        `SELECT
           ci.id AS cartItemId,
           ci.quantity,
           p.id AS productId,
           p.name,
           p.price,
           p.category,
           p.image_url,
           p.stock
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
         WHERE ci.cart_id = ?
         ORDER BY ci.id ASC`
      )
      .all(cart.id);

    const subtotal = Number(
      items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0).toFixed(2)
    );
    const tax = Number((subtotal * TAX_RATE).toFixed(2));
    const total = Number((subtotal + tax).toFixed(2));
    const itemCount = items.reduce((sum, item) => sum + Number(item.quantity), 0);

    return {
      cartId: cart.id,
      items,
      itemCount,
      subtotal,
      tax,
      total,
    };
  },

  addItem(userId, productId, quantity = 1) {
    const cart = this.getOrCreateCart(userId);
    const product = db.prepare('SELECT id, stock FROM products WHERE id = ?').get(productId);
    if (!product) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }
    if (product.stock <= 0) {
      const err = new Error('This product is currently out of stock');
      err.statusCode = 400;
      throw err;
    }

    const existing = db
      .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?')
      .get(cart.id, productId);

    const nextQty = existing ? existing.quantity + quantity : quantity;
    if (nextQty > product.stock) {
      const err = new Error(`Only ${product.stock} unit(s) available in stock`);
      err.statusCode = 400;
      throw err;
    }

    if (existing) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(nextQty, existing.id);
    } else {
      db.prepare('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)').run(
        cart.id,
        productId,
        nextQty
      );
    }

    db.prepare('UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cart.id);
    return this.getCartDetails(userId);
  },

  updateItemQuantity(userId, productId, quantity) {
    const cart = this.getOrCreateCart(userId);
    if (quantity <= 0) {
      return this.removeItem(userId, productId);
    }

    const product = db.prepare('SELECT id, stock FROM products WHERE id = ?').get(productId);
    if (!product) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }
    if (quantity > product.stock) {
      const err = new Error(`Only ${product.stock} unit(s) available in stock`);
      err.statusCode = 400;
      throw err;
    }

    const existing = db
      .prepare('SELECT id FROM cart_items WHERE cart_id = ? AND product_id = ?')
      .get(cart.id, productId);

    if (!existing) {
      const err = new Error('Item not found in cart');
      err.statusCode = 404;
      throw err;
    }

    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(quantity, existing.id);
    db.prepare('UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cart.id);
    return this.getCartDetails(userId);
  },

  removeItem(userId, productId) {
    const cart = this.getOrCreateCart(userId);
    db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?').run(cart.id, productId);
    db.prepare('UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cart.id);
    return this.getCartDetails(userId);
  },

  mergeGuestItems(userId, guestItems = []) {
    if (!Array.isArray(guestItems) || guestItems.length === 0) {
      return this.getCartDetails(userId);
    }

    const mergeTx = db.transaction(() => {
      const cart = this.getOrCreateCart(userId);
      for (const entry of guestItems) {
        const productId = Number(entry.productId);
        const qty = Math.max(1, Math.floor(Number(entry.quantity) || 1));
        if (!Number.isInteger(productId) || productId <= 0) continue;

        const product = db.prepare('SELECT id, stock FROM products WHERE id = ?').get(productId);
        if (!product || product.stock <= 0) continue;

        const existing = db
          .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?')
          .get(cart.id, productId);

        const combined = existing ? existing.quantity + qty : qty;
        const clamped = Math.min(combined, product.stock);

        if (existing) {
          db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(clamped, existing.id);
        } else {
          db.prepare('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)').run(
            cart.id,
            productId,
            clamped
          );
        }
      }
      db.prepare('UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cart.id);
    });

    mergeTx();
    return this.getCartDetails(userId);
  },

  clearCart(userId) {
    const cart = this.getOrCreateCart(userId);
    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);
    db.prepare('UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cart.id);
  },
};
