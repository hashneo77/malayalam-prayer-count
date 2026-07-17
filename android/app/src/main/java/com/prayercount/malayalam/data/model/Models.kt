package com.prayercount.malayalam.data.model

data class PrayerSession(
    val id: String = "",
    val userId: String = "",
    val startTime: Long = 0,
    val endTime: Long? = null,
    val prayerCount: Int = 0,
    val durationSeconds: Long = 0,
    val isActive: Boolean = false
)

data class PrayerRecord(
    val id: String = "",
    val sessionId: String = "",
    val timestamp: Long = 0,
    val transcript: String = "",
    val confidence: Float = 0f,
    val prayerType: String = PrayerType.HAIL_MARY
)

data class UserStats(
    val todayCount: Int = 0,
    val weekCount: Int = 0,
    val monthCount: Int = 0,
    val lifetimeCount: Int = 0,
    val currentStreak: Int = 0,
    val averageDaily: Float = 0f
)

data class DailyStats(
    val date: String = "",
    val totalPrayers: Int = 0,
    val totalSessions: Int = 0,
    val totalDurationSeconds: Long = 0
)

data class DetectionResult(
    val detected: Boolean,
    val confidence: Float,
    val prayerType: String,
    val matchedPhrase: String
)

object PrayerType {
    const val HAIL_MARY = "hail_mary"
    const val UNKNOWN = "unknown"
}

sealed class SessionState {
    data object Idle : SessionState()
    data object LoadingModel : SessionState()
    data object Ready : SessionState()
    data object Listening : SessionState()
    data class Error(val message: String) : SessionState()
}
