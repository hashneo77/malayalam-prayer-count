package com.prayercount.malayalam.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Binder
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import com.prayercount.malayalam.MainActivity
import com.prayercount.malayalam.R
import com.prayercount.malayalam.data.local.dao.DailyStatsDao
import com.prayercount.malayalam.data.local.dao.PrayerSessionDao
import com.prayercount.malayalam.data.local.entity.DailyStatsEntity
import com.prayercount.malayalam.data.local.entity.PrayerRecordEntity
import com.prayercount.malayalam.data.local.entity.PrayerSessionEntity
import com.prayercount.malayalam.data.model.PrayerType
import com.prayercount.malayalam.data.model.SessionState
import com.prayercount.malayalam.data.remote.FirebaseRepository
import com.prayercount.malayalam.speech.AudioRecorder
import com.prayercount.malayalam.speech.PrayerDetector
import com.prayercount.malayalam.speech.WhisperEngine
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import java.text.SimpleDateFormat
import java.util.*
import javax.inject.Inject

@AndroidEntryPoint
class PrayerListeningService : Service() {

    companion object {
        private const val TAG = "PrayerListeningService"
        private const val CHANNEL_ID = "prayer_listening"
        private const val NOTIFICATION_ID = 1001
        const val ACTION_START = "ACTION_START"
        const val ACTION_STOP = "ACTION_STOP"
    }

    @Inject lateinit var whisperEngine: WhisperEngine
    @Inject lateinit var audioRecorder: AudioRecorder
    @Inject lateinit var prayerDetector: PrayerDetector
    @Inject lateinit var sessionDao: PrayerSessionDao
    @Inject lateinit var dailyStatsDao: DailyStatsDao
    @Inject lateinit var firebaseRepository: FirebaseRepository

    private val serviceScope = CoroutineScope(Dispatchers.Default + SupervisorJob())

    private val _sessionState = MutableStateFlow<SessionState>(SessionState.Idle)
    val sessionState: StateFlow<SessionState> = _sessionState

    private val _prayerCount = MutableStateFlow(0)
    val prayerCount: StateFlow<Int> = _prayerCount

    private val _transcript = MutableStateFlow("")
    val transcript: StateFlow<String> = _transcript

    private var currentSessionId: String? = null
    private var sessionStartTime: Long = 0

    private val binder = LocalBinder()

    inner class LocalBinder : Binder() {
        fun getService(): PrayerListeningService = this@PrayerListeningService
    }

    override fun onBind(intent: Intent?): IBinder = binder

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> startListening()
            ACTION_STOP -> stopListening()
        }
        return START_STICKY
    }

    fun startListening() {
        if (_sessionState.value == SessionState.Listening) return

        serviceScope.launch {
            try {
                _sessionState.value = SessionState.LoadingModel

                if (!whisperEngine.isLoaded) {
                    whisperEngine.copyModelFromAssets()
                    if (!whisperEngine.loadModel()) {
                        _sessionState.value = SessionState.Error("Failed to load speech model")
                        return@launch
                    }
                }

                _sessionState.value = SessionState.Ready

                val sessionId = UUID.randomUUID().toString()
                currentSessionId = sessionId
                sessionStartTime = System.currentTimeMillis()
                _prayerCount.value = 0
                prayerDetector.reset()

                val session = PrayerSessionEntity(
                    id = sessionId,
                    userId = firebaseRepository.currentUserId ?: "local",
                    startTime = sessionStartTime,
                    isActive = true
                )
                sessionDao.insertSession(session)

                startForeground(NOTIFICATION_ID, buildNotification(0))
                _sessionState.value = SessionState.Listening

                audioRecorder.startRecording().collect { audioChunk ->
                    processAudioChunk(audioChunk, sessionId)
                }
            } catch (e: Exception) {
                Log.e(TAG, "Error in listening", e)
                _sessionState.value = SessionState.Error(e.message ?: "Unknown error")
            }
        }
    }

    fun stopListening() {
        audioRecorder.stopRecording()
        serviceScope.launch {
            finalizeSession()
        }
        _sessionState.value = SessionState.Idle
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private suspend fun processAudioChunk(audioData: FloatArray, sessionId: String) {
        val transcriptText = whisperEngine.transcribe(audioData)
        if (transcriptText.isBlank()) return

        _transcript.value = transcriptText

        val result = prayerDetector.analyze(transcriptText)
        if (result.detected) {
            _prayerCount.value += 1
            val count = _prayerCount.value

            val record = PrayerRecordEntity(
                id = UUID.randomUUID().toString(),
                sessionId = sessionId,
                timestamp = System.currentTimeMillis(),
                transcript = transcriptText,
                confidence = result.confidence,
                prayerType = PrayerType.HAIL_MARY
            )
            sessionDao.insertPrayerRecord(record)

            sessionDao.updateSession(
                sessionDao.getSessionById(sessionId)!!.copy(prayerCount = count)
            )

            updateNotification(count)
            updateDailyStats()

            Log.i(TAG, "Prayer #$count detected (confidence: ${result.confidence})")
        }
    }

    private suspend fun finalizeSession() {
        val sessionId = currentSessionId ?: return
        val session = sessionDao.getSessionById(sessionId) ?: return
        val endTime = System.currentTimeMillis()
        val duration = (endTime - session.startTime) / 1000

        val updated = session.copy(
            endTime = endTime,
            durationSeconds = duration,
            isActive = false,
            prayerCount = _prayerCount.value
        )
        sessionDao.updateSession(updated)
        updateDailyStats()

        try {
            firebaseRepository.syncSession(updated)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to sync session to cloud", e)
        }
    }

    private suspend fun updateDailyStats() {
        val userId = firebaseRepository.currentUserId ?: "local"
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val existing = dailyStatsDao.getStatsForDate(today, userId)

        val stats = existing?.copy(
            totalPrayers = existing.totalPrayers + 1
        ) ?: DailyStatsEntity(
            date = today,
            userId = userId,
            totalPrayers = 1,
            totalSessions = 1
        )
        dailyStatsDao.insertOrUpdate(stats)
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notification_channel_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = getString(R.string.notification_channel_desc)
        }
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(channel)
    }

    private fun buildNotification(count: Int): Notification {
        val pendingIntent = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = PendingIntent.getService(
            this, 1,
            Intent(this, PrayerListeningService::class.java).apply {
                action = ACTION_STOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.notification_title))
            .setContentText(getString(R.string.notification_text, count))
            .setSmallIcon(R.drawable.ic_prayer)
            .setContentIntent(pendingIntent)
            .addAction(0, getString(R.string.stop_listening), stopIntent)
            .setOngoing(true)
            .build()
    }

    private fun updateNotification(count: Int) {
        val manager = getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, buildNotification(count))
    }

    override fun onDestroy() {
        serviceScope.cancel()
        audioRecorder.stopRecording()
        super.onDestroy()
    }
}
