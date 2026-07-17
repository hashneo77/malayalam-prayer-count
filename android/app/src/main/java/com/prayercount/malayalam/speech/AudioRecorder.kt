package com.prayercount.malayalam.speech

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.isActive
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.coroutines.coroutineContext

@Singleton
class AudioRecorder @Inject constructor(
    private val context: Context
) {
    companion object {
        private const val TAG = "AudioRecorder"
        const val SAMPLE_RATE = 16000
        private const val CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO
        private const val AUDIO_FORMAT = AudioFormat.ENCODING_PCM_FLOAT
        const val CHUNK_DURATION_SECONDS = 5
        val CHUNK_SIZE = SAMPLE_RATE * CHUNK_DURATION_SECONDS
    }

    private var audioRecord: AudioRecord? = null
    var isRecording: Boolean = false
        private set

    fun startRecording(): Flow<FloatArray> = flow {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED
        ) {
            Log.e(TAG, "Recording permission not granted")
            return@flow
        }

        val bufferSize = maxOf(
            AudioRecord.getMinBufferSize(SAMPLE_RATE, CHANNEL_CONFIG, AUDIO_FORMAT),
            CHUNK_SIZE * 4 // Float = 4 bytes
        )

        audioRecord = AudioRecord(
            MediaRecorder.AudioSource.MIC,
            SAMPLE_RATE,
            CHANNEL_CONFIG,
            AUDIO_FORMAT,
            bufferSize
        )

        if (audioRecord?.state != AudioRecord.STATE_INITIALIZED) {
            Log.e(TAG, "AudioRecord failed to initialize")
            return@flow
        }

        audioRecord?.startRecording()
        isRecording = true
        Log.i(TAG, "Recording started")

        val buffer = FloatArray(CHUNK_SIZE)
        try {
            while (coroutineContext.isActive && isRecording) {
                var totalRead = 0
                while (totalRead < CHUNK_SIZE && coroutineContext.isActive && isRecording) {
                    val read = audioRecord?.read(
                        buffer, totalRead, CHUNK_SIZE - totalRead,
                        AudioRecord.READ_BLOCKING
                    ) ?: break

                    if (read < 0) {
                        Log.e(TAG, "AudioRecord read error: $read")
                        break
                    }
                    totalRead += read
                }

                if (totalRead == CHUNK_SIZE) {
                    emit(buffer.copyOf())
                }
            }
        } finally {
            stopRecordingInternal()
        }
    }.flowOn(Dispatchers.IO)

    fun stopRecording() {
        isRecording = false
    }

    private fun stopRecordingInternal() {
        isRecording = false
        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping recording", e)
        }
        audioRecord = null
        Log.i(TAG, "Recording stopped")
    }
}
