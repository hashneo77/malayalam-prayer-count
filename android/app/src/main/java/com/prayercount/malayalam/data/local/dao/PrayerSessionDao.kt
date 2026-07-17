package com.prayercount.malayalam.data.local.dao

import androidx.room.*
import com.prayercount.malayalam.data.local.entity.PrayerRecordEntity
import com.prayercount.malayalam.data.local.entity.PrayerSessionEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface PrayerSessionDao {

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSession(session: PrayerSessionEntity)

    @Update
    suspend fun updateSession(session: PrayerSessionEntity)

    @Query("SELECT * FROM prayer_sessions WHERE id = :sessionId")
    suspend fun getSessionById(sessionId: String): PrayerSessionEntity?

    @Query("SELECT * FROM prayer_sessions WHERE isActive = 1 LIMIT 1")
    suspend fun getActiveSession(): PrayerSessionEntity?

    @Query("SELECT * FROM prayer_sessions WHERE userId = :userId ORDER BY startTime DESC")
    fun getSessionsByUser(userId: String): Flow<List<PrayerSessionEntity>>

    @Query("SELECT * FROM prayer_sessions WHERE userId = :userId ORDER BY startTime DESC LIMIT :limit")
    fun getRecentSessions(userId: String, limit: Int = 20): Flow<List<PrayerSessionEntity>>

    @Query("SELECT * FROM prayer_sessions WHERE syncedToCloud = 0")
    suspend fun getUnsyncedSessions(): List<PrayerSessionEntity>

    @Query("SELECT SUM(prayerCount) FROM prayer_sessions WHERE userId = :userId")
    fun getLifetimeCount(userId: String): Flow<Int?>

    @Query("""
        SELECT SUM(prayerCount) FROM prayer_sessions
        WHERE userId = :userId AND startTime >= :startOfDay
    """)
    fun getDailyCount(userId: String, startOfDay: Long): Flow<Int?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPrayerRecord(record: PrayerRecordEntity)

    @Query("SELECT * FROM prayer_records WHERE sessionId = :sessionId ORDER BY timestamp ASC")
    fun getRecordsBySession(sessionId: String): Flow<List<PrayerRecordEntity>>

    @Delete
    suspend fun deleteSession(session: PrayerSessionEntity)
}
