import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function collectJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'src') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(fullPath);
    }
  }
  return results;
}

const jsFiles = collectJsFiles(ROOT);
for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

const requiredPages = [
  'index.html',
  'shop.html',
  'product.html',
  'cart.html',
  'checkout.html',
  'confirmation.html',
  'orders.html',
  'login.html',
  'register.html',
  '404.html',
];

for (const page of requiredPages) {
  const target = path.join(ROOT, 'public', page);
  if (!fs.existsSync(target)) {
    throw new Error(`Missing required frontend page: public/${page}`);
  }
}

console.log(`Syntax and asset check passed (${jsFiles.length} JS files, ${requiredPages.length} HTML pages).`);
