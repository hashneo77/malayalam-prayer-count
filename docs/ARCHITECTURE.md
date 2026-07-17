# Architecture

## System Overview

```
+-------------------+     +-------------------+     +-------------------+
|   Android App     |     |    Web App         |     |   Firebase        |
|   (Kotlin)        |     |    (React + TS)    |     |   Backend         |
+-------------------+     +-------------------+     +-------------------+
|                   |     |                   |     |                   |
| Jetpack Compose   |     | Vite + Tailwind   |     | Authentication    |
| Room Database     |     | Chart.js          |     | Firestore         |
| Hilt DI           |     | Firebase SDK      |     | Cloud Functions   |
| Foreground Svc    |     | Web Speech API    |     | Cloud Storage     |
| whisper.cpp (JNI) |     | Whisper WASM      |     | Firebase Hosting  |
|                   |     |                   |     |                   |
+--------+----------+     +--------+----------+     +--------+----------+
         |                         |                          |
         +-------------------------+--------------------------+
                                   |
                          +--------+----------+
                          |  Prayer Detection |
                          |  Engine           |
                          +-------------------+
                          | Levenshtein Dist  |
                          | Token Similarity  |
                          | Cosine Similarity |
                          | Rolling Buffer    |
                          | Cooldown Logic    |
                          +-------------------+
```

## Android Architecture (MVVM)

```
┌─────────────────────────────────────────────────────────────┐
│  UI Layer (Jetpack Compose)                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐   │
│  │ Login    │ │Dashboard │ │ Prayer   │ │ History/     │   │
│  │ Screen   │ │ Screen   │ │ Session  │ │ Statistics   │   │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └──────┬───────┘   │
│       └─────────────┴────────────┴──────────────┘           │
│                         │                                    │
│  ViewModel Layer                                             │
│  ┌──────────┐ ┌──────────────┐ ┌────────────┐               │
│  │ Auth VM  │ │ PrayerSes VM │ │Dashboard VM│               │
│  └────┬─────┘ └──────┬───────┘ └──────┬─────┘               │
│       └──────────────┴────────────────┘                      │
│                      │                                       │
│  Data Layer                                                  │
│  ┌────────────────┐  ┌────────────────┐                      │
│  │ Room Database  │  │ Firebase Repo  │                      │
│  │ (Offline)      │  │ (Cloud Sync)   │                      │
│  └────────────────┘  └────────────────┘                      │
│                                                              │
│  Service Layer                                               │
│  ┌──────────────────────────────────────┐                    │
│  │ PrayerListeningService (Foreground) │                    │
│  │  ┌──────────┐  ┌──────────────────┐ │                    │
│  │  │ Audio    │  │ Whisper Engine   │ │                    │
│  │  │ Recorder │→ │ (JNI/whisper.cpp)│ │                    │
│  │  └──────────┘  └────────┬─────────┘ │                    │
│  │                         ↓           │                    │
│  │               ┌──────────────────┐  │                    │
│  │               │ Prayer Detector  │  │                    │
│  │               └──────────────────┘  │                    │
│  └──────────────────────────────────────┘                    │
└─────────────────────────────────────────────────────────────┘
```

## Web Architecture

```
┌──────────────────────────────────────────────────┐
│  React App (Vite + TypeScript + Tailwind)         │
│                                                    │
│  Pages: Login | Dashboard | Session | Stats | Hist │
│                    ↓                               │
│  Hooks: useAuth | usePrayerSession | useSpeech     │
│                    ↓                               │
│  Services: authService | firestoreService          │
│                    ↓                               │
│  Utils: PrayerDetector (shared logic)              │
│                                                    │
│  Speech Recognition:                               │
│  Option A: Web Speech API → PrayerDetector         │
│  Option B: Mic → Whisper WASM → PrayerDetector     │
│  Option C: Mic → Cloud Function → PrayerDetector   │
└──────────────────────────────────────────────────┘
```

## Prayer Detection Pipeline

```
Audio Input → Chunk (5s) → Whisper Transcription → Prayer Detector
                                                        │
                                    ┌───────────────────┤
                                    ↓                   ↓
                              Fuzzy Match         Token Match
                              (Levenshtein)       (Set intersection)
                                    │                   │
                                    ↓                   ↓
                              Cosine Sim ←──────── Best Score
                                    │
                                    ↓
                              Confidence ≥ 0.55?
                                    │
                              ┌─────┴─────┐
                              ↓           ↓
                           Yes: Count   No: Skip
                           + Cooldown
```

## Firestore Schema

### users/{userId}
| Field           | Type      | Description                |
|-----------------|-----------|----------------------------|
| displayName     | string    | User display name          |
| email           | string    | User email                 |
| createdAt       | timestamp | Account creation time      |
| lifetimePrayers | number    | Total prayers all time     |
| lifetimeSessions| number    | Total sessions all time    |
| lastUpdated     | timestamp | Last stat update time      |

### prayer_sessions/{sessionId}
| Field          | Type      | Description               |
|----------------|-----------|---------------------------|
| userId         | string    | Owner user ID             |
| startTime      | number    | Session start (epoch ms)  |
| endTime        | number?   | Session end (epoch ms)    |
| prayerCount    | number    | Prayers in this session   |
| durationSeconds| number    | Session duration          |
| createdAt      | number    | Record creation time      |

### daily_stats/{userId_date}
| Field               | Type   | Description              |
|---------------------|--------|--------------------------|
| userId              | string | Owner user ID            |
| date                | string | Date (yyyy-MM-dd)        |
| totalPrayers        | number | Prayers that day         |
| totalSessions       | number | Sessions that day        |
| totalDurationSeconds| number | Total listening time     |

### prayer_history/{recordId}
| Field      | Type   | Description              |
|------------|--------|--------------------------|
| userId     | string | Owner user ID            |
| sessionId  | string | Parent session ID        |
| timestamp  | number | Detection time           |
| transcript | string | Whisper transcript       |
| confidence | number | Detection confidence     |
| prayerType | string | Type of prayer detected  |
