package com.prayercount.malayalam.data.local.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "prayer_records",
    foreignKeys = [
        ForeignKey(
            entity = PrayerSessionEntity::class,
            parentColumns = ["id"],
            childColumns = ["sessionId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index("sessionId")]
)
data class PrayerRecordEntity(
    @PrimaryKey
    val id: String,
    val sessionId: String,
    val timestamp: Long,
    val transcript: String,
    val confidence: Float,
    val prayerType: String,
    val syncedToCloud: Boolean = false
)
