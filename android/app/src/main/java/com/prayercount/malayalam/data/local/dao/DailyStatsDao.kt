package com.prayercount.malayalam.data.local.dao

import androidx.room.*
import com.prayercount.malayalam.data.local.entity.DailyStatsEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface DailyStatsDao {

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrUpdate(stats: DailyStatsEntity)

    @Query("SELECT * FROM daily_stats WHERE date = :date AND userId = :userId")
    suspend fun getStatsForDate(date: String, userId: String): DailyStatsEntity?

    @Query("""
        SELECT * FROM daily_stats
        WHERE userId = :userId
        ORDER BY date DESC
        LIMIT :days
    """)
    fun getRecentStats(userId: String, days: Int = 30): Flow<List<DailyStatsEntity>>

    @Query("""
        SELECT * FROM daily_stats
        WHERE userId = :userId AND date BETWEEN :startDate AND :endDate
        ORDER BY date ASC
    """)
    fun getStatsBetween(
        userId: String,
        startDate: String,
        endDate: String
    ): Flow<List<DailyStatsEntity>>

    @Query("SELECT SUM(totalPrayers) FROM daily_stats WHERE userId = :userId")
    fun getLifetimeTotal(userId: String): Flow<Int?>

    @Query("""
        SELECT COUNT(*) FROM (
            SELECT date FROM daily_stats
            WHERE userId = :userId AND totalPrayers > 0
            ORDER BY date DESC
        )
        WHERE date >= date('now', '-' || (
            SELECT COUNT(*) FROM daily_stats d2
            WHERE d2.userId = :userId AND d2.totalPrayers > 0
            AND d2.date <= daily_stats.date
            AND NOT EXISTS (
                SELECT 1 FROM daily_stats d3
                WHERE d3.userId = :userId AND d3.totalPrayers = 0
                AND d3.date > d2.date AND d3.date < daily_stats.date
            )
        ) || ' days')
    """)
    fun getCurrentStreak(userId: String): Flow<Int?>

    @Query("SELECT * FROM daily_stats WHERE syncedToCloud = 0")
    suspend fun getUnsyncedStats(): List<DailyStatsEntity>
}
