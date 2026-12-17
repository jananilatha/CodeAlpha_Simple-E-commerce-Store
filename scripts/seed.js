import 'dotenv/config';
import db, { initSchema } from '../config/db.js';
import { SAMPLE_PRODUCTS } from './seedData.js';

export function ensureSeeded({ force = false } = {}) {
  initSchema();

  const insertStmt = db.prepare(`
    INSERT INTO products (name, description, price, category, image_url, stock, rating)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const updateImageStmt = db.prepare(`
    UPDATE products SET image_url = ?, category = ?, description = ? WHERE id = ?
  `);

  let inserted = 0;

  const seedTx = db.transaction(() => {
    if (force) {
      db.prepare('DELETE FROM products').run();
      db.prepare("DELETE FROM sqlite_sequence WHERE name = 'products'").run();
    }

    const existingRows = db.prepare('SELECT id, name FROM products').all();
    const byName = new Map(existingRows.map((r) => [r.name.toLowerCase(), r]));

    for (const product of SAMPLE_PRODUCTS) {
      const existing = byName.get(product.name.toLowerCase());
      if (!existing) {
        insertStmt.run(
          product.name,
          product.description,
          product.price,
          product.category,
          product.image_url,
          product.stock,
          product.rating
        );
        inserted += 1;
      } else if (!force) {
        // Keep stock/price intact while refreshing curated studio imagery/categories
        updateImageStmt.run(product.image_url, product.category, product.description, existing.id);
      }
    }
  });

  seedTx();
  return { inserted, total: SAMPLE_PRODUCTS.length, skipped: inserted === 0 && !force };
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  const force = process.argv.includes('--force');
  const result = ensureSeeded({ force });
  console.log(
    force
      ? `Re-seeded ${result.inserted} products successfully.`
      : `Catalog synchronized (${result.inserted} new products added, ${result.total} total curated items).`
  );
  process.exit(0);
}
