# QR Dine
Responsive QR-based restaurant ordering PWA starter with feature-separated React frontend and Express/MongoDB backend.

## Structure
- `frontend/src/app/App.tsx` is route composition only.
- Each frontend feature has its own TSX module; shared styling lives in `styles/global.scss` and feature styles beside modules.
- Backend routes/models are separated by module.

## Setup
1. Install Node.js 20+.
2. Frontend: `cd frontend && npm install && npm run dev`
3. Backend: `cd backend && npm install && cp .env.example .env && npm run dev`
4. Configure MongoDB URI and frontend URL in backend `.env`.

Demo customer orders are stored in localStorage so UI can be previewed before backend integration. Backend has starter endpoints for menu CRUD, order create/status, table QR generation, settings and revenue summary.

## Demo routes
- Customer: `/login?table=T01`, `/menu`, `/cart`, `/checkout`, `/payment`, `/history`, `/profile`
- Admin: `/admin`, `/admin/menu`, `/admin/orders`, `/admin/tracking`, `/admin/reports`, `/admin/tables`, `/admin/wifi`, `/admin/printer`, `/admin/settings`

## Production checklist
Authentication/roles, DB integration in frontend, payment gateway callbacks, UTR verification, admin permissions, Cloudinary upload, socket client wiring, PDF/XLSX reports, thermal printing bridge, router captive portal, security hardening and deployment are not production-ready in this starter.
