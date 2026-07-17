export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface PrayerSession {
  id: string;
  userId: string;
  startTime: number;
  endTime: number | null;
  prayerCount: number;
  durationSeconds: number;
  isActive: boolean;
  createdAt: number;
}

export interface PrayerRecord {
  id: string;
  sessionId: string;
  timestamp: number;
  transcript: string;
  confidence: number;
  prayerType: string;
}

export interface DailyStats {
  date: string;
  userId: string;
  totalPrayers: number;
  totalSessions: number;
  totalDurationSeconds: number;
}

export interface UserStats {
  todayCount: number;
  weekCount: number;
  monthCount: number;
  lifetimeCount: number;
  currentStreak: number;
  averageDaily: number;
}

export interface DetectionResult {
  detected: boolean;
  confidence: number;
  prayerType: string;
  matchedPhrase: string;
}

export type SessionState =
  | { type: 'idle' }
  | { type: 'loading_model' }
  | { type: 'ready' }
  | { type: 'listening' }
  | { type: 'error'; message: string };

export const PrayerType = {
  HAIL_MARY: 'hail_mary',
  UNKNOWN: 'unknown',
} as const;

export interface BibleVerse {
  id: string;
  userId: string;
  verseText: string;
  reference: string;
  targetCount: number;
  createdAt: number;
}

export interface DailyVerseProgress {
  id: string;
  userId: string;
  verseId: string;
  date: string;
  currentCount: number;
  targetCount: number;
  completed: boolean;
}
