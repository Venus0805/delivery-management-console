# Delivery Management Console

A full-stack, real-time delivery operations dashboard inspired by Swiggy/Zomato ops consoles. Built with **Node.js, Express, Prisma, PostgreSQL, React (Vite), Tailwind CSS v4, Leaflet (`react-leaflet`), and Socket.IO**.

Admins can create and manage orders, monitor live riders on an interactive Nagpur hub map, and track delivery KPIs. All business rules—strict order status transitions, nearest-rider auto-assignment, the 2-order active limit, 2-minute auto-cancellation, and 1-second rider movement—are enforced **on the server**.

---

## Live Demo

- **Frontend (Netlify):** [https://delivery-console.netlify.app](https://delivery-console.netlify.app)
- **Backend API (Render):** [https://delivery-console-api-dvn6.onrender.com](https://delivery-console-api-dvn6.onrender.com)
- **Demo Video (3–5 min):** https://drive.google.com/file/d/1JLwGWSvcP7DQqD34Q0S0TA4RF_T7KTRy/view?usp=sharing

> **Note:** The backend runs on Render's free tier and spins down after inactivity. The very first login after a break may take ~30–50 seconds to wake up.

---

## Demo Logins

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@beram.com` | `admin123` |
| **Rider** | `rider1@beram.com` | `rider123` |

*(You can also click the **Admin Demo** or **Rider Demo** quick-fill buttons on the login screen. Riders `rider1@beram.com` through `rider10@beram.com` share the same password.)*

---

## Key Features & Server-Side Business Rules

- **Authentication & RBAC:** JWT-based login with `bcryptjs`-hashed passwords. Every API route (except login) validates the token and enforces `ADMIN` vs `RIDER` permissions on the server.
- **Strict Order State Machine:**
  `placed` → `accepted` → `rider_assigned` → `picked_up` → `delivered`
  - Steps cannot be skipped or reversed (invalid transitions return an error from the server).
  - Orders can only be **cancelled** while in `placed` or `accepted`.
- **Automatic Nearest-Rider Assignment:** Clicking **Accept** triggers a Haversine distance calculation on the server to assign the order to the closest available rider.
- **2-Order Rider Cap:** A rider can hold at most **2 active orders** (`rider_assigned` or `picked_up`) simultaneously.
- **2-Minute Auto-Cancel Worker:** A background server job automatically cancels any order left in `placed` for more than 2 minutes without acceptance.
- **Server-Side Live Movement:** A 1-second loop on the backend moves assigned riders toward the pickup store and then to the customer drop-off location, automatically updating statuses to `picked_up` and `delivered` upon arrival.
- **Live Map & Real-Time Sync (Bonus):** Powered by `react-leaflet` (OpenStreetMap) and **Socket.IO** for instant updates without polling.
- **KPI Reports (Bonus):** Live dashboard metrics including average delivery time, orders per rider, and cancellation rate.
- **Rider Portal:** Logged-in riders see only their own active/completed orders, a live personal route map, and **Mark Picked Up / Mark Delivered** controls.

---

## Seed Data (Nagpur Hubs)

The idempotent seed script populates:
- **1 Admin** + **10 Riders** (with initial Nagpur coordinates)
- **5 Store Hubs:** FreshMart Sitabuldi, FreshMart Dharampeth, FreshMart Sadar, FreshMart Wardhaman Nagar, FreshMart Manish Nagar
- **200 Orders** across mixed statuses with realistic delivery durations

---

## Local Setup Steps

### Prerequisites
- Node.js (v18+ recommended)
- PostgreSQL (running locally or a cloud connection URL)

### 1. Clone the repository
```bash
git clone https://github.com/Venus0805/delivery-management-console.git
cd delivery-management-console
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create a `.env` file inside `backend/`:
```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/delivery_console"
JWT_SECRET="your_super_secret_jwt_key"
PORT=5000
CLIENT_URL="http://localhost:5173"
```

Run migrations, seed the database, and start the server:
```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm start
```

### 3. Frontend Setup
Open a new terminal window:
```bash
cd frontend
npm install
```

Create a `.env` file inside `frontend/`:
```env
VITE_API_URL="http://localhost:5000"
```

Start the Vite dev server:
```bash
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

## Tech Stack

- **Backend:** Node.js, Express, Prisma ORM, PostgreSQL, Socket.IO, JWT, bcryptjs
- **Frontend:** React (Vite), Tailwind CSS v4, `react-leaflet` (OpenStreetMap), Lucide Icons, Axios
- **Hosting:** Netlify (Frontend), Render (Backend API + PostgreSQL)

---

## Tech Note on Coordinates

In the **Create New Order** modal, `Customer Lat` and `Customer Lng` are editable directly (with a one-click **Randomize nearby drop-off location** button) so reviewers can easily test distance-based dispatch and validation. In a production customer/ops workflow, this would be backed by address autocomplete (e.g., Google Places / Nominatim) or a draggable map pin that populates coordinates under the hood.
