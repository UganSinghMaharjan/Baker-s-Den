# MERN App (client · server)

| Folder    | Stack                         | Port |
|-----------|-------------------------------|------|
| `server/` | Node + Express + MongoDB      | 5000 |
| `client/` | Vite + React + Tailwind v4    | 5173 |

## Prerequisites
- Node.js 18+ and npm
- MongoDB running locally on `mongodb://127.0.0.1:27017`

## Install
```bash
npm run install-all         # or manually:
npm install                 # root (concurrently)
cd server && npm install
cd ../client && npm install
```

## Environment
- `server/.env`: `PORT`, `MONGO_URI`, `JWT_SECRET` (change the secret!)
- `client/.env`: `VITE_API_URL=http://localhost:5000/api`

## Run
Both together (from the root):
```bash
npm run dev
```
Or individually:
```bash
cd server && npm run dev    # http://localhost:5000
cd client && npm run dev    # http://localhost:5173
```

## API
| Method | Route                | Auth         |
|--------|----------------------|--------------|
| GET    | `/`                  | –            |
| POST   | `/api/auth/register` | –            |
| POST   | `/api/auth/login`    | –            |
| GET    | `/api/auth/me`       | Bearer token |

Protect any route with the `protect` middleware from `server/middleware/auth.js`.
New users always get `role: "user"`; change it to `"admin"` directly in MongoDB if needed.
