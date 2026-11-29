# 🏥 YourMed (`AppointmentClient`) — Medical Appointment Management System

A modern, responsive web application for booking and managing medical appointments, built with **Angular 18+**, **TypeScript**, **Signals**, and **Tailwind CSS v4**.

This frontend application integrates seamlessly with a custom **.NET 9 Web API** backend deployed on **Microsoft Azure**, providing a secure, real-time medical scheduling platform for patients and administrators.

🔗 **Live Demo:** [yourmed-phi.vercel.app](https://yourmed-phi.vercel.app)  
⚡ **One-Click Guest Access:** Click **"Demo Patient Access"** on the login screen to explore the platform immediately without registering.

---

## 🚀 Key Features (v1.0)

### ✅ Implemented Functionalities
- **Authentication & One-Click Demo Access:** Dual login and registration workflows using Angular Reactive Forms with real-time validation, plus a one-click **Demo Patient Access** button for frictionless portfolio exploration.
- **Signal-Based Session State:** Reactive user session and UI state management powered by Angular Signals (`currentUser`, `isAuthenticated`, `userRole`, `signal`, `computed`).
- **JWT Interceptor & Route Protection:** Automatic injection of `Authorization: Bearer <token>` headers via functional HTTP interceptors, paired with `AuthGuard` and `RoleGuard` for role-based access control (`Patient`, `Admin`).
- **Real-Time Doctor Search & Interactive Booking:** Filter specialists by medical field or date, displaying only valid upcoming slots (automatically excluding past dates and elapsed hours).
- **Simulated Payment Checkout:** End-to-end booking confirmation flow with simulated payment processing and transaction tracking.
- **Appointment Management & Cancellation:** Dedicated `My Appointments` dashboard allowing patients to review visit details and cancel upcoming appointments via confirmation modals with immediate UI state updates (`Cancelled` / `Refunded`).
- **Admin Schedule Management:** Protected workspace for administrators to manage active doctors and generate availability time slots.
- **Cloud Cold-Start Mitigation:** Dispatches a silent background health-check (`GET /`) on the visitor's first interaction with the landing page (or after 15 s) to pre-warm the Azure free-tier server without delaying page load, combined with a conditional 3-second delayed UI notice during authentication.

### 🔮 Upcoming Roadmap (v2.0)
- **Stripe Sandbox Integration:** Replace simulated payments with Stripe Checkout and webhook verification.
- **Dedicated Doctor Portal:** Separate practitioner workspace for managing personal schedules and consultation notes.
- **Calendar & Email Notifications:** Automated `.ics` calendar invites and booking confirmation emails.
- **Timezone Normalization:** Explicit IANA timezone handling between client browsers and UTC backend storage.

---

## 💻 Backend Integration (.NET 9 Web API)

The client communicates directly with the **.NET 9 RESTful API** hosted on Azure App Service, executing typed HTTP requests for:
- **Server Health & Pre-Warming:** `GET /` (silent background wake-up check).
- **Authentication:** `POST /api/Auth/login`, `POST /api/Auth/register`.
- **Doctors & Schedules:** `GET /api/Doctors`, `GET /api/Doctors/available-timeslots`, `GET /api/Doctors/{doctorId}/available-timeslots`.
- **Appointment Lifecycle:** `GET /api/Appointments/my-appointments`, `POST /api/Appointments`, `PUT /api/Appointments/{id}/cancel`.

---

## 🏛️ Project Architecture

The application follows a modular, standalone-component architecture divided into `Core`, `Shared`, and `Features`:

```text
src/app/
├── core/                  # Global state, guards, interceptors, models, and API services
│   ├── guards/            # AuthGuard & RoleGuard (RBAC protection)
│   ├── interceptors/      # Functional JWT Interceptor (Bearer token injection)
│   ├── models/            # TypeScript Interfaces (User, Doctor, Appointment, TimeSlot)
│   └── services/          # AuthService, DoctorService, AppointmentService
│
├── features/              # Feature modules grouped by domain
│   ├── home/              # Landing page with silent server pre-warming
│   ├── auth/              # AuthFormComponent (Login, Register & Demo Patient Access)
│   ├── patient/           # Specialist Search, Booking Checkout & My Appointments
│   └── admin/             # Doctor Directory & Time Slot Management
│
└── shared/                # Reusable UI elements
    └── components/        # Reactive Navbar, Confirmation Modals, and Loading Spinners
```
## 🛠️ Tech Stack

- **Framework:** Angular 18+ (Standalone Components & Signals)
- **Styling:** Tailwind CSS v4
- **State Management:** Angular Signals (`signal`, `computed`, `effect`)
- **Forms:** Angular Reactive Forms
- **HTTP Client:** Functional `HttpInterceptor` with `HttpClient`
- **Routing:** Angular Router with functional Route Guards
- **Testing & CI:** Jasmine / Karma unit tests automated via GitHub Actions
- **Deployment:** Vercel (Continuous Deployment)

---

## 🏁 Getting Started Locally

### Prerequisites
- **Node.js:** v20.x or v22.x (LTS recommended)
- **Angular CLI:** v19.x (`npm install -g @angular/cli`)

### Installation & Run
1. **Navigate to the client folder:**
   ```bash
   cd AppointmentClient
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure the API environment (optional):** check that `src/environments/environment.development.ts` points to your local .NET API (e.g. `https://localhost:7108/api`) or to the live Azure backend.
4. **Start the development server:**
   ```bash
   ng serve
   ```
5. **Open in the browser:** go to `http://localhost:4200/`.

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
