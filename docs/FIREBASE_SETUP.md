# Firebase Setup Guide

## 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add Project"
3. Name: `malayalam-prayer-count`
4. Enable Google Analytics (optional)
5. Click "Create Project"

## 2. Enable Authentication

1. Go to **Authentication** > **Sign-in method**
2. Enable **Email/Password**
3. Enable **Google** sign-in
4. Add your web domain to **Authorized domains**

## 3. Create Firestore Database

1. Go to **Firestore Database**
2. Click "Create Database"
3. Select **Production mode**
4. Choose your preferred region (e.g., `us-central1`)
5. Click "Enable"

## 4. Deploy Security Rules

```bash
cd firebase
firebase deploy --only firestore:rules
firebase deploy --only storage
```

## 5. Deploy Indexes

```bash
firebase deploy --only firestore:indexes
```

## 6. Set Up Cloud Storage

1. Go to **Storage**
2. Click "Get Started"
3. Choose the same region as Firestore
4. Upload the Whisper model to `models/` folder (if using cloud models)

## 7. Register Apps

### Web App
1. Go to **Project Settings** > **General**
2. Click the web icon (`</>`)
3. Register app name: `malayalam-prayer-count-web`
4. Copy the Firebase config object
5. Create `web/.env.local`:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

### Android App
1. Go to **Project Settings** > **General**
2. Click the Android icon
3. Package name: `com.prayercount.malayalam`
4. App nickname: `Malayalam Prayer Count`
5. SHA-1: Get from `./gradlew signingReport` in Android Studio
6. Download `google-services.json`
7. Place it in `android/app/google-services.json`

## 8. Deploy Cloud Functions

```bash
cd firebase/functions
npm install
cd ..
firebase deploy --only functions
```

## 9. Deploy Web App to Firebase Hosting

```bash
cd web
npm install
npm run build
cd ../firebase
firebase deploy --only hosting
```

## 10. Firestore Collections (auto-created)

The following collections are created automatically when the app runs:

- `users` — User profiles
- `prayer_sessions` — Individual prayer sessions
- `daily_stats` — Daily aggregated statistics
- `prayer_history` — Individual prayer detection records
- `lifetime_stats` — Lifetime aggregated statistics

## Environment Variables

### Web App (`web/.env.local`)
```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### Android App
Place `google-services.json` in `android/app/` directory.
