# Qirotec HRMS

Combined repository containing the Qirotec HRMS React Native mobile application and Node.js/Express backend.

## Repository Structure

```text
qirotec-hrms/
├── mobile-app/    # React Native CLI mobile app (Android / iOS)
├── backend/       # Node.js + Express + Mongoose + Socket.IO + FCM API
├── README.md
└── .gitignore
```

## Backend (`backend/`)

- **Requirements:** Node.js `>=22.0.0`, MongoDB `8.0`
- **Setup:**
  1. `cd backend && npm ci`
  2. Copy `.env.example` to `.env.development` (local) or configure Render environment variables (production).
- **Commands:**
  - Start: `npm start`
  - Dev: `npm run dev`
  - Tests: `npm test`

## Mobile App (`mobile-app/`)

- **Requirements:** Node.js `>=22.11.0`, Android SDK / JDK 17+
- **Setup:**
  1. `cd mobile-app && npm ci`
  2. Place `google-services.json` in `mobile-app/android/app/` for Firebase Cloud Messaging.
- **Commands:**
  - Metro: `npm start`
  - Android: `npm run android`
  - Lint / Tests: `npm run lint` / `npm test`
