# 🏥 YourMed (`AppointmentClient`) — Medical Appointment Platform

![Angular](https://img.shields.io/badge/Angular%2019-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript%205.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS%20v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

A responsive web application for booking and managing medical appointments, built with **Angular 19**, **standalone components**, **Signals** and **Tailwind CSS v4**.

It is the frontend of **YourMed** and talks to a **.NET 8 Web API** hosted on **Azure App Service** with an **Azure SQL** database ([MedicalAppointmentAPI](https://github.com/JulenZZZ/MedicalAppointmentAPI)).

🔗 **Live demo:** [yourmed-phi.vercel.app](https://yourmed-phi.vercel.app)  
⚡ **One-click guest access:** click **Demo Patient Access** on the sign-in page to explore the platform without registering.

> ⏳ The API runs on Azure's free tier, so the first request after a period of inactivity can take up to ~45 seconds while the server wakes up. The app shows a notice when this happens.

---

## 🚀 Features

### ✅ Implemented
- **Authentication with one-click demo access:** login and registration with Angular Reactive Forms and real-time validation, plus a **Demo Patient Access** button that signs in with the seeded demo patient.
- **Signal-based session state:** `AuthService` exposes the session through Signals (`currentUser`, `isAuthenticated`, `userRole`), persisted in `localStorage`.
- **JWT interceptor and route protection:** a functional HTTP interceptor adds `Authorization: Bearer <token>` to every request, and the `authGuard` / `roleGuard` functional guards protect routes by role.
- **Doctor and slot search:** filter available time slots by doctor and date. The API only returns upcoming slots (past dates and elapsed hours are excluded).
- **Simulated payment checkout:** booking modal with card form validation, simulated payment and a transaction ID on success.
- **My Appointments:** list of the patient's appointments with status badges and cancellation through a confirmation modal; the UI updates immediately to `Cancelled` / `Refunded`.
- **Azure cold-start mitigation:** the landing page wakes the API with a silent `GET /` on the visitor's first interaction (or after 15 s), so it never delays page load; the sign-in form shows a notice if a request takes longer than 3 seconds.
- **Performance, SEO and agent discovery:** responsive and preloaded hero image, security headers, `robots.txt`, `llms.txt` and an [ARD](https://agenticresourcediscovery.org/spec/) manifest (see [Performance & SEO](#-performance--seo)).

### 🔮 Roadmap
- **Admin workspace:** UI to manage doctors and generate time slots. The `/admin` route and its guard exist, and the API already exposes the admin endpoints, but the dashboard is still a placeholder.
- **Session expiry handling:** sign the user out automatically when the API rejects an expired token (HTTP 401).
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
| `/admin` | `AdminDashboardComponent` (placeholder) | `Doctor` / `Admin` |
| `**` | Redirects to `/auth` | — |

Users without a session are sent to `/auth`. Signed-in users who open a route for another role are redirected to their own area (`/patient` or `/admin`).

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
│   │   ├── guards/              # authGuard, roleGuard
│   │   ├── interceptors/        # jwtInterceptor (Bearer token)
│   │   ├── models/              # Auth, Doctor, TimeSlot and Appointment interfaces
│   │   └── services/            # AuthService, DoctorService, AppointmentService
│   │
│   └── features/
│       ├── landing/             # Home page: hero carousel, specialties, health guides
│       ├── auth/auth-form/      # Login, registration and Demo Patient Access
│       ├── patient/patient-dashboard/  # Slot search, booking and simulated payment
│       ├── my-appointments/     # Patient appointments and cancellation
│       ├── admin/admin-dashboard/      # Admin area (placeholder)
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

### What is covered (63 tests)

| Area | Spec file | What is verified |
|---|---|---|
| **Route guards** | `core/guards/auth.guard.spec.ts`, `role.guard.spec.ts` | Users without a session are sent to `/auth`; a Patient cannot open `/admin` (redirected to `/patient`); Doctor/Admin cannot open `/patient` (redirected to `/admin`); missing or unknown roles go to `/auth`. |
| **JWT interceptor** | `core/interceptors/jwt.interceptor.spec.ts` | Adds `Authorization: Bearer <token>` only when a session exists, reads the token on every request (login/logout apply immediately) and keeps body, method and other headers intact. |
| **AuthService** | `core/services/auth.service.spec.ts` | Login stores the session and exposes role signals; register does not create a session; logout clears storage and signals. |
| **DoctorService / AppointmentService** | `core/services/*.service.spec.ts` | Correct URLs and HTTP methods for every call, including the endpoint switch in `getAvailableTimeSlots` (with or without doctor) and the optional `date` parameter. |
| **Login & register form** | `features/auth/auth-form/auth-form.component.spec.ts` | Invalid forms send nothing; redirect by role after login; 400/401 show the server message and 500 a generic one; the Azure cold-start notice appears after exactly 3 s only while the request is pending; name is required in register mode; successful registration returns to login; Demo Patient Access. |
| **My Appointments** | `features/my-appointments/my-appointments.component.spec.ts` | Loading and error states; cancellation updates status to `Cancelled` / `Refunded`; failed cancellations keep the appointment unchanged and show the server message; the modal cannot be closed while a cancellation is in flight; status badge colours. |
| **Navbar** | `features/navbar/navbar.component.spec.ts` | Session state, mobile menu toggle, and logout (clears the session, closes the menu and navigates to `/auth`). |
| **App shell & pages** | `app.component.spec.ts`, landing, patient and admin specs | Components render with their providers (header and main landmarks). |

Current coverage: **~80% of lines** and **~68% of branches**. The patient booking and simulated payment flow is the main area still without real tests, since the payment is a simulation.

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
- **Shorter critical path:** the landing page is loaded eagerly, while the patient and admin dashboards are lazy-loaded.
- **No work competing with the first paint:** the Azure wake-up request waits for the first user interaction and uses `fetch` with `mode: 'no-cors'`, so it never logs CORS or timeout errors.

Security and discovery (configured in `vercel.json` and `public/`):
- **Security headers:** `Cross-Origin-Opener-Policy`, `X-Frame-Options: DENY`, a `frame-ancestors 'none'` CSP, `X-Content-Type-Options` and `Referrer-Policy`.
- **Crawlers and AI agents:** `robots.txt`, `llms.txt`, and an ARD manifest at `/.well-known/ard.json` (also linked from `index.html`).

---

## 🔗 Related Repository

- **Backend:** [MedicalAppointmentAPI](https://github.com/JulenZZZ/MedicalAppointmentAPI) — .NET 8 Web API with Entity Framework Core, JWT authentication and Azure SQL.
