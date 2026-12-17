# CodeAlpha_EcommerceStore

A full-stack, mobile-first e-commerce web application built with **HTML5, CSS3, vanilla JavaScript, Node.js, Express.js, and SQLite**. Designed with a clean MVC backend architecture, JWT authentication in HTTP-only cookies, server-verified cart and order transactions, and an integrated admin console.

---

## Why SQLite Instead of MongoDB?

For this internship project, **SQLite (`better-sqlite3`)** is used instead of MongoDB because:
1. **Zero External Daemon Setup**: Runs immediately from a single local file (`./data/store.db`) without installing or provisioning a MongoDB server.
2. **ACID Transactions**: Checkout requires verifying stock, decrementing product inventory, creating the order + line items, and clearing the cart atomically—SQLite executes this safely in a single synchronous transaction.
3. **Normalized Relational Schema**: `users`, `products`, `carts`, `cart_items`, `orders`, and `order_items` enforce foreign keys and constraints directly in the database engine.

---

## Features

- **Authentication & Security**: User registration and login with client + server validation (`express-validator`), `bcryptjs` password hashing, JWT stored in `HttpOnly` cookies (with CSRF header/origin verification), and protected routes.
- **Catalog & Discovery**: Responsive product grid of 20 curated items with live search, 6 category filters (`Audio`, `Lighting`, `Workspace`, `Everyday Carry`, `Home & Living`, `Apparel`), price-range and in-stock filters, and price/rating sorting.
- **Product Details & Reviews**: High-resolution studio imagery, full description, stock status indicator, quantity stepper, related products, and SQLite-backed customer reviews with live average ratings.
- **Persistent Shopping Cart & Quick Drawer**: Slide-over cart drawer with free-shipping progress indicator plus full `/cart` view; logged-in users persist carts in SQLite while guests use `localStorage` with automatic merge on sign-in.
- **Order Processing**: Protected checkout with shipping address validation, Cash on Delivery (COD) and demo Card payment options, atomic stock decrement, order confirmation receipt, and **My Orders** history (`Pending`, `Shipped`, `Delivered`).
- **Engagement & Admin Console**: SQLite-backed newsletter subscription & studio contact form, plus role-gated admin CRUD for products and order status updates.

---

## Tech Stack

- **Frontend**: Semantic HTML5, Vanilla CSS3 (mobile-first responsive Grid/Flexbox), Vanilla ES Modules (`fetch` API)
- **Backend**: Node.js, Express.js (MVC pattern)
- **Database**: SQLite (`better-sqlite3`)
- **Security**: `jsonwebtoken` (HTTP-only cookie), `bcryptjs`, `express-validator`, `cookie-parser`, `cors`, `dotenv`

---

## Local Setup Instructions

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/CodeAlpha_EcommerceStore.git
cd CodeAlpha_EcommerceStore

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env to set a strong JWT_SECRET (optional in dev; auto-generated in memory if omitted)

# 4. Seed the 20 sample products
npm run seed

# 5. Start the server
npm run dev
# Visit http://localhost:3000
```

---

## REST API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password >= 6`), optional `guestCart` merge |
| `POST` | `/api/auth/login` | Public | Authenticate user & set HTTP-only JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear authentication cookie |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user profile |
| `POST` | `/api/auth/claim-admin` | Protected | Claim initial admin role (or with `ADMIN_SETUP_CODE`) |
| `GET` | `/api/products` | Public | List products (`?search=&category=&minPrice=&maxPrice=&inStock=true&sort=`) |
| `GET` | `/api/products/:id` | Public | Get product details, reviews, and 3 related products |
| `GET` | `/api/products/:id/reviews` | Public | List reviews for a product |
| `POST` | `/api/products/:id/reviews` | Protected | Submit or update a 1–5 star product review |
| `POST` | `/api/products` | Admin | Create a new product |
| `PUT` | `/api/products/:id` | Admin | Update product fields |
| `DELETE` | `/api/products/:id` | Admin | Delete a product |
| `GET` | `/api/cart` | Protected | Get user cart items, subtotal, tax, and total |
| `POST` | `/api/cart` | Protected | Add `{ productId, quantity }` to cart |
| `POST` | `/api/cart/merge` | Protected | Merge guest `items` array into database cart |
| `PUT` | `/api/cart/:productId` | Protected | Update item `{ quantity }` |
| `DELETE` | `/api/cart/:productId` | Protected | Remove item from cart |
| `POST` | `/api/orders` | Protected | Create order from cart, decrement stock, clear cart |
| `GET` | `/api/orders/my` | Protected | List logged-in user's orders |
| `GET` | `/api/orders` | Admin | List all customer orders |
| `GET` | `/api/orders/:id` | Protected | Get order details (owner or admin) |
| `PUT` | `/api/orders/:id/status` | Admin | Update order status (`Pending`, `Shipped`, `Delivered`) |
| `POST` | `/api/newsletter` | Public | Save newsletter subscriber email in SQLite |
| `POST` | `/api/contact` | Public | Save studio contact inquiry in SQLite |

---

## Screenshots

- `[Screenshot Placeholder: Home Page Hero & Featured Collection]`
- `[Screenshot Placeholder: Shop Catalog with Search & Category Filters]`
- `[Screenshot Placeholder: Product Details & Related Items]`
- `[Screenshot Placeholder: Shopping Cart & Checkout Flow]`
- `[Screenshot Placeholder: My Orders & Admin Console]`
