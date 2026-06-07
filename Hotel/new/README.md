# Tersur Hotel Booking System

A complete hotel booking system with a responsive public website, booking API, secure admin dashboard, editable room catalog, live updates, CSV/PDF exports, and email notifications.

## Stack

- Frontend: HTML, CSS, browser JavaScript
- Backend: Node.js HTTP server
- Database: file-backed JSON store at `data/hotel.json`
- Live sync: Server-Sent Events from `/api/events`
- Email: SendGrid when configured, otherwise local `.eml` files in `data/outbox`

This project intentionally has no third-party runtime dependencies, so it can run anywhere Node 20+ is available.

## Run

1. Copy `.env.example` to `.env`.
2. Change `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `SESSION_SECRET`.
3. Start the app:

```bash
npm start
```

If `npm` is unavailable but Node is installed:

```bash
node server/index.js
```

Open:

- Website: `http://localhost:3000`
- Admin app: `http://localhost:3000/admin.html`

Default development login:

- Email: `admin@tersur-hotel.test`
- Password: `change-this-password`

## Real-Time Room Sync

Rooms are stored in `data/hotel.json` and served through `/api/rooms`. The admin app updates rooms through:

```http
PATCH /api/admin/rooms/:id
```

After a successful update, the server publishes a `rooms.updated` event through `/api/events`. Open public website tabs receive the event and re-render room cards and booking room options immediately. If a browser cannot keep the live stream open, the next page load still pulls the latest room data from `/api/rooms`.

Admin can update:

- Add new rooms
- Room name
- Room type
- Picture URL
- Nightly price
- Currency
- Capacity
- Size
- Inventory
- Availability
- Description
- Highlights

## Booking Flow

The booking form collects guest details, stay dates, guests, room type, optional requests, browser geolocation with permission, and a server-side timestamp. Valid reservations are persisted and trigger emails to hotel management and the guest.

## Admin Features

- Secure login with HTTP-only session cookie
- Live booking list
- Filters by date, room type, and status
- Status updates: `pending`, `confirmed`, `cancelled`
- Editable room catalog
- CSV export at `/api/admin/export.csv`
- PDF export at `/api/admin/export.pdf`

## Email

Set `SENDGRID_API_KEY` and real `FROM_EMAIL` / `HOTEL_EMAIL` values in `.env` for live email delivery. Without SendGrid, the app writes email files to `data/outbox` for safe local development.

## Reset Data

```bash
npm run seed
```

This deletes `data/hotel.json`; the starter catalog is recreated on the next server start.

## Hosting

This app is a Node server, so deploy it as a web service, not as a static site.

Recommended options:

1. Render, Railway, Fly.io, or a VPS: create a Node web service, upload this folder, set the start command to `npm start`, and add the `.env` values in the hosting dashboard.
2. Set `PORT` only if the host requires it. Most hosts inject `PORT` automatically.
3. Set `BASE_URL` to your real domain, for example `https://tersur.com`.
4. Set strong production values for `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `SESSION_SECRET`.
5. Configure `SENDGRID_API_KEY`, `HOTEL_EMAIL`, and `FROM_EMAIL` for live email delivery.

Important: the current database is `data/hotel.json`, which is fine for a small hotel or VPS with persistent disk. On hosts with ephemeral disks, use a persistent volume or replace the data layer with Postgres/Supabase before taking real paid bookings.

### Render Settings

If Render says it cannot find `package.json`, the service root is wrong.

Use these settings:

- Environment: `Node`
- Root Directory: leave it blank if `package.json` is at the top of the GitHub repo
- Root Directory: set it to the folder name only if the app is inside a subfolder
- Build Command: `npm install`
- Start Command: `npm start`
- Node Version: `22.16.0`

The repo includes `render.yaml`, so you can also create the service from Render Blueprint. The file expects `package.json`, `server`, and `public` to be in the same folder as `render.yaml`.
