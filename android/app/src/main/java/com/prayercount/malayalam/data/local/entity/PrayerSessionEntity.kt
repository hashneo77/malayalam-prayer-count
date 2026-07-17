package com.prayercount.malayalam.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "prayer_sessions")
data class PrayerSessionEntity(
    @PrimaryKey
    val id: String,
    val userId: String,
    val startTime: Long,
    val endTime: Long? = null,
    val prayerCount: Int = 0,
    val durationSeconds: Long = 0,
    val isActive: Boolean = true,
    val syncedToCloud: Boolean = false,
    val createdAt: Long = System.currentTimeMillis()
)
