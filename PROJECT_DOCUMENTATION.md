# Bytzo Food Delivery System — Complete Project Documentation

Full-stack MERN food delivery application built with **Node.js**, **Express.js**, **MongoDB / Mongoose**, **session-based authentication** (`express-session` + `connect-mongo` + HTTP-only cookies), and **React 19 + Vite + React Router 7**.

---

## 1. Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React `^19.3.1`, React Router DOM `^7.18.7`, Vite `^8.4.0`, Tailwind CSS Vite plugin `^4.3.5`, React Compiler (`babel-plugin-react-compiler`), `oxlint` |
| **Backend** | Node.js (ESM), Express `^4.21.2`, Mongoose `^8.10.1`, `express-session` `^1.18.1`, `connect-mongo` `^5.1.0`, `bcryptjs` `^2.4.3`, `express-validator` `^7.2.1`, `express-rate-limit` `^7.5.0`, `helmet` `^8.0.0`, `cors` `^2.8.5`, `dotenv` `^16.4.7` |
| **Database** | MongoDB (Atlas or local MongoDB) |
| **Testing** | Node native test runner (`node --test`), `mongodb-memory-server` `^10.1.4`, `supertest` `^7.0.0` |

---

## 2. Repository Structure

```text
bytzo-food-delivery-system-project/
├── README.md
├── PROJECT_DOCUMENTATION.md
├── backend/
│   ├── app.js                         # Express app factory, middleware, session store, route mounting
│   ├── server.js                      # Server bootstrap: DB connect, idempotent seed, HTTP listen
│   ├── package.json
│   ├── .env.example
│   ├── config/
│   │   └── db.js                      # Mongoose connection setup & diagnostics
│   ├── middleware/
│   │   ├── auth.js                    # Validation & session/role guards (customer, owner, admin)
│   │   ├── errorHandler.js            # AppError, 404 handler, Mongoose/global error formatter
│   │   └── rateLimiter.js             # authRateLimiter & apiRateLimiter
│   ├── models/
│   │   ├── Category.js
│   │   ├── FoodItem.js
│   │   ├── Order.js
│   │   ├── PaymentMethod.js
│   │   ├── Payout.js
│   │   ├── PlatformSettings.js
│   │   ├── Refund.js
│   │   ├── Restaurant.js
│   │   ├── Rider.js
│   │   ├── StockRequest.js
│   │   └── User.js
│   ├── services/
│   │   ├── catalogService.js          # Populated restaurant & menu queries
│   │   └── orderService.js            # Server-side pricing, stock decrement, promo/fee/COD validation
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   ├── categoryController.js
│   │   ├── foodController.js
│   │   ├── orderController.js
│   │   ├── ownerController.js
│   │   └── restaurantController.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── foodRoutes.js
│   │   ├── orderRoutes.js
│   │   ├── ownerRoutes.js
│   │   ├── paymentRoutes.js
│   │   └── restaurantRoutes.js
│   ├── utils/
│   │   ├── formatters.js              # API DTO formatters & time formatting
│   │   └── seed.js                    # Idempotent catalog, settings, rider & env-user seeder
│   └── tests/
│       ├── api.test.js                # End-to-end API integration tests
│       └── startup.test.js            # Env & startup safety checks
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── .env.example
    └── src/
        ├── main.jsx                   # React root mount + global stylesheet imports
        ├── App.jsx                    # BrowserRouter, route map, ProtectedRoute, GlobalToast
        ├── context/
        │   └── BtzContext.jsx         # Global app state, cart persistence, API orchestration
        ├── components/
        │   ├── CustomerHeader.jsx
        │   ├── DishRow.jsx
        │   ├── PortalShared.jsx
        │   └── ProtectedRoute.jsx
        ├── pages/
        │   ├── Admin/AdminDashboard.jsx
        │   ├── Authentication/AuthPage.jsx
        │   ├── Categories/CategoriesPage.jsx
        │   ├── Checkout/PaymentOrderPage.jsx
        │   ├── Home/HomePage.jsx
        │   ├── Home/RestaurantDetailsPage.jsx
        │   ├── Home/FoodDetailsPage.jsx
        │   ├── Orders/CustomerOrdersAndProfile.jsx
        │   └── Owner/OwnerDashboard.jsx
        ├── services/
        │   ├── api.js                 # Fetch wrapper (`credentials: 'include'`, ApiError)
        │   ├── adminService.js
        │   ├── authService.js
        │   ├── categoryService.js
        │   ├── foodService.js
        │   ├── orderService.js
        │   ├── ownerService.js
        │   └── restaurantService.js
        ├── data/
        │   ├── bytzoCatalog.js        # Seed catalog source (categories & shops)
        │   └── initialStore.js        # Status labels, tracking stages, initial config constants
        ├── styles/
        │   ├── base.css
        │   ├── customer.css
        │   ├── paymentScoped.css
        │   ├── adminScoped.css
        │   └── homepageScoped.css
        └── utils/
            └── helpers.js
```

---

## 3. Architecture & Core Flows

```mermaid
flowchart LR
    Browser["React 19 SPA (Vite :5173)"] -->|"fetch + HTTP-only cookie (credentials: include)"| API["Express API (:5000)"]
    API --> Session["express-session + connect-mongo (sessions)"]
    API --> Controllers["Controllers & Services"]
    Controllers --> Mongo["MongoDB (Mongoose Models)"]
```

### Session-Based Authentication (No JWT)
- Uses `express-session` backed by `connect-mongo` (`sessions` collection, 7-day TTL, rolling expiration).
- Cookie name: `bytzo.sid` (`httpOnly: true`, `sameSite: 'lax'` in development, `sameSite: 'none'; secure: true` with `trust proxy = 1` in production).
- Sessions are regenerated on registration/login (`req.session.regenerate`) and destroyed on logout (`req.session.destroy`).
- Guest checkout orders are tracked via `req.session.guestOrderIds` (up to 20 order IDs) so guests can view/track their own orders across refreshes without exposing other customers' orders.
- Authorization is enforced server-side in `backend/middleware/auth.js` (`authenticateUser`, `requireRole`, `requireAdmin`, `requireOwner`, `requireAdminOrOwner`) based on `req.session.userId` and the database `User` record.

### Server-Side Order Validation & Pricing (`backend/services/orderService.js`)
Client-submitted prices or totals are never trusted. `createValidatedOrder` performs:
1. **Payment Method Enforcement**: Checks `PaymentMethod` records enabled by Admin (`Cards`, `UPI`, `Wallets`, `Cash on Delivery`). Validates test card format in memory (`•••• 0002` simulates a bank decline; card numbers/CVVs are never persisted).
2. **Restaurant & Stock Checks**: Ensures target restaurants are open (`open !== false`), items are available (`available !== false` and `out === false`), and requested quantity is in stock.
3. **Atomic Stock Decrement**: Uses `FoodItem.findOneAndUpdate` with `qty: { $gte: qty }` and marks `out: true` when stock reaches `0`.
4. **Independent Total Calculation**:
   - Computes `subtotal` from database item prices (plus optional add-ons: `mint-lemonade`, `truffle-fries`, `matcha-cookie`).
   - Enforces `PlatformSettings.min` minimum order subtotal for INR catalog orders.
   - Applies promo codes: `BYTZO20` (20% discount on subtotal) and `FREEDEL` (waives delivery fee).
   - Computes `deliveryFee` (`PlatformSettings.delivery`, plus priority surcharge `₹25` / `$2.00` if `deliverySpeed === 'priority'`).
   - Computes `gst` (`PlatformSettings.gst` %, default `5%`) on `subtotal - discount`, plus `tip` (clamped `0..1000`).
   - Enforces `PlatformSettings.cod` max cap on Cash on Delivery orders.

---

## 4. Database Models (`backend/models/`)

| Model | Key Fields | Purpose |
| --- | --- | --- |
| **`User`** | `name`, `username` (unique sparse), `email` (unique sparse), `phone` (unique sparse), `passwordHash` (`select: false`), `role` (`customer \| owner \| admin`), `status` (`active \| suspended`), `restaurant`, `restaurantName`, `shopId`, `savedAddresses` | Accounts & role-based access control |
| **`Restaurant`** | `shopId` (unique), `name` (unique), `group`, `meta`, `note`, `description`, `image`, `address`, `phone`, `open`, `approved`, `owner` | Restaurant & shop profiles |
| **`Category`** | `name` (unique), `emoji`, `image`, `description` | Food categories |
| **`FoodItem`** | `itemId` (unique), `name`, `desc`, `price`, `priceMin`, `priceMax`, `isEstimate`, `image`, `category`, `categoryName`, `restaurant`, `shopId`, `restName`, `diet` (`veg \| nonveg \| unknown`), `available`, `qty`, `out` | Menu items & inventory counts |
| **`Order`** | `orderId` (unique `BZ-*`), `customer`, `cust`, `custEmail`, `custPhone`, `address`, `deliveryInstructions`, `deliverySpeed`, `restaurant`, `rest`, `items`, `lines`, `lineItems[]`, `subtotal`, `deliveryFee`, `gst`, `discount`, `promoCode`, `tip`, `total`, `pay`, `methodLabel`, `paymentStatus` (`paid \| pending \| cod \| refunded`), `paymentBadge`, `txnId`, `status` (`new \| prep \| way \| done \| cancel`), `stageIndex`, `rider`, `riderRef`, `payout`, `placedAt`, `orderAt`, `recvAt`, `doneAt`, `cancelAt`, `cancelReason`, `cancelNote`, `refund`, `refunded`, `isTestOrder` | Customer & simulated orders |
| **`Rider`** | `riderId` (unique `R-*`), `name`, `phone`, `status` (`available \| delivering \| offline`), `order`, `orderRef`, `assignedOrders[]`, `seen`, `prog` | Delivery partners |
| **`PaymentMethod`** | `name` (unique), `meta`, `on`, `sortOrder` | Toggleable checkout payment methods |
| **`PlatformSettings`** | `key` (`default`), `delivery`, `gst`, `min`, `cod`, `refundHours`, `refundLimit` | Platform-wide fees & refund policy |
| **`StockRequest`** | `requestId` (unique), `restaurant`, `rest`, `foodItem`, `type` (`add \| qty \| out \| in`), `name`, `price`, `qty`, `category`, `diet`, `desc`, `st` (`pending \| ok \| no`), `at`, `requestedBy`, `reviewedBy`, `reviewedAt` | Owner-to-Admin menu/stock requests |
| **`Payout`** | `payoutId` (unique), `restaurant`, `rest`, `orders[]`, `orderRefs[]`, `amount`, `st` (`pending \| paid`), `at`, `paidAt`, `requestedBy`, `processedBy`, `requestedAt`, `completedAt` | Owner payout settlements |
| **`Refund`** | `refundId` (unique `RF-*`), `orderRef` (unique), `order`, `customer`, `cust`, `amt`, `orderAt`, `at`, `reason`, `pay`, `n`, `issuedBy` | Issued prepaid order refunds |

---

## 5. Backend REST API Reference

Base URL: `http://localhost:5000/api` (rate limited by `apiRateLimiter`: 1000 req / 15 min; auth endpoints additionally use `authRateLimiter`: 50 req / 15 min).

### Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & MongoDB connection state |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a `customer` account (`name`, `email`, 10-digit `phone`, `password` min 6) and start session |
| `POST` | `/api/auth/check-customer` | Public | Check if customer `email` or `phone` is available |
| `POST` | `/api/auth/login` | Public | Authenticate `customer`, `owner`, or `admin` and create session cookie |
| `POST` | `/api/auth/logout` | Public | Destroy session and clear `bytzo.sid` cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user profile |

### Restaurants, Categories & Foods
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/restaurants` | Public | List restaurants with nested menu items (`?open=true&q=...`) |
| `GET` | `/api/restaurants/:id` | Public | Fetch single restaurant by `shopId`, `name`, or `_id` |
| `POST` | `/api/restaurants` | Admin | Create restaurant |
| `PUT` | `/api/restaurants/:id` | Admin | Update restaurant |
| `PATCH` | `/api/restaurants/:id/toggle-open` | Admin / Owner | Toggle restaurant open/closed (owners restricted to own restaurant) |
| `DELETE` | `/api/restaurants/:id` | Admin | Delete restaurant |
| `GET` | `/api/categories` | Public | List all categories |
| `POST` | `/api/categories` | Admin | Create category |
| `PUT` | `/api/categories/:id` | Admin | Update category |
| `DELETE` | `/api/categories/:id` | Admin | Delete category |
| `GET` | `/api/foods` | Public | Filter/sort menu items (`category`, `diet`, `shopId`, `maxPrice`, `q`, `sort=price_asc`) |
| `GET` | `/api/foods/:id` | Public | Get single food item |
| `POST` | `/api/foods` | Admin | Create food item |
| `PUT` | `/api/foods/:id` | Admin | Update food item |
| `PATCH` | `/api/foods/:id/availability` | Admin | Toggle item availability |
| `DELETE` | `/api/foods/:id` | Admin | Delete food item |

### Payments & Orders
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/payments/config` | Public | Active payment methods, delivery/GST/min/COD fees, refund policy |
| `POST` | `/api/orders` | Guest or Authenticated | Validate cart & place order |
| `GET` | `/api/orders/my` | Authenticated | List orders belonging to logged-in user |
| `GET` | `/api/orders/tracked` | Guest or Authenticated | List trackable orders scoped to role/session |
| `GET` | `/api/orders/:id` | Guest or Authenticated | Fetch single order + assigned rider (scoped to owner/customer/guest) |
| `PATCH` | `/api/orders/:id/status` | Admin / Owner | Advance order status (`prep`, `way`, `done`) |
| `PATCH` | `/api/orders/:id/cancel` | Authenticated | Cancel order (customers only when `status === 'new'`) |

### Admin (`/api/admin` — `requireAdmin`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | Aggregate dashboard state (orders, riders, methods, settings, refunds, stock requests, payouts, customers) |
| `GET` | `/api/admin/orders` | Filtered order list (`?status=&q=`) |
| `POST` | `/api/admin/orders/simulate` | Create a simulated test order |
| `PATCH` | `/api/admin/orders/:id/assign-rider` | Assign an available rider to an order |
| `GET` | `/api/admin/customers` | List registered customers |
| `GET` | `/api/admin/riders` | List delivery riders |
| `POST` | `/api/admin/riders` | Create a new rider |
| `PATCH` | `/api/admin/riders/:id/online` | Toggle rider `available` / `offline` |
| `PATCH` | `/api/admin/riders/:id/complete` | Complete rider's current delivery & mark order `done` |
| `DELETE` | `/api/admin/riders/:id` | Delete an idle/offline rider |
| `PATCH` | `/api/admin/payments/methods/:id/toggle` | Enable/disable a payment method |
| `PUT` | `/api/admin/settings` | Update `delivery`, `gst`, `min`, `cod`, `refundHours` |
| `POST` | `/api/admin/orders/:id/refund` | Issue refund for eligible prepaid `done`/`cancel` order |
| `GET` | `/api/admin/requests` | List all owner stock/menu requests |
| `PATCH` | `/api/admin/requests/:id` | Approve (`ok`) or reject (`no`) a stock request and apply catalog update |
| `GET` | `/api/admin/payouts` | List all restaurant payout requests |
| `PATCH` | `/api/admin/payouts/:id` | Mark payout request as `paid` |

### Owner (`/api/owner` — `requireOwner`, strictly scoped to owner's restaurant)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/owner/dashboard` | Restaurant profile, orders, menu, stock requests, payouts, relevant riders |
| `GET` | `/api/owner/orders` | Restaurant's orders |
| `GET` | `/api/owner/menu` | Restaurant's food items |
| `GET` | `/api/owner/requests` | Restaurant's stock requests |
| `POST` | `/api/owner/requests` | Submit `add`, `qty`, `out`, or `in` request for Admin approval |
| `GET` | `/api/owner/payouts` | Payout history and eligible unsettled `done` orders |
| `POST` | `/api/owner/payouts` | Atomically lock unsettled `done` orders into a pending payout request |

---

## 6. Frontend Routes & Portals (`frontend/src/App.jsx`)

| Access | Route(s) | Page / Component |
| --- | --- | --- |
| **Public** | `/` | `HomePage` |
| **Public** | `/categories` | `CategoriesPage` |
| **Public** | `/restaurants/:shopId` | `RestaurantDetailsPage` |
| **Public** | `/food/:itemId` | `FoodDetailsPage` |
| **Public** | `/cart`, `/checkout` | `PaymentOrderPage` (`initialMode="checkout"`) |
| **Public** | `/order-tracking`, `/order-tracking/:orderId` | `PaymentOrderPage` (`initialMode="tracking"`) |
| **Public** | `/login`, `/register` | `AuthPage` (unified login/register for customer, owner, admin via `#customer`, `#owner`, `#admin`) |
| **Customer** | `/orders`, `/profile` | `CustomerOrdersPage`, `CustomerProfilePage` |
| **Admin** | `/admin`, `/admin/dashboard`, `/admin/orders`, `/admin/restaurants`, `/admin/categories`, `/admin/foods`, `/admin/delivery`, `/admin/payments`, `/admin/customers`, `/admin/requests`, `/admin/payouts` | `AdminDashboard` (tabs: Orders, Restaurants, Categories, Menu, Delivery, Payments, Customers, Requests, Payouts) |
| **Owner** | `/owner`, `/owner/dashboard`, `/owner/orders`, `/owner/menu`, `/owner/reports`, `/owner/delivery` | `OwnerDashboard` (tabs: Orders, Menu & Stock, Payments & Bills, Delivery) |

---

## 7. Environment Configuration & Seeding

### Backend (`backend/.env`)
```env
MONGODB_URI=<your-mongodb-connection-string>
PORT=5000
SESSION_SECRET=<long-random-session-secret>
CLIENT_URL=http://localhost:5173
NODE_ENV=development

# Optional bootstrap accounts for `npm run seed`
# SEED_ADMIN_USERNAME=admin
# SEED_ADMIN_EMAIL=admin@bytzo.local
# SEED_ADMIN_PASSWORD=<admin-password>
# SEED_OWNER_PASSWORD=<owner-password>
# SEED_OWNER_USERNAME=owner
# SEED_OWNER_RESTAURANT=Saffron & Sprout Kitchen
# SEED_INCLUDE_DEMO_ORDERS=false
```

### Frontend (`frontend/.env`, optional)
```env
VITE_API_URL=http://localhost:5000/api
```

### Initial Seed Data (`backend/utils/seed.js`)
- Runs automatically (idempotently, without overwriting existing data) on server startup for catalog collections (`15` categories, `33` restaurants, `159` food items, `5` payment methods, `4` riders, default `PlatformSettings`).
- Running `npm run seed` in `backend/` additionally seeds `SEED_ADMIN_*` and `SEED_OWNER_*` accounts when configured.

---

## 8. Commands Reference

### Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### Development
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend Vite App (http://localhost:5173)
cd frontend
npm run dev
```

### Seeding, Testing & Production Build
```bash
# Seed database (including optional SEED_ADMIN_* / SEED_OWNER_*)
cd backend
npm run seed

# Run backend integration & startup safety tests (mongodb-memory-server + supertest)
cd backend
npm test

# Lint and build frontend
cd frontend
npm run lint
npm run build
```
