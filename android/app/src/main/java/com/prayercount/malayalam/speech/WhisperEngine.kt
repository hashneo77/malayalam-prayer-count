package com.prayercount.malayalam.speech

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class WhisperEngine @Inject constructor(
    private val context: Context
) {
    companion object {
        private const val TAG = "WhisperEngine"
        private const val MODEL_FILENAME = "ggml-small-ml.bin"

        init {
            System.loadLibrary("whisper_jni")
        }
    }

    private var contextPtr: Long = 0L
    var isLoaded: Boolean = false
        private set

    suspend fun loadModel(): Boolean = withContext(Dispatchers.IO) {
        if (isLoaded) return@withContext true

        val modelFile = getModelFile()
        if (!modelFile.exists()) {
            Log.e(TAG, "Model file not found: ${modelFile.absolutePath}")
            return@withContext false
        }

        contextPtr = nativeInit(modelFile.absolutePath)
        isLoaded = contextPtr != 0L

        if (isLoaded) {
            Log.i(TAG, "Whisper model loaded successfully")
        } else {
            Log.e(TAG, "Failed to load Whisper model")
        }

        isLoaded
    }

    suspend fun transcribe(audioData: FloatArray): String = withContext(Dispatchers.IO) {
        if (!isLoaded) {
            Log.e(TAG, "Model not loaded")
            return@withContext ""
        }

        nativeTranscribe(contextPtr, audioData)
    }

    fun release() {
        if (isLoaded) {
            nativeFree(contextPtr)
            contextPtr = 0L
            isLoaded = false
            Log.i(TAG, "Whisper engine released")
        }
    }

    fun getModelFile(): File {
        return File(context.filesDir, MODEL_FILENAME)
    }

    suspend fun copyModelFromAssets(): Boolean = withContext(Dispatchers.IO) {
        try {
            val modelFile = getModelFile()
            if (modelFile.exists()) return@withContext true

            context.assets.open(MODEL_FILENAME).use { input ->
                modelFile.outputStream().use { output ->
                    input.copyTo(output)
                }
            }
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to copy model from assets", e)
            false
        }
    }

    private external fun nativeInit(modelPath: String): Long
    private external fun nativeFree(contextPtr: Long)
    private external fun nativeTranscribe(contextPtr: Long, audioData: FloatArray): String
    private external fun nativeIsLoaded(contextPtr: Long): Boolean
}
