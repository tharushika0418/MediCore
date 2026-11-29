# MediCore Frontend

React + TypeScript single-page app for MediCore staff. It talks **only to the API gateway**:

| Screen | Calls (via the gateway) |
|---|---|
| Sign in | `POST /auth/login` → auth-service |
| Patients (list, search, add, edit, delete) | `/api/patients` → patient-service (JWT required) |

## Tech

React 19, React Router 6, Vite 5, TypeScript (strict), plain CSS with design tokens (light and dark mode), nginx for production.

## Run in development

Requires Node 18+ and the backend running (gateway on `localhost:4004`).

```bash
npm install
npm run dev        # http://localhost:3000
```

Vite forwards `/api/*` and `/auth/*` to the gateway, so the browser makes no cross-origin calls.

## Run in Docker

```bash
docker build -f frontend.Dockerfile -t frontend .
docker run -d --name frontend --network medicore-network -p 3000:3000 frontend
```

Start it after `api-gateway`. nginx serves the built app and forwards `/api/*` and `/auth/*` to
`API_GATEWAY_URL` (default `http://api-gateway:4004`).

## Structure

```
src/
├── api/          fetch wrapper (adds the JWT, maps backend errors) + endpoint functions
├── auth/         token storage, AuthContext (login/logout), ProtectedRoute
├── components/   Layout, Modal, PatientForm, Logo
├── pages/        LoginPage, PatientsPage, NotFoundPage
├── types/        TypeScript versions of the backend DTOs
├── utils/        date helpers
└── styles/       global stylesheet
```

## Security notes

- The JWT is kept in `sessionStorage` (cleared when the tab closes) and is sent only as an `Authorization` header.
- A `401` from the gateway signs the user out and returns them to the sign-in page.
- Client-side validation mirrors the backend DTOs for fast feedback; the backend still validates everything.
