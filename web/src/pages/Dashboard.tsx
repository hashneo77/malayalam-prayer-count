import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { StatsCard } from '../components/StatsCard';
import { PrayerChart } from '../components/PrayerChart';
import { useAuth } from '../hooks/useAuth';
import { getUserStats, getDailyStatsRange } from '../services/firestoreService';
import { UserStats, DailyStats } from '../types';

export function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<UserStats>({
    todayCount: 0,
    weekCount: 0,
    monthCount: 0,
    lifetimeCount: 0,
    currentStreak: 0,
    averageDaily: 0,
  });
  const [weeklyData, setWeeklyData] = useState<DailyStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const loadData = async () => {
      try {
        const userStats = await getUserStats(user.uid);
        setStats(userStats);

        const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
        const today = new Date().toISOString().split('T')[0];
        const weekly = await getDailyStatsRange(user.uid, weekAgo, today);
        setWeeklyData(weekly);
      } catch (err) {
        console.error('Failed to load stats:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user]);

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-prayer-purple" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6 pb-20">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
          <Link
            to="/session"
            className="bg-prayer-purple text-white px-6 py-2 rounded-lg font-medium hover:bg-prayer-purple/90 transition flex items-center gap-2"
          >
            Start Prayer
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <StatsCard title="Today" value={stats.todayCount} />
          <StatsCard title="This Week" value={stats.weekCount} />
          <StatsCard title="This Month" value={stats.monthCount} />
          <StatsCard title="Lifetime" value={stats.lifetimeCount} />
          <StatsCard
            title="Streak"
            value={stats.currentStreak}
            subtitle="days"
          />
          <StatsCard
            title="Daily Avg"
            value={stats.averageDaily.toFixed(1)}
            subtitle="prayers/day"
          />
        </div>

        <PrayerChart
          data={weeklyData.map((d) => ({
            label: d.date.slice(5),
            value: d.totalPrayers,
          }))}
          title="This Week"
        />
      </div>
    </Layout>
  );
}
