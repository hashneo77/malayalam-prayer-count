import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { useAuth } from '../hooks/useAuth';
import { getUserSessions } from '../services/firestoreService';
import { PrayerSession } from '../types';

interface DayGroup {
  date: string;
  label: string;
  sessions: PrayerSession[];
  totalPrayers: number;
  totalDuration: number;
}

export function History() {
  const { user } = useAuth();
  const [days, setDays] = useState<DayGroup[]>([]);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getUserSessions(user.uid, 200).then((sessions) => {
      const grouped = groupByDay(sessions);
      setDays(grouped);
      setLoading(false);
    });
  }, [user]);

  return (
    <Layout>
      <div className="max-w-lg mx-auto space-y-4 pb-20">
        <h1 className="text-2xl font-bold text-gray-800">Prayer History</h1>

        {loading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-prayer-purple mx-auto" />
          </div>
        )}

        {!loading && days.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-lg">No prayer history yet</p>
            <p className="text-sm mt-1">Start a prayer session to see your history</p>
          </div>
        )}

        {days.map((day) => {
          const isExpanded = expandedDate === day.date;
          return (
            <div key={day.date} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setExpandedDate(isExpanded ? null : day.date)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition"
              >
                <div className="text-left">
                  <p className="font-medium text-gray-800">{day.label}</p>
                  <p className="text-xs text-gray-400">
                    {day.sessions.length} session{day.sessions.length !== 1 ? 's' : ''}
                    {' · '}
                    {formatDuration(day.totalDuration)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xl font-bold text-prayer-purple">{day.totalPrayers}</span>
                    <span className="text-xs text-gray-400 block">prayers</span>
                  </div>
                  <svg
                    className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-gray-100 divide-y divide-gray-50">
                  {day.sessions.map((session, i) => (
                    <div key={session.id} className="px-4 py-3 bg-gray-50/50">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-sm text-gray-700">
                            Session {day.sessions.length - i}
                          </p>
                          <p className="text-xs text-gray-400">
                            {formatTime(session.startTime)}
                            {session.endTime ? ` - ${formatTime(session.endTime)}` : ''}
                            {' · '}
                            {formatDuration(session.durationSeconds)}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-lg font-semibold text-prayer-purple">
                            {session.prayerCount}
                          </span>
                          <span className="text-xs text-gray-400 block">prayers</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Layout>
  );
}

function groupByDay(sessions: PrayerSession[]): DayGroup[] {
  const map = new Map<string, PrayerSession[]>();

  for (const s of sessions) {
    const date = new Date(s.startTime).toISOString().split('T')[0];
    if (!map.has(date)) map.set(date, []);
    map.get(date)!.push(s);
  }

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, sessions]) => ({
      date,
      label: date === today ? 'Today' : date === yesterday ? 'Yesterday' : formatDate(date),
      sessions,
      totalPrayers: sessions.reduce((s, x) => s + x.prayerCount, 0),
      totalDuration: sessions.reduce((s, x) => s + x.durationSeconds, 0),
    }));
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}
