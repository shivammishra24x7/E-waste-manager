# Waste Manager (Kabadiwala Connect)

A full-stack web application connecting households/offices (**Waste Sellers**), local scrap collectors (**Kabadiwalas**), and authorized e-waste processors (**Big Recyclers**) for transparent scrap pricing and traceable pickup handovers.

> **Note on Rates:** All material prices seeded in the database are **sample demonstration rates** for academic presentation and are clearly labeled as demonstration data in the application.

---

## Technology Stack

- **Frontend:** HTML, CSS, Vanilla JavaScript (existing UI preserved)
- **Backend:** Node.js (v26+), Express.js
- **Database:** SQLite (via Node.js built-in `node:sqlite`)
- **Authentication & Security:** `bcrypt` password hashing, `express-session` with persistent SQLite session storage, role-based authorization middleware, input validation, and environment-based configuration (`dotenv`)

---

## Project Folder Structure

```text
Waste_Manager/
├── frontend/
│   ├── index.html              # Landing page with language selector (EN/HI/MR)
│   ├── loginpage.html          # Role selection page (Seller / Kabadiwala / Big Recycler)
│   ├── signuppage.html         # Login & Sign Up form connected to backend auth API
│   ├── price.html              # Scrap & e-waste rates + pickup booking form
│   ├── price.css               # Price page styling
│   ├── price.js                # Dynamic price loading, filtering, TTS, and booking logic
│   ├── dashboard.html          # Role-based dashboard page
│   ├── mainpage.html           # Preserved original prototype page
│   ├── css/
│   │   └── dashboard.css       # Dashboard styling
│   └── js/
│       ├── dashboard.js        # Seller, Kabadiwala, and Big Recycler dashboard views
│       └── nav-session.js      # Session-aware navigation updates
├── backend/
│   ├── server.js               # Express app, session middleware, static serving
│   ├── database.js             # SQLite connection & schema initialization
│   ├── config/
│   │   └── sessionStore.js     # Persistent SQLite session store
│   ├── middleware/
│   │   ├── auth.js             # requireAuth & requireRole middleware
│   │   └── errorHandler.js     # API 404 & error handler
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── materialController.js
│   │   ├── priceController.js
│   │   ├── pickupController.js
│   │   └── dashboardController.js
│   ├── routes/
│   │   ├── auth.js             # /api/auth
│   │   ├── users.js            # /api/users
│   │   ├── materials.js        # /api/materials
│   │   ├── prices.js           # /api/prices
│   │   ├── pickups.js          # /api/pickups
│   │   └── dashboard.js        # /api/dashboard
│   └── utils/
│       └── validators.js       # Input validation helpers
├── database/
│   ├── waste_manager.db        # SQLite database file (created on seed/start)
│   └── seed.js                 # Idempotent demo data initializer & safe reset script
├── tests/
│   └── integration.test.js     # Automated end-to-end integration test suite
├── .env                        # Environment configuration (not committed)
├── .env.example                # Example environment variables
├── .gitignore
├── package.json
└── README.md
```

---

## Required Dependencies

- **Node.js** (v22.5+ / v26+ with built-in `node:sqlite`)
- **npm packages** (listed in `package.json`):
  - `express`
  - `express-session`
  - `bcrypt`
  - `dotenv`

---

## Configuration (`.env`)

Copy `.env.example` to `.env` (already created for local development) and update `SESSION_SECRET` before any non-local deployment:

```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=replace_with_a_strong_random_secret_string
DB_PATH=./database/waste_manager.db
```

---

## One-Click Start & Stop (Windows)

For quick college demonstrations on Windows, you can use the batch files in the project root:

- **Start:** Double-click `start_server.bat` — it initializes dependencies/database if needed, starts the server in the background, and opens `http://localhost:3000` in your browser.
- **Stop:** Double-click `stop_server.bat` — it cleanly stops the running server process.

---

## Running on Windows Using VS Code & PowerShell

1. **Open the Project in VS Code:**
   - Open VS Code → **File → Open Folder...** → select `Waste_Manager`.
   - Open the integrated terminal (**Terminal → New Terminal**, PowerShell).

2. **Install Dependencies:**
   - Run:
     ```powershell
     npm install
     ```
   - *Windows Execution Policy Tip:* If PowerShell shows `npm.ps1 cannot be loaded because running scripts is disabled on this system`, run `npm.cmd` instead:
     ```powershell
     npm.cmd install
     ```

3. **Initialize the SQLite Database & Demonstration Data:**
   ```powershell
   npm.cmd run seed
   ```
   - To safely reset **only** the demonstration data (keeping all real registered users and real pickup requests intact):
     ```powershell
     npm.cmd run seed:reset
     ```

4. **Start the Backend Server:**
   ```powershell
   npm.cmd start
   ```
   - You should see:
     `Waste Manager server running at http://localhost:3000`

5. **Open & Use the Application:**
   - Open your browser and go to: **`http://localhost:3000`**
   - Important: Always open the site via `http://localhost:3000` (served by Express), **not** via `file://`, so API calls and session cookies work properly.

6. **Run Automated Integration Tests:**
   ```powershell
   npm.cmd test
   ```

---

## Demonstration Accounts

All demonstration accounts use the password **`password123`**:

| Role | Email | Mobile Number | Password |
| :--- | :--- | :--- | :--- |
| **Waste Seller** | `seller@wastemanager.demo` | `9876543210` | `password123` |
| **Kabadiwala** | `kabadiwala@wastemanager.demo` | `9876543211` | `password123` |
| **Big Recycler** | `recycler@wastemanager.demo` | `9876543212` | `password123` |

---

## Live College Demonstration Flow

1. **Landing Page (`/` or `/index.html`):**
   - Choose a language (`English`, `हिंदी`, or `मराठी`).
   - Browse the E-Waste overview, 4-step workflow, and team section.
2. **Scrap Rates & Voice Assist (`/price.html`):**
   - Switch cities (`Jaipur`, `Delhi`, `Mumbai`, `Bikaner`), filter by category (`Paper`, `Plastic`, `Metal`, `E-waste`, `Rubber`, `Other`), search materials, and click `🔊` for Hindi text-to-speech.
   - Click a locality chip and submit a pickup request to save it in SQLite and receive a unique `WM-YYYY-XXXXXX` Request ID.
3. **Role Login & Registration (`/loginpage.html` → `/signuppage.html`):**
   - Select **Waste Seller**, **Kabadiwala**, or **Big Recycler**, then log in with a demo account or sign up as a new user.
4. **Role-Based Dashboards (`/dashboard.html`):**
   - **Waste Seller:** View personal pickup stats, book pickups, view assigned collector, or cancel pending requests.
   - **Kabadiwala:** Filter open requests by city, accept/reject available requests, and update accepted pickups (`In Progress` → `Completed`).
   - **Big Recycler:** View platform-wide collection counts, category breakdown, recent handovers, and update demonstration city material rates.

---

## API Overview

| Endpoint | Method | Access | Description |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | API health status |
| `/api/auth/register` | `POST` | Public | Register a new user (`seller`, `kabadiwala`, `recycler`) |
| `/api/auth/login` | `POST` | Public | Authenticate user & create session |
| `/api/auth/logout` | `POST` | Public | Destroy session & clear cookie |
| `/api/auth/me` | `GET` | Public | Check current authenticated session |
| `/api/users/profile` | `GET` / `PATCH` | Authenticated | View or update own profile |
| `/api/materials` | `GET` | Public | List materials (optional `category`, `search`) |
| `/api/prices/cities` | `GET` | Public | List cities and localities |
| `/api/prices` | `GET` | Public | List city-wise material rates (`city`, `category`, `search`) |
| `/api/prices/:id` | `PATCH` | Big Recycler | Update a city material rate |
| `/api/pickups` | `POST` | Public / Auth | Create a pickup request (linked to user if logged in) |
| `/api/pickups` | `GET` | Authenticated | List role-scoped pickup requests |
| `/api/pickups/:id` | `GET` | Authenticated | Get single pickup request details |
| `/api/pickups/:id/status` | `PATCH` | Kabadiwala / Seller | Update pickup status (`accepted`, `in_progress`, `completed`, `rejected`, `cancelled`) |
| `/api/dashboard` | `GET` | Authenticated | Get role-specific stats and dashboard data |
