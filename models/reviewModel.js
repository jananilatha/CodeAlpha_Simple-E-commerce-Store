import db from '../config/db.js';

export const ReviewModel = {
  findByProduct(productId) {
    return db
      .prepare(
        `SELECT id, product_id AS productId, user_id AS userId, author_name AS authorName, rating, comment, created_at AS createdAt
         FROM reviews
         WHERE product_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(productId);
  },

  upsertReview({ productId, userId, authorName, rating, comment }) {
    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO reviews (product_id, user_id, author_name, rating, comment)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(product_id, user_id) DO UPDATE SET
           author_name = excluded.author_name,
           rating = excluded.rating,
           comment = excluded.comment,
           created_at = CURRENT_TIMESTAMP`
      ).run(productId, userId, authorName, Number(rating), comment.trim());

      const stats = db
        .prepare('SELECT AVG(rating) AS avgRating, COUNT(*) AS count FROM reviews WHERE product_id = ?')
        .get(productId);

      if (stats && stats.avgRating !== null) {
        const rounded = Number(Number(stats.avgRating).toFixed(1));
        db.prepare('UPDATE products SET rating = ? WHERE id = ?').run(rounded, productId);
      }

      return {
        reviews: this.findByProduct(productId),
        averageRating: stats ? Number(Number(stats.avgRating).toFixed(1)) : Number(rating),
      };
    });

    return tx();
  },
};
