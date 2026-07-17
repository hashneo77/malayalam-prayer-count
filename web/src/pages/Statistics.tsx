import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { StatsCard } from '../components/StatsCard';
import { PrayerChart } from '../components/PrayerChart';
import { useAuth } from '../hooks/useAuth';
import { getUserStats, getDailyStatsRange } from '../services/firestoreService';
import { UserStats, DailyStats } from '../types';

export function Statistics() {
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
  const [monthlyData, setMonthlyData] = useState<DailyStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const loadData = async () => {
      try {
        const userStats = await getUserStats(user.uid);
        setStats(userStats);

        const today = new Date().toISOString().split('T')[0];
        const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
        const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

        const [weekly, monthly] = await Promise.all([
          getDailyStatsRange(user.uid, weekAgo, today),
          getDailyStatsRange(user.uid, monthAgo, today),
        ]);

        setWeeklyData(weekly);
        setMonthlyData(monthly);
      } catch (err) {
        console.error('Failed to load statistics:', err);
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
        <h1 className="text-2xl font-bold text-gray-800">Statistics</h1>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <StatsCard title="Today" value={stats.todayCount} />
          <StatsCard title="Lifetime" value={stats.lifetimeCount} />
          <StatsCard
            title="Streak"
            value={stats.currentStreak}
            subtitle="days"
          />
          <StatsCard
            title="Daily Average"
            value={stats.averageDaily.toFixed(1)}
            subtitle="prayers/day"
          />
          <StatsCard title="This Week" value={stats.weekCount} />
          <StatsCard title="This Month" value={stats.monthCount} />
        </div>

        <PrayerChart
          data={weeklyData.map((d) => ({
            label: d.date.slice(5),
            value: d.totalPrayers,
          }))}
          title="Weekly Overview"
        />

        <PrayerChart
          data={monthlyData.map((d) => ({
            label: d.date.slice(5),
            value: d.totalPrayers,
          }))}
          title="Monthly Overview"
          color="#7D5260"
        />
      </div>
    </Layout>
  );
}
