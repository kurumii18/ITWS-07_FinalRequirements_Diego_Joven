# CampusFix

CampusFix is an Ionic + Angular Android application for reporting campus maintenance issues. The mobile client uses a Node.js/Express REST API backed by a protected SQLite database; it never accesses the database file directly.

## Same-Wi-Fi architecture

`Ionic Android phone -> laptop LAN IP over HTTP -> Express REST API -> SQLite database`

The current detected laptop LAN API URL is:

```text
http://192.168.1.101:3000/api
```

Both the phone and laptop must be connected to the same Wi-Fi network. If the laptop receives another LAN IP address, update `src/environments/environment.ts`, `src/environments/environment.prod.ts`, and `server/.env`, then rebuild the Android app.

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

The SQLite file is created automatically at `server/data/campusfix.db`. It is excluded from Git and is served only through the Express API, never as a static file or direct client download.

## Run the local demo

1. Connect the phone and laptop to the same Wi-Fi.
2. Start the API on the laptop:

   ```powershell
   cd server
   npm install
   npm start
   ```

   The API listens on port `3000` and all laptop network interfaces.

3. Confirm the API on the laptop:

   ```powershell
   curl http://localhost:3000/api/health
   curl http://192.168.1.101:3000/api/health
   ```

4. Build and run the Ionic Android app. It already uses `http://192.168.1.101:3000/api`.
5. If the Wi-Fi IP changes, use the app's **Server connection** screen for a running build, or update both Ionic environment files before rebuilding.

### Android HTTP setting

`android/app/src/main/AndroidManifest.xml` contains `android:usesCleartextTraffic="true"`. This is the minimum Capacitor/Android setting that permits HTTP only for this local same-Wi-Fi demo. Use HTTPS for any internet-facing deployment.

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

## Test SQLite CRUD

After starting the backend, run:

```powershell
cd server
npm run test:api
```

It verifies health, login, create, read, update, photo upload, admin status update, delete, and list operations against SQLite. Seed data includes reports with **Pending**, **In Progress**, and **Resolved** statuses.

## Build the Android APK

```powershell
npm run build
npx cap sync android
cd android
$env:JAVA_HOME='C:\Users\jaxim\.jdks\jbr-21.0.11'
.\gradlew.bat assembleDebug --no-daemon --console=plain
```

The APK is created at `android\app\build\outputs\apk\debug\app-debug.apk`.

## Git hygiene

`server/data/*.db`, SQLite WAL/journal files, `.env`, uploaded evidence, and Android build outputs are ignored. Commit source changes and `server/.env.example`, never the database file or production secrets.
