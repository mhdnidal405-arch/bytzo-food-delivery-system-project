# Bytzo Food Delivery System (MERN Stack)

Full-stack MERN food delivery web application with **Node.js**, **Express.js**, **MongoDB / Mongoose**, **session-based authentication** (`express-session` + `connect-mongo` + HTTP-only cookies, **no JWT**), and the existing **React 19 + Vite + React Router 7** frontend.

---

## Project Architecture

```text
bytzo-food-delivery-system-project/
├── frontend/                  # Existing React 19 + Vite UI integrated with backend APIs
│   ├── src/
│   │   ├── components/
│   │   ├── context/           # BtzContext.jsx connected to backend REST APIs
│   │   ├── data/
│   │   ├── pages/
│   │   ├── services/          # api.js + domain API clients (credentials: 'include')
│   │   ├── styles/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── backend/                   # Express.js + Mongoose + Session Auth API server
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** 18+ (tested on v24)
- **npm** 9+
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas connection string)

---

## Installation

Install dependencies for both backend and frontend:

```bash
cd backend
npm install

cd ../frontend
npm install
```

---

## Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```env
MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING
PORT=5000
SESSION_SECRET=YOUR_LONG_RANDOM_SESSION_SECRET
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

Optional initial admin/owner bootstrap variables (used only when running `npm run seed`):

```env
# SEED_ADMIN_USERNAME=admin
# SEED_ADMIN_EMAIL=admin@bytzo.local
# SEED_ADMIN_PASSWORD=your_secure_admin_password
# SEED_OWNER_PASSWORD=your_secure_owner_password
# SEED_OWNER_USERNAME=owner
# SEED_OWNER_RESTAURANT=Saffron & Sprout Kitchen
```

> Never commit `backend/.env`, real database credentials, or `SESSION_SECRET`.

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` (optional in local dev because `http://localhost:5000/api` is the default):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## MongoDB Setup & Seeding

1. Ensure MongoDB is running or you have your MongoDB Atlas URI in `backend/.env`.
2. When the backend server starts (`npm run dev`), it connects to MongoDB first, idempotently initializes missing catalog records (categories, restaurants, food items, payment methods, platform settings, and initial riders) without overwriting existing records, and then starts listening on `PORT`.
3. To run the seed script manually (including optional `SEED_ADMIN_*` / `SEED_OWNER_*` bootstrap accounts from `backend/.env`):

```bash
cd backend
npm run seed
```

---

## Running the Project Locally

Start the backend API (`http://localhost:5000`):

```bash
cd backend
npm run dev
```

Start the frontend app (`http://localhost:5173`):

```bash
cd frontend
npm run dev
```

---

## Session-Based Authentication (No JWT)

- Authentication uses **`express-session`** backed by **`connect-mongo`** in MongoDB (`sessions` collection).
- Session IDs are stored in an **HTTP-only cookie** (`bytzo.sid`) with `sameSite: 'lax'` in development and `sameSite: 'none'; secure: true` in production.
- Sessions are regenerated on login/registration (`req.session.regenerate`) and destroyed on logout (`req.session.destroy`).
- The backend identifies users exclusively from `req.session.userId` and verifies roles (`customer`, `owner`, `admin`) and restaurant ownership from MongoDB.
- No JWTs, access/refresh tokens, or Bearer authorization headers are used.

---

## API Overview

| Group | Endpoints | Access |
| --- | --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/check-customer` | Public / Session |
| Restaurants | `GET /api/restaurants`, `GET /api/restaurants/:id`, `POST /api/restaurants`, `PUT /api/restaurants/:id`, `PATCH /api/restaurants/:id/toggle-open`, `DELETE /api/restaurants/:id` | Public read; Admin/Owner write |
| Categories | `GET /api/categories`, `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` | Public read; Admin write |
| Foods | `GET /api/foods`, `GET /api/foods/:id`, `POST /api/foods`, `PUT /api/foods/:id`, `PATCH /api/foods/:id/availability`, `DELETE /api/foods/:id` | Public read; Admin write |
| Payments Config | `GET /api/payments/config` | Public |
| Orders | `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/tracked`, `GET /api/orders/:id`, `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/cancel` | Session / Role scoped |
| Admin | `GET /api/admin/dashboard`, `GET /api/admin/orders`, `POST /api/admin/orders/simulate`, `PATCH /api/admin/orders/:id/assign-rider`, `GET /api/admin/customers`, `GET/POST/DELETE /api/admin/riders`, `PATCH /api/admin/riders/:id/online`, `PATCH /api/admin/riders/:id/complete`, `PATCH /api/admin/payments/methods/:id/toggle`, `PUT /api/admin/settings`, `POST /api/admin/orders/:id/refund`, `GET/PATCH /api/admin/requests`, `GET/PATCH /api/admin/payouts` | Admin only |
| Owner | `GET /api/owner/dashboard`, `GET /api/owner/orders`, `GET /api/owner/menu`, `GET/POST /api/owner/requests`, `GET/POST /api/owner/payouts` | Owner only (own restaurant) |

---

## Testing & Verification

### Backend Integration Tests (MongoDB Memory Server + Supertest)

```bash
cd backend
npm test
```

### Frontend Lint & Production Build

```bash
cd frontend
npm run lint
npm run build
```
