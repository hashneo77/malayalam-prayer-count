package com.prayercount.malayalam.data.remote

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import com.prayercount.malayalam.data.local.entity.DailyStatsEntity
import com.prayercount.malayalam.data.local.entity.PrayerSessionEntity
import kotlinx.coroutines.tasks.await
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class FirebaseRepository @Inject constructor(
    private val auth: FirebaseAuth,
    private val firestore: FirebaseFirestore
) {
    private val usersCollection get() = firestore.collection("users")
    private val sessionsCollection get() = firestore.collection("prayer_sessions")
    private val statsCollection get() = firestore.collection("daily_stats")

    val currentUserId: String? get() = auth.currentUser?.uid

    suspend fun syncSession(session: PrayerSessionEntity) {
        val userId = currentUserId ?: return
        sessionsCollection
            .document(session.id)
            .set(
                mapOf(
                    "userId" to userId,
                    "startTime" to session.startTime,
                    "endTime" to session.endTime,
                    "prayerCount" to session.prayerCount,
                    "durationSeconds" to session.durationSeconds,
                    "createdAt" to session.createdAt
                )
            )
            .await()
    }

    suspend fun syncDailyStats(stats: DailyStatsEntity) {
        val userId = currentUserId ?: return
        statsCollection
            .document("${userId}_${stats.date}")
            .set(
                mapOf(
                    "userId" to userId,
                    "date" to stats.date,
                    "totalPrayers" to stats.totalPrayers,
                    "totalSessions" to stats.totalSessions,
                    "totalDurationSeconds" to stats.totalDurationSeconds
                ),
                SetOptions.merge()
            )
            .await()
    }

    suspend fun updateLifetimeStats(totalPrayers: Int, totalSessions: Int) {
        val userId = currentUserId ?: return
        usersCollection
            .document(userId)
            .set(
                mapOf(
                    "lifetimePrayers" to totalPrayers,
                    "lifetimeSessions" to totalSessions,
                    "lastUpdated" to System.currentTimeMillis()
                ),
                SetOptions.merge()
            )
            .await()
    }

    suspend fun createUserProfile(displayName: String?, email: String?) {
        val userId = currentUserId ?: return
        usersCollection
            .document(userId)
            .set(
                mapOf(
                    "displayName" to (displayName ?: ""),
                    "email" to (email ?: ""),
                    "createdAt" to System.currentTimeMillis(),
                    "lifetimePrayers" to 0,
                    "lifetimeSessions" to 0
                ),
                SetOptions.merge()
            )
            .await()
    }

    suspend fun getLifetimeStats(): Map<String, Any>? {
        val userId = currentUserId ?: return null
        return usersCollection
            .document(userId)
            .get()
            .await()
            .data
    }
}
