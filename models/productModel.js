import db from '../config/db.js';

export const ProductModel = {
  findAll({ search = '', category = '', sort = '', minPrice = '', maxPrice = '', inStock = '' } = {}) {
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      conditions.push('(LOWER(name) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (category && category.trim() && category.toLowerCase() !== 'all') {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(category.trim());
    }

    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      conditions.push('price >= ?');
      params.push(Number(minPrice));
    }

    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      conditions.push('price <= ?');
      params.push(Number(maxPrice));
    }

    if (String(inStock).toLowerCase() === 'true') {
      conditions.push('stock > 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderClause = 'ORDER BY id ASC';
    if (sort === 'price_asc') {
      orderClause = 'ORDER BY price ASC, id ASC';
    } else if (sort === 'price_desc') {
      orderClause = 'ORDER BY price DESC, id ASC';
    } else if (sort === 'rating_desc') {
      orderClause = 'ORDER BY rating DESC, id ASC';
    } else if (sort === 'newest') {
      orderClause = 'ORDER BY created_at DESC, id DESC';
    }

    const sql = `
      SELECT id, name, description, price, category, image_url, stock, rating, created_at
      FROM products
      ${whereClause}
      ${orderClause}
    `;

    return db.prepare(sql).all(...params);
  },

  findById(id) {
    return db
      .prepare('SELECT id, name, description, price, category, image_url, stock, rating, created_at FROM products WHERE id = ?')
      .get(id);
  },

  findRelated(category, excludeId, limit = 3) {
    return db
      .prepare(
        `SELECT id, name, description, price, category, image_url, stock, rating, created_at
         FROM products
         WHERE LOWER(category) = LOWER(?) AND id != ?
         ORDER BY rating DESC, id ASC
         LIMIT ?`
      )
      .all(category, excludeId, limit);
  },

  getCategories() {
    return db
      .prepare('SELECT category, COUNT(*) AS count FROM products GROUP BY category ORDER BY category ASC')
      .all();
  },

  create({ name, description, price, category, image_url, stock, rating = 4.6 }) {
    const result = db
      .prepare(
        `INSERT INTO products (name, description, price, category, image_url, stock, rating)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(name, description, Number(price), category, image_url, Number(stock), Number(rating));
    return this.findById(result.lastInsertRowid);
  },

  update(id, fields) {
    const existing = this.findById(id);
    if (!existing) return null;

    const updated = {
      name: fields.name ?? existing.name,
      description: fields.description ?? existing.description,
      price: fields.price !== undefined ? Number(fields.price) : existing.price,
      category: fields.category ?? existing.category,
      image_url: fields.image_url ?? existing.image_url,
      stock: fields.stock !== undefined ? Number(fields.stock) : existing.stock,
      rating: fields.rating !== undefined ? Number(fields.rating) : existing.rating,
    };

    db.prepare(
      `UPDATE products
       SET name = ?, description = ?, price = ?, category = ?, image_url = ?, stock = ?, rating = ?
       WHERE id = ?`
    ).run(
      updated.name,
      updated.description,
      updated.price,
      updated.category,
      updated.image_url,
      updated.stock,
      updated.rating,
      id
    );

    return this.findById(id);
  },

  remove(id) {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return result.changes > 0;
  },
};
