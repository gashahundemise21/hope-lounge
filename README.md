# Hope Lounge: QR ordering & carambole booking

A full-stack web app for a café in Sheger City, Ethiopia. Guests scan the QR code on their
table, browse the menu in English, Afaan Oromoo or Amharic, and order without waiting for a
waiter. They can also book time on the café's carambole (billiards) tables and join a live
queue. Staff run everything from a dashboard: live orders, the menu, carambole sessions and
prices, and table QR codes.

**Live demo:** https://hope-lounge.vercel.app
&nbsp;·&nbsp; The staff dashboard needs a staff login; the screenshots below show it.

> The demo runs on free hosting. If nobody has visited for a while, the first request wakes
> the server up and takes about 30 seconds; the page shows a notice while it does.
> Demo data resets on every restart, and orders placed in the demo never reach the real café.

![Customer menu](docs/screenshots/menu.jpg)

| Live orders board (staff) | Order tracking (guest) |
| --- | --- |
| ![Live orders](docs/screenshots/live-orders.jpg) | ![Order status](docs/screenshots/order-status.jpg) |

![Carambole booking](docs/screenshots/carambole.jpg)

## What it does

**For guests**
- Menu by category, in three languages, with item details and a cart
- Order to a table number; pay at the counter, or online through Chapa (Telebirr, CBE Birr) when configured
- A live order tracker: *Received → Preparing → Ready → Served*
- Carambole booking: see which tables are free, choose a package (60–150 min, priced by the café), and
  join the queue in the last 10 minutes of the current game

**For staff**
- **Live orders**: a kanban board that refreshes itself; accept, mark ready, serve or cancel in one click
- Menu and category management with photos and translations, plus a one-click availability toggle
- Carambole control: running games, the queue, extensions, cancellations and price packages
- Menu analytics, guest reviews, printable table QR codes, and role-based access (Admin / Kitchen / Staff)

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, i18next, Framer Motion, Recharts |
| Backend | Django 6, Django REST Framework, drf-spectacular (OpenAPI docs at `/api/docs/`) |
| Data | PostgreSQL via `DATABASE_URL` (e.g. Neon); the public demo runs on SQLite and re-seeds itself on each start |
| Integrations | Chapa payments, Cloudinary media storage, Kafka order events, Keycloak SSO (all optional) |
| Hosting | Vercel (frontend), Render (API), Docker Compose for the full local stack |

## Architecture

```mermaid
flowchart LR
    guest[Guest phone] --> spa
    staff[Staff dashboard] --> spa
    subgraph Vercel
      spa[React SPA]
    end
    spa -- "/api/* proxied (same-origin cookies)" --> api
    subgraph Render
      api[Django + DRF<br/>gunicorn]
    end
    api --> db[(SQLite demo DB<br/>or PostgreSQL)]
    api -. optional .-> chapa[Chapa payments]
    api -. optional .-> cloud[Cloudinary images]
    api -. optional .-> kafka[Kafka orders-topic]
    api -. optional .-> kc[Keycloak OIDC]
```

Vercel proxies `/api` to the Django service, so the browser only ever talks to one origin.
Session and CSRF cookies stay first-party and no cross-site cookie workarounds are needed.

## Engineering notes

- **Prices are never trusted from the browser.** The order endpoint validates every line (known,
  available item, whole positive quantity, at most 20 items) and computes totals from the database
  inside a transaction.
- **Carambole queue service.** `orders/services.py` keeps a per-table schedule: it enforces the
  10-minute join window, pushes the queue back when a game is extended, pulls it forward on
  cancellation and promotes the next player when a game ends. It is covered by unit and API tests.
- **Payments are verified server-side.** Chapa callbacks are never trusted; the API re-checks
  each transaction with Chapa before marking an order paid.
- **Safe public demo.** With `DEMO_LOGIN=True` the login page offers a one-click, passwordless demo
  account (off on the live site). `core/middleware.py` lets that account use every operational feature (order statuses, availability, carambole sessions) but blocks edits to
  public menu text, staff accounts, passwords and café settings, so visitors can't deface the site.
- **Graceful optional services.** Kafka, Chapa, Cloudinary and Keycloak switch on only when
  configured, and an unreachable broker can never block a checkout.
- **Security basics.** Argon2 password hashing, HSTS and secure cookies in production, a Content
  Security Policy, throttled login, and role-based permissions on every staff endpoint.

## Run it locally

**Quick start (SQLite, about 2 minutes)**

```bash
# API
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # DEBUG=True, DEMO_MODE=True, DEMO_LOGIN=True
python manage.py migrate
python manage.py seed_demo      # sample menu, carambole tables, orders, demo account
python manage.py runserver      # http://localhost:8000

# Web app (second terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173 (proxies /api to :8000)
```

**Full stack (Postgres, Kafka, Keycloak, nginx)**

```bash
docker compose up --build       # http://localhost
```

The Keycloak container starts with an empty configuration; create a realm and client and set
`KEYCLOAK_*` to try single sign-on.

## Tests

```bash
cd backend && python manage.py test     # 32 tests: queue logic, ordering, demo guard, roles
cd frontend && npm test && npm run lint && npm run build
```

## Deploy your own

1. **API:** on [Render](https://render.com), choose *New → Blueprint* and select this repo
   (it reads `render.yaml`). The demo works as is, with a SQLite database that is rebuilt on every start.
   For persistent data, add a `DATABASE_URL` (for example a free [Neon](https://neon.tech) Postgres database)
   in the service's environment settings, and set `FRONTEND_URL` if your Vercel URL is different.
2. **Frontend:** on [Vercel](https://vercel.com), import the repo with **Root Directory** `frontend`.
   If your Render service URL differs from `hope-lounge-api.onrender.com`, update `frontend/vercel.json`.

Environment variables are documented in [`backend/.env.example`](backend/.env.example).

## Project structure

```
backend/
  config/            settings, URLs
  core/              cafés, staff and roles, auth, reviews, demo guard, seed_demo command
  menu/              categories and items (trilingual)
  orders/            food orders, Chapa, Kafka, carambole tables, sessions and rates
frontend/src/
  pages/             Home, Cart, OrderStatus, Playground (carambole), Login, AdminDashboard
  components/        OrdersBoard, Navbar, SideDrawer, modals, ServerWakeNotice
  context/           auth, cart, notifications
docker-compose.yml   full local stack
render.yaml          Render blueprint for the API
```

## Credits

Built by **Gashahun Demise** and **Gosa**.
