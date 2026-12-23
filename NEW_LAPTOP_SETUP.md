# AI Study Planner - New Laptop Setup Guide

This archive contains the complete source code, environment files (`.env*`), Firebase & Android signing configs (`google-services.json`, `debug.keystore`), local H2 databases (`backend/data/`), uploaded files (`backend/uploads/`), `.project-memory/`, and `.git/` history - **without** `node_modules` or platform-specific build caches.

## 1. Prerequisites on the New Laptop
- **Node.js (v20+ LTS)** and **npm**
- **Java 17 JDK** (`java -version`)
- **Android Studio / Android SDK + ADB** (needed for building or running the Mobile app)

## 2. Included Environment & Config Files
Already copied inside this archive:
- `backend/.env`
- `frontend/.env.local` & `frontend/.env.production`
- `mobile/.env`
- `mobile/android/app/google-services.json`
- `mobile/android/app/debug.keystore`
- `mobile/android/local.properties` -> **Action needed if building Android on the new laptop:** update `sdk.dir=` inside `mobile/android/local.properties` to your new laptop's Android SDK path (or delete `local.properties` so Android Studio / `ANDROID_HOME` regenerates it).

## 3. Install Dependencies on the New Laptop
### Frontend (`frontend/`)
```bash
cd frontend
npm install
```

### Mobile (`mobile/`)
```bash
cd mobile
npm install
```

### Backend (`backend/`)
No `npm install` needed; Maven Wrapper (`mvnw.cmd` on Windows, `./mvnw` on macOS/Linux) resolves Java dependencies automatically on first run:
```bash
cd backend
# Windows:
.\mvnw.cmd dependency:resolve
# macOS / Linux:
./mvnw dependency:resolve
```

## 4. Run Locally
- **Web + Backend together (Windows):** Double-click or run `start-project.bat` from the project root (after running `npm install` in `frontend/`).
- **Backend only (Windows):** `cd backend && .\start-local.cmd` (auto-loads `backend/.env` with `local` H2 profile on port `8080`).
- **Backend only (macOS/Linux):** `cd backend && set -a && source .env && set +a && SPRING_PROFILES_ACTIVE=local ./mvnw spring-boot:run`
- **Frontend only:** `cd frontend && npm run dev` (runs on `http://localhost:3000`).
- **Mobile Android:** Connect device / emulator and run `.\run-mobile.ps1` (Windows) or `cd mobile && npx react-native run-android` (after updating/removing `mobile/android/local.properties`).