# CampusFix

CampusFix is an Ionic + Angular Android application for reporting campus maintenance issues. Its backend is a Node.js/Express REST API using a protected SQLite database. The Android client uses the API only; it never accesses the database file directly.

## Architecture

`Ionic Android app -> HTTPS Tailscale Funnel URL (demo/production) -> Express REST API -> SQLite database`

For browser development, the API default is `http://localhost:3000/api`. The Android app has a **Server connection** screen for a LAN address during development and for the Funnel HTTPS address later.

## Mobile features

- Camera evidence and GPS location capture with map handoff
- Native filesystem evidence saving and haptic feedback
- RESTful create, read, update, delete, photo-upload, and status APIs
- Offline drafts and retryable evidence uploads

## Test accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@campusfix.test` | `Student123!` |
| Admin | `admin@campusfix.test` | `Admin123!` |

## SQLite storage

The SQLite file is created automatically at `server/data/campusfix.db`. It is excluded from Git and is served only through the Express API—never as a static file or direct client download.

## Install and run locally

1. Install the API dependencies and start the backend:

   ```powershell
   cd server
   npm install
   npm start
   ```

2. In another terminal, install and run the Ionic app in a browser:

   ```powershell
   npm install
   ionic serve
   ```

3. Check that SQLite is available:

   ```powershell
   curl http://localhost:3000/api/health
   ```

The first API startup creates the database, creates the student/admin accounts, and ensures sample reports exist with **Pending**, **In Progress**, and **Resolved** statuses.

## API endpoints

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/reports`
- `POST /api/reports`
- `GET /api/reports/:id`
- `PUT /api/reports/:id`
- `DELETE /api/reports/:id`
- `PATCH /api/reports/:id/status`
- `POST /api/reports/:id/photos`

All report endpoints require `Authorization: Bearer <token>` from `POST /api/auth/login`.

## Test the API

After starting the backend, run the automated local CRUD smoke test:

```powershell
cd server
npm run test:api
```

It signs in as student and admin, creates, reads, updates, uploads a test photo to, changes the status of, and deletes temporary reports. It leaves the seed data untouched.

## Build the Android APK

```powershell
npm run build
npx cap sync android
cd android
$env:JAVA_HOME='C:\Users\jaxim\.jdks\jbr-21.0.11'
.\gradlew.bat assembleDebug --no-daemon --console=plain
```

The APK is created at `android\app\build\outputs\apk\debug\app-debug.apk`.

## Tailscale Funnel

Do not replace the production API URL yet. Once a Funnel URL is available, set the production value in `src/environments/environment.prod.ts` to:

```ts
apiBaseUrl: 'https://your-funnel-url.ts.net/api'
```

Then set the same address in the Android app's **Server connection** screen for a running build.

## Git hygiene

`server/data/*.db`, SQLite WAL/journal files, `.env`, uploaded evidence, and Android build outputs are ignored. Commit source changes and `server/.env.example`, never the database file or production secrets.
