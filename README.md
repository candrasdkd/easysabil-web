# EasySabil Web App

EasySabil is a comprehensive web application for managing community data, census information, order tracking, and attendance logs. 

Built with React, TypeScript, Vite, TailwindCSS, and powered by Firebase Firestore as its backend database.

## Features
- **Sensus Management**: Track and manage families (`families`) and individual members (`sensus`). Supports Bulk Import via Excel with a convenient Rollback feature.
- **Role-Based Access Control**: Access levels and data filtering based on user roles (Admin, Coordinator, Member, etc.) managed via the `users` collection.
- **Orders & Finances**: Handle purchase orders (`orders`) and perform full CRUD operations on available order categories (`category_orders`).
- **Attendance Logging**: Record attendance per session and kelompok, with recap per date range (`attendance_sessions`).
- **Real-Time Analytics**: View aggregated census data directly from Firebase, providing accurate totals and group metrics (replacing external dependencies like SheetDB).
- **Premium UI & Theme**: A uniform, clean blue-themed UI with a modern split-layout design for authentication and improved user flow.

## Tech Stack
- Frontend: React 19, Vite, TypeScript
- Styling: TailwindCSS
- Icons: Lucide React
- Backend & Database: Firebase (Authentication, Firestore)

---

## 🚀 Getting Started

### Prerequisites
Make sure you have Node JS and NPM (or Yarn/PNPM) installed on your machine.
- Node v18+ Recommended

### 1. Installation

Clone the repository and install the dependencies with Yarn (the repo keeps only `yarn.lock`):
```bash
yarn install
```

### 2. Environmental Variables (Firebase Setup)

Because this project relies on Firebase, you must create an environment file to hold your public configuration keys.

1. Create a `.env` file in the root directory.
2. Add your Firebase config variables (you can get these from your Firebase Console under Project Settings -> General -> Your apps -> SDK setup and configuration):

```env
VITE_FIREBASE_API_KEY="your_api_key_here"
VITE_FIREBASE_AUTH_DOMAIN="your_project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your_project_id"
VITE_FIREBASE_STORAGE_BUCKET="your_project.appspot.com"
VITE_FIREBASE_MESSAGING_SENDER_ID="your_sender_id"
VITE_FIREBASE_APP_ID="your_app_id"
```
*(Note: These keys are safe to expose to the frontend, but do not commit the `.env` file to Github).*

### 3. Running Locally

Start the Vite development server:
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 4. Build for Production

To create an optimized production build:
```bash
npm run build
```
The output will be generated in the `/dist` directory.

---

## 📦 Database Structure (Firestore)

The application expects the following collections in your Firebase Firestore:
1. `families`: Stores family heads and units.
2. `sensus`: Stores individual member details, linked to a family via `family_id`.
3. `users`: Stores application users, their roles (e.g., admin), and access permissions.
4. `category_orders`: List of available categories/products for ordering.
5. `orders`: Individual order transactions, containing payment statuses and buyer info.
6. `attendance_sessions`: One document per date and kelompok (`YYYY-MM-DD__kelompok-n`) holding each member's attendance record.
7. `audit_logs`: Who created, changed, imported or deleted what.

> **Security Note**: Aturan keamanan Firestore dikelola di dalam file [`firestore.rules`](./firestore.rules) dan dikonfigurasi melalui [`firebase.json`](./firebase.json). Untuk menerapkan aturan ke Firebase:
> ```bash
> npm run deploy:rules
> ```

## Project Structure

```text
src/
├── components/
│   ├── attendance/  # Absensi: input harian dan rekap
│   ├── audit/       # Daftar audit log
│   ├── census/      # Rekap total sensus
│   ├── common/      # Komponen umum (modal konfirmasi, date picker)
│   ├── dashboard/   # Ringkasan dashboard
│   ├── layout/      # Sidebar dan ProtectedRoute
│   ├── members/     # Daftar, tambah, ubah, dan detail anggota sensus
│   ├── orders/      # Pemesanan: kategori, daftar pesanan, modal
│   └── pwa/         # Prompt install dan update PWA
├── constants/     # Nilai domain tetap (kelompok, jenjang, jenis kelamin, dll.)
├── contexts/      # AuthProvider dan hook useAuth
├── hooks/         # Hook view-model yang dipakai ulang
├── lib/           # Helper tanpa Firebase: peran (roles), format, cache, error, storage
├── pages/         # Entry point per route (lazy-loaded)
├── repositories/  # Semua baca/tulis Firestore dan normalisasi dokumen
├── store/         # State Zustand, cache, invalidasi, dan request guard
└── types/         # Kontrak tipe domain
```

Keep Firestore queries in `repositories`, server-state coordination in `store`, and rendering logic in `components`/`pages`. This separation keeps Firebase details out of the UI and makes domain logic easier to test.

Role checks go through the helpers in `src/lib/roles.ts` (`isAdmin`, `isKelompokScoped`, `canManageOrders`, ...) instead of comparing `profile.status` numbers inline. Keep them in sync with the matching functions in `firestore.rules`.

## Quality Checks

```bash
npm run typecheck
npm run lint
npm run build
```

Run all required checks with `npm run check` before opening a pull request.
