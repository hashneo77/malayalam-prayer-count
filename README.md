# Malayalam Prayer Count

Automatically count Malayalam Hail Mary prayers using speech recognition powered by Whisper AI.

## Features

- Real-time Malayalam speech recognition using whisper.cpp
- Automatic prayer counting with fuzzy matching
- Works in background with foreground notification (Android)
- Daily, weekly, monthly, and lifetime statistics
- Prayer streak tracking
- Cloud sync via Firebase
- Offline-first architecture
- Privacy-focused — all speech processing happens on-device

## Project Structure

```
Malayalam Prayer Count/
├── android/                  # Android app (Kotlin + Jetpack Compose)
│   └── app/src/main/
│       ├── java/.../         # Kotlin source code
│       │   ├── data/         # Room DB, Firebase, models
│       │   ├── di/           # Hilt dependency injection
│       │   ├── service/      # Foreground listening service
│       │   ├── speech/       # Whisper engine, audio, detector
│       │   ├── ui/           # Compose screens and components
│       │   └── viewmodel/    # MVVM ViewModels
│       ├── cpp/              # whisper.cpp JNI bridge
│       └── res/              # Android resources
├── web/                      # Web app (React + TypeScript + Vite)
│   └── src/
│       ├── components/       # Reusable UI components
│       ├── pages/            # Route pages
│       ├── hooks/            # React hooks
│       ├── services/         # Firebase services
│       ├── utils/            # Prayer detector
│       └── types/            # TypeScript types
├── firebase/                 # Firebase configuration
│   ├── functions/            # Cloud Functions
│   ├── firestore.rules       # Security rules
│   ├── firestore.indexes.json
│   └── storage.rules
└── docs/                     # Documentation
    ├── ARCHITECTURE.md       # System architecture
    ├── DEPLOYMENT.md         # Deployment guide
    └── FIREBASE_SETUP.md     # Firebase setup guide
```

## Quick Start

### Web App
```bash
cd web
npm install
cp .env.example .env.local  # Add your Firebase config
npm run dev
```

### Android App
1. Open `android/` in Android Studio
2. Add `google-services.json` to `android/app/`
3. Set up whisper.cpp (see docs/DEPLOYMENT.md)
4. Build and run

### Firebase
```bash
cd firebase
firebase login
firebase deploy
```

## Technology Stack

| Component | Technology |
|-----------|-----------|
| Android UI | Jetpack Compose + Material 3 |
| Android Architecture | MVVM + Hilt + Room + Coroutines |
| Speech Recognition | whisper.cpp (on-device) |
| Web Frontend | React + TypeScript + Vite + Tailwind CSS |
| Web Speech | Web Speech API / Whisper WASM |
| Backend | Firebase (Auth, Firestore, Functions, Hosting) |
| Charts | Chart.js (web) / Custom Canvas (Android) |

## Prayer Detection

The system detects Malayalam Hail Mary prayers using:

1. **Exact matching** — direct string comparison
2. **Fuzzy matching** — Levenshtein distance with sliding window
3. **Token matching** — set intersection of word tokens
4. **Cosine similarity** — character-frequency vector comparison

Key phrases detected:
- നന്മ നിറഞ്ഞ മറിയമേ (Hail Mary)
- പരിശുദ്ധ മറിയമേ (Holy Mary)
- കർത്താവ് നിന്നോടുകൂടെ (The Lord is with you)
- And more...

Features:
- Confidence threshold (0.55) prevents false positives
- 8-second cooldown prevents double counting
- Two-part detection (start phrase + end phrase = 1 prayer)
- Rolling transcript buffer for context

## Testing

```bash
# Web tests
cd web && npm run test:run

# Android tests
cd android && ./gradlew test
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — system design and data models
- [Deployment](docs/DEPLOYMENT.md) — step-by-step deployment guide
- [Firebase Setup](docs/FIREBASE_SETUP.md) — Firebase project configuration

## Future Roadmap

- Multiple prayer types (Our Father, Glory Be, Rosary mode)
- Custom prayer creation
- Voice profile recognition
- Community prayer sessions
- Apple Watch / Wear OS companion
