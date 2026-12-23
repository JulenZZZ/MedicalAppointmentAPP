# 🏥 YourMed (`AppointmentClient`) — Medical Appointment Platform

![Angular](https://img.shields.io/badge/Angular%2019-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript%205.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS%20v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

A responsive web application for booking and managing medical appointments, built with **Angular 19**, **standalone components**, **Signals** and **Tailwind CSS v4**.

It is the frontend of **YourMed** and talks to a **.NET 8 Web API** hosted on **Azure App Service** with an **Azure SQL** database ([MedicalAppointmentAPI](https://github.com/JulenZZZ/MedicalAppointmentAPI)).

🔗 **Live demo:** [yourmed-phi.vercel.app](https://yourmed-phi.vercel.app)  
⚡ **One-click guest access:** click **Demo Patient Access** or **Demo Doctor Access** on the sign-in page to explore the platform without registering.

> ⏳ The API runs on Azure's free tier, so the first request after a period of inactivity can take up to ~45 seconds while the server wakes up. The app shows a notice when this happens.

---

## 🚀 Features

### ✅ Implemented
- **Authentication with one-click demo access:** login and registration with Angular Reactive Forms and real-time validation, plus **Demo Patient Access** and **Demo Doctor Access** buttons that sign in with the seeded demo accounts.
- **Signal-based session state:** `AuthService` exposes the session through Signals (`currentUser`, `isAuthenticated`, `userRole`), persisted in `localStorage`.
- **JWT interceptor and route protection:** a functional HTTP interceptor adds `Authorization: Bearer <token>` to every request, and the `authGuard` / `roleGuard` functional guards protect routes by role.
- **Session expiry handling:** the app reads the `exp` claim of the stored token. An expired session is not restored on reload, the guard blocks protected routes, and any `401` from the API signs the user out. In every case the user lands on the sign-in page with a "Your session has expired" notice, instead of a page that looks signed in but fails.
- **Admin dashboard:** a clinic administrator can run the agenda from `/admin`:
  - summary cards: active doctors, free upcoming slots, doctors without availability and the next free slot;
  - the medical team with each doctor's free slots and next availability, flagging those with none;
  - a form to add doctors, suggesting the existing specialties;
  - a **schedule generator** that creates slots for a doctor over a date range, chosen weekdays, working hours and slot length (15–60 min). It previews how many slots it will create, sends at most 3 requests at a time with a progress bar, skips slots that already exist, and stops if the session expires (up to 300 slots per run);
  - upcoming availability grouped by day, with a doctor filter.
- **Doctor and slot search:** filter available time slots by doctor and date. The API only returns upcoming slots (past dates and elapsed hours are excluded).
- **Simulated payment checkout:** booking modal with card form validation, simulated payment and a transaction ID on success.
- **My Appointments:** list of the patient's appointments with status badges and cancellation through a confirmation modal; the UI updates immediately to `Cancelled` / `Refunded`.
- **Doctor workspace ("My Day"):** doctors see their agenda for any day (booked, free and closed slots with the patient of each booking) and their next 7 days, and can mark a visit as completed once it has started, after confirming. Times are shown in UTC, as the API stores them.
- **Azure cold-start mitigation:** the landing page wakes the API with a silent `GET /` on the visitor's first interaction (or after 15 s), so it never delays page load; the sign-in form shows a notice if a request takes longer than 3 seconds.
- **Performance, SEO and agent discovery:** responsive and preloaded hero image, security headers, `robots.txt`, `llms.txt` and an [ARD](https://agenticresourcediscovery.org/spec/) manifest (see [Performance & SEO](#-performance--seo)).

### 🔮 Roadmap
- **Doctor accounts from the admin dashboard:** a button to create a doctor's sign-in account (`POST /api/doctors/{id}/account`).
- **Stripe sandbox integration:** replace the simulated payment with Stripe Checkout.
- **Calendar and email notifications:** `.ics` invites and booking confirmation emails.
- **Timezone normalization:** explicit IANA timezone handling between the browser and the UTC backend.

---

## 🗺️ Routes

| Route | Component | Access |
|---|---|---|
| `/` | `LandingComponent` | Public |
| `/auth` | `AuthFormComponent` (login, register, demo access) | Public |
| `/patient` | `PatientDashboardComponent` (search and booking) | `Patient` |
| `/my-appointments` | `MyAppointmentsComponent` | Any signed-in user |
| `/doctor` | `DoctorDashboardComponent` (day agenda and upcoming appointments) | `Doctor` |
| `/admin` | `AdminDashboardComponent` (doctors, schedule generator, availability) | `Admin` |
| `**` | Redirects to `/auth` | — |

Users without a session are sent to `/auth`. Signed-in users who open a route for another role are redirected to their own area (`/patient`, `/doctor` or `/admin`).

---

## 🏛️ Project Structure

```text
src/
├── app/
│   ├── app.component.*          # Shell: navbar + <main> with the router outlet
│   ├── app.config.ts            # Router, HttpClient and JWT interceptor providers
│   ├── app.routes.ts            # Routes and guards
│   │
│   ├── core/
│   │   ├── guards/              # authGuard, roleGuard and the home route of each role
│   │   ├── interceptors/        # jwtInterceptor (Bearer token, sign-out on 401)
│   │   ├── models/              # Auth, Doctor, DoctorPortal, TimeSlot and Appointment interfaces
│   │   └── services/            # AuthService, DoctorService, DoctorPortalService, AppointmentService
│   │
│   └── features/
│       ├── landing/             # Home page: hero carousel, specialties, health guides
│       ├── auth/auth-form/      # Login, registration and demo access
│       ├── patient/patient-dashboard/  # Slot search, booking and simulated payment
│       ├── my-appointments/     # Patient appointments and cancellation
│       ├── doctor/doctor-dashboard/    # Doctor's day agenda and upcoming appointments
│       ├── admin/
│       │   ├── admin-dashboard/        # Doctors, schedule generator and availability
│       │   └── schedule-generator.ts   # Pure function that plans the slots of a schedule
│       ├── navbar/              # Header navigation and logout
│       └── footer/              # Site footer
│
├── environments/                # API URL for production and development
├── index.html                   # Meta tags, preconnect and LCP image preload
└── styles.css                   # Tailwind CSS entry point

public/                          # Static files: logo, favicon, robots.txt, llms.txt, ard.json
vercel.json                      # SPA rewrites and security headers
.github/workflows/               # CI: unit tests on every push and pull request
```

---

## 🛠️ Tech Stack

- **Framework:** Angular 19 (standalone components, Signals, new control flow `@if` / `@for`)
- **Language:** TypeScript 5.7
- **Styling:** Tailwind CSS v4 (PostCSS)
- **Forms:** Angular Reactive Forms
- **HTTP:** `HttpClient` with a functional interceptor
- **Routing:** Angular Router with functional guards and lazy-loaded dashboards
- **Testing:** Jasmine + Karma (ChromeHeadless), run in CI with GitHub Actions
- **Hosting:** Vercel (continuous deployment from `main`)

---

## 🏁 Getting Started Locally

### Prerequisites
- **Node.js:** v20.x or v22.x (LTS)
- **Angular CLI:** v19.x (`npm install -g @angular/cli`)

### Installation & Run
1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/JulenZZZ/MedicalAppointmentAPP.git
   cd MedicalAppointmentAPP
   npm install
   ```
2. **Configure the API URL (optional):** `ng serve` uses `src/environments/environment.development.ts`. Point it to your local API (e.g. `https://localhost:7108/api`) or to the live Azure backend.
3. **Start the development server:**
   ```bash
   ng serve
   ```
4. **Open** `http://localhost:4200/` in the browser.

### Production build
```bash
ng build
```
The output is written to `dist/appointment-client/browser`.

---

## 🧪 Testing

Unit tests are written with **Jasmine** and run on **Karma** (ChromeHeadless). They never call the real API: every HTTP request is intercepted with Angular's `HttpTestingController`, so the suite runs offline and does not depend on the Azure cold start.

### Running the tests
```bash
# Single run (same command as CI)
npx ng test --watch=false --browsers=ChromeHeadless

# With coverage report (written to ./coverage)
npx ng test --watch=false --browsers=ChromeHeadless --code-coverage
```

The **Frontend Angular Tests** GitHub Actions workflow (`.github/workflows/angular-tests.yml`) runs the suite on every push and pull request to `main`.

### What is covered (129 tests)

| Area | Spec file | What is verified |
|---|---|---|
| **Route guards** | `core/guards/auth.guard.spec.ts`, `role.guard.spec.ts` | Users without a session, or with an expired token, are sent to `/auth`; each role that opens another role's route is redirected to its own area (`/patient`, `/doctor` or `/admin`), also checked against the real routes in `app.routes.spec.ts`; missing or unknown roles go to `/auth`. |
| **JWT interceptor** | `core/interceptors/jwt.interceptor.spec.ts` | Adds `Authorization: Bearer <token>` only when a session exists, reads the token on every request (login/logout apply immediately) and keeps body, method and other headers intact. A `401` expires the session once and goes to `/auth`, but not when there was no session (wrong login), when the user has signed in again meanwhile, or on `403`/`500`. |
| **AuthService** | `core/services/auth.service.spec.ts` | Login stores the session and exposes role signals; register does not create a session; logout clears storage and signals; tokens are expired from their `exp` claim; an expired stored session is not restored and raises the notice, which signing in again clears. |
| **DoctorService / AppointmentService** | `core/services/*.service.spec.ts` | Correct URLs, HTTP methods and bodies for every call, including creating doctors and time slots, the endpoint switch in `getAvailableTimeSlots` (with or without doctor) and the optional `date` parameter. |
| **Login & register form** | `features/auth/auth-form/auth-form.component.spec.ts` | Invalid forms send nothing; redirect by role after login; 400/401 show the server message and 500 a generic one; the Azure cold-start notice appears after exactly 3 s only while the request is pending; name is required in register mode; successful registration returns to login; demo patient and doctor access; the session-expired notice. |
| **My Appointments** | `features/my-appointments/my-appointments.component.spec.ts` | Loading and error states; cancellation updates status to `Cancelled` / `Refunded`; failed cancellations keep the appointment unchanged and show the server message; the modal cannot be closed while a cancellation is in flight; status badge colours. |
| **Admin dashboard** | `features/admin/admin-dashboard/admin-dashboard.component.spec.ts` | Loads and sorts doctors and slots and computes the summary; error state; availability by day and doctor filter; adding a doctor (validation, reload, server errors); the schedule generator's preview, weekday toggles, 3 concurrent requests, created / already existing / failed counts, a run where everything already existed, stopping on `401` and ignoring double clicks. |
| **Doctor workspace** | `features/doctor/doctor-dashboard/doctor-dashboard.component.spec.ts`, `core/services/doctor-portal.service.spec.ts` | Agenda with patients, free and closed slots; only started appointments can be completed, after confirming; the agenda, totals and upcoming list update; failures keep the appointment unchanged; changing day quickly ignores the old answer; errors and Retry per section. |
| **Schedule generator** | `features/admin/schedule-generator.spec.ts` | Splits working hours into slots, uses only the chosen weekdays, skips slots that already started today, handles month changes, and validates doctor, dates, weekdays, hours, slot length and the 300-slot limit. |
| **Navbar** | `features/navbar/navbar.component.spec.ts` | Session state, links for each role, mobile menu toggle, and logout (clears the session, closes the menu and navigates to `/auth`). |
| **App shell & pages** | `app.component.spec.ts`, landing and patient specs | Components render with their providers (header and main landmarks). |

Current coverage: **~89% of lines** and **~81% of branches**. The patient booking and simulated payment flow is the main area still without real tests, since the payment is a simulation.

---

## ⚡ Performance & SEO

Latest [PageSpeed Insights](https://pagespeed.web.dev/) results for the landing page:

| | Performance | Accessibility | Best Practices | SEO | Agentic Browsing |
|---|---|---|---|---|---|
| **Mobile** | 99 | 100 | 100 | 100 | 4/4 |
| **Desktop** | 100 | 100 | 100 | 100 | 4/4 |

What makes it fast:
- **LCP image discoverable from the HTML:** the hero image is preloaded in `index.html` with `fetchpriority="high"` and a responsive `imagesrcset`, and the connection to the image CDN is opened early with `preconnect`.
- **Responsive images:** every Unsplash image is served with `srcset` / `sizes` (640–1400 px for the hero, 400–600 px for cards), and below-the-fold images use `loading="lazy"` and `decoding="async"`.
- **Shorter critical path:** the landing page is loaded eagerly, while the patient, doctor and admin dashboards are lazy-loaded.
- **No work competing with the first paint:** the Azure wake-up request waits for the first user interaction and uses `fetch` with `mode: 'no-cors'`, so it never logs CORS or timeout errors.

Security and discovery (configured in `vercel.json` and `public/`):
- **Security headers:** `Cross-Origin-Opener-Policy`, `X-Frame-Options: DENY`, a `frame-ancestors 'none'` CSP, `X-Content-Type-Options` and `Referrer-Policy`.
- **Crawlers and AI agents:** `robots.txt`, `llms.txt`, and an ARD manifest at `/.well-known/ard.json` (also linked from `index.html`).

---

## 🔗 Related Repository

- **Backend:** [MedicalAppointmentAPI](https://github.com/JulenZZZ/MedicalAppointmentAPI) — .NET 8 Web API with Entity Framework Core, JWT authentication and Azure SQL.
