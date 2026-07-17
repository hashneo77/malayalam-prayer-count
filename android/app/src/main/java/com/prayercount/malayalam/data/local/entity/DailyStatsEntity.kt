package com.prayercount.malayalam.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "daily_stats")
data class DailyStatsEntity(
    @PrimaryKey
    val date: String, // yyyy-MM-dd
    val userId: String,
    val totalPrayers: Int = 0,
    val totalSessions: Int = 0,
    val totalDurationSeconds: Long = 0,
    val syncedToCloud: Boolean = false
)
