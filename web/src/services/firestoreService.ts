import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { PrayerSession, DailyStats, UserStats, BibleVerse, DailyVerseProgress } from '../types';

export async function savePrayerSession(session: PrayerSession): Promise<void> {
  await setDoc(doc(db, 'prayer_sessions', session.id), {
    userId: session.userId,
    startTime: session.startTime,
    endTime: session.endTime,
    prayerCount: session.prayerCount,
    durationSeconds: session.durationSeconds,
    createdAt: session.createdAt,
  });
}

export async function saveDailyStats(userId: string, stats: DailyStats): Promise<void> {
  await setDoc(
    doc(db, 'daily_stats', `${userId}_${stats.date}`),
    {
      userId,
      date: stats.date,
      totalPrayers: stats.totalPrayers,
      totalSessions: stats.totalSessions,
      totalDurationSeconds: stats.totalDurationSeconds,
    },
    { merge: true }
  );
}

export async function updateUserProfile(
  userId: string,
  displayName: string | null,
  email: string | null
): Promise<void> {
  await setDoc(
    doc(db, 'users', userId),
    {
      displayName: displayName ?? '',
      email: email ?? '',
      createdAt: Date.now(),
      lifetimePrayers: 0,
      lifetimeSessions: 0,
    },
    { merge: true }
  );
}

export async function updateLifetimeStats(
  userId: string,
  totalPrayers: number,
  totalSessions: number
): Promise<void> {
  await setDoc(
    doc(db, 'users', userId),
    {
      lifetimePrayers: totalPrayers,
      lifetimeSessions: totalSessions,
      lastUpdated: Date.now(),
    },
    { merge: true }
  );
}

export async function getUserSessions(
  userId: string,
  maxResults = 50
): Promise<PrayerSession[]> {
  const q = query(
    collection(db, 'prayer_sessions'),
    where('userId', '==', userId),
    orderBy('startTime', 'desc'),
    limit(maxResults)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as PrayerSession[];
}

export async function getUserStats(userId: string): Promise<UserStats> {
  const today = new Date().toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

  const statsQuery = query(
    collection(db, 'daily_stats'),
    where('userId', '==', userId),
    where('date', '>=', monthAgo),
    orderBy('date', 'desc')
  );

  const snapshot = await getDocs(statsQuery);
  const allStats = snapshot.docs.map((d) => d.data() as DailyStats);

  const todayStats = allStats.find((s) => s.date === today);
  const weekStats = allStats.filter((s) => s.date >= weekAgo);
  const monthStats = allStats;

  const userDoc = await getDoc(doc(db, 'users', userId));
  const userData = userDoc.data();

  const daysWithData = monthStats.filter((s) => s.totalPrayers > 0).length;
  const monthTotal = monthStats.reduce((sum, s) => sum + s.totalPrayers, 0);

  let streak = 0;
  const sortedDates = allStats
    .filter((s) => s.totalPrayers > 0)
    .map((s) => s.date)
    .sort()
    .reverse();

  const todayDate = new Date(today);
  for (let i = 0; i < sortedDates.length; i++) {
    const expected = new Date(todayDate);
    expected.setDate(expected.getDate() - i);
    if (sortedDates[i] === expected.toISOString().split('T')[0]) {
      streak++;
    } else {
      break;
    }
  }

  return {
    todayCount: todayStats?.totalPrayers ?? 0,
    weekCount: weekStats.reduce((sum, s) => sum + s.totalPrayers, 0),
    monthCount: monthTotal,
    lifetimeCount: (userData?.lifetimePrayers as number) ?? 0,
    currentStreak: streak,
    averageDaily: daysWithData > 0 ? monthTotal / daysWithData : 0,
  };
}

export async function getDailyStatsRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<DailyStats[]> {
  const q = query(
    collection(db, 'daily_stats'),
    where('userId', '==', userId),
    where('date', '>=', startDate),
    where('date', '<=', endDate),
    orderBy('date', 'asc')
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => d.data() as DailyStats);
}

// ── Daily Bread (Bible Verses) ──

export async function addVerse(verse: BibleVerse): Promise<void> {
  await setDoc(doc(db, 'user_verses', verse.id), verse);
}

export async function deleteVerse(verseId: string): Promise<void> {
  await deleteDoc(doc(db, 'user_verses', verseId));
}

export async function getUserVerses(userId: string): Promise<BibleVerse[]> {
  const q = query(
    collection(db, 'user_verses'),
    where('userId', '==', userId),
    orderBy('createdAt', 'asc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as BibleVerse));
}

export async function getDailyVerseProgress(
  userId: string,
  date: string
): Promise<DailyVerseProgress[]> {
  const q = query(
    collection(db, 'daily_verse_progress'),
    where('userId', '==', userId),
    where('date', '==', date)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as DailyVerseProgress));
}

export async function incrementVerseProgress(
  userId: string,
  verseId: string,
  date: string,
  targetCount: number
): Promise<DailyVerseProgress> {
  const progressId = `${userId}_${verseId}_${date}`;
  const ref = doc(db, 'daily_verse_progress', progressId);
  const existing = await getDoc(ref);

  if (existing.exists()) {
    const data = existing.data() as DailyVerseProgress;
    const newCount = data.currentCount + 1;
    const completed = newCount >= targetCount;
    await setDoc(ref, { currentCount: newCount, completed }, { merge: true });
    return { ...data, id: progressId, currentCount: newCount, completed };
  } else {
    const progress: DailyVerseProgress = {
      id: progressId,
      userId,
      verseId,
      date,
      currentCount: 1,
      targetCount,
      completed: 1 >= targetCount,
    };
    await setDoc(ref, progress);
    return progress;
  }
}

export async function decrementVerseProgress(
  userId: string,
  verseId: string,
  date: string,
  targetCount: number
): Promise<DailyVerseProgress> {
  const progressId = `${userId}_${verseId}_${date}`;
  const ref = doc(db, 'daily_verse_progress', progressId);
  const existing = await getDoc(ref);

  if (existing.exists()) {
    const data = existing.data() as DailyVerseProgress;
    const newCount = Math.max(0, data.currentCount - 1);
    const completed = newCount >= targetCount;
    await setDoc(ref, { currentCount: newCount, completed }, { merge: true });
    return { ...data, id: progressId, currentCount: newCount, completed };
  }

  return {
    id: progressId, userId, verseId, date,
    currentCount: 0, targetCount, completed: false,
  };
}
