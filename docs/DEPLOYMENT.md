# Deployment Guide

## Prerequisites

- Node.js 20+
- Android Studio (Hedgehog or later)
- Android NDK r25+ (for whisper.cpp)
- CMake 3.22.1+
- Firebase CLI (`npm install -g firebase-tools`)
- A Firebase project (see FIREBASE_SETUP.md)

## Web Application Deployment

### 1. Install Dependencies
```bash
cd web
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env.local
# Edit .env.local with your Firebase config values
```

### 3. Build
```bash
npm run build
```

### 4. Deploy to Firebase Hosting
```bash
cd ../firebase
firebase login
firebase deploy --only hosting
```

Your web app will be available at `https://your-project.web.app`

### 5. Run Locally (Development)
```bash
cd web
npm run dev
# Open http://localhost:3000
```

## Android Application Build

### 1. Set Up whisper.cpp

```bash
cd android/app/src/main/cpp

# Clone whisper.cpp
git clone https://github.com/ggerganov/whisper.cpp.git

# Download Malayalam-capable model
cd whisper.cpp/models
# Download ggml-small model (recommended for Malayalam)
# Place as: android/app/src/main/assets/ggml-small-ml.bin
```

### 2. Download Whisper Model

Download a Whisper model that supports Malayalam:
- **Recommended**: `ggml-small.bin` (~466 MB) — best accuracy/size balance
- **Lightweight**: `ggml-base.bin` (~142 MB) — faster, less accurate
- **High quality**: `ggml-medium.bin` (~1.5 GB) — most accurate

Place the model file in:
```
android/app/src/main/assets/ggml-small-ml.bin
```

### 3. Configure Firebase for Android

1. Download `google-services.json` from Firebase Console
2. Place in `android/app/google-services.json`

### 4. Build APK

```bash
cd android

# Debug build
./gradlew assembleDebug
# Output: app/build/outputs/apk/debug/app-debug.apk

# Release build (requires signing config)
./gradlew assembleRelease
# Output: app/build/outputs/apk/release/app-release.apk
```

### 5. Generate Signed APK

1. In Android Studio: **Build** > **Generate Signed Bundle/APK**
2. Select **APK**
3. Create or select a keystore
4. Choose **release** build type
5. Click **Finish**

### 6. Install on Device

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Firebase Backend Deployment

### 1. Deploy Everything
```bash
cd firebase
firebase deploy
```

### 2. Deploy Individual Components
```bash
# Security Rules
firebase deploy --only firestore:rules
firebase deploy --only storage

# Indexes
firebase deploy --only firestore:indexes

# Cloud Functions
cd functions && npm install && cd ..
firebase deploy --only functions

# Hosting
firebase deploy --only hosting
```

### 3. Cloud Functions Setup

```bash
cd firebase/functions
npm install
npm run build
cd ..
firebase deploy --only functions
```

## Whisper Model Setup for Cloud Processing

If using Option B (cloud-based Whisper processing):

1. Set up a Cloud Run container with Whisper
2. Update the Cloud Function endpoint
3. Store API keys in Firebase Functions config:
```bash
firebase functions:config:set whisper.endpoint="https://your-whisper-service.run.app"
```

## Testing

### Web Tests
```bash
cd web
npm run test:run
```

### Android Tests
```bash
cd android
./gradlew test
```

## Monitoring

- **Firebase Console**: Monitor authentication, database, and function usage
- **Cloud Functions logs**: `firebase functions:log`
- **Crashlytics**: Add Firebase Crashlytics for crash reporting (optional)

## Production Checklist

- [ ] Firebase security rules deployed
- [ ] Firestore indexes deployed
- [ ] Cloud Functions deployed
- [ ] Web app built and deployed to Hosting
- [ ] Android APK signed and tested
- [ ] `google-services.json` configured for Android
- [ ] `.env.local` configured for web
- [ ] Whisper model downloaded and placed correctly
- [ ] Authentication providers enabled in Firebase
- [ ] Domain authorized in Firebase Auth
- [ ] Cloud Storage rules deployed
