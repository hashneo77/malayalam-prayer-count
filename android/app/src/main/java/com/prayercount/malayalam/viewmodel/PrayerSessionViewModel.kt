package com.prayercount.malayalam.viewmodel

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.IBinder
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.prayercount.malayalam.data.model.SessionState
import com.prayercount.malayalam.service.PrayerListeningService
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class PrayerSessionViewModel @Inject constructor(
    @ApplicationContext private val context: Context
) : ViewModel() {

    private val _sessionState = MutableStateFlow<SessionState>(SessionState.Idle)
    val sessionState: StateFlow<SessionState> = _sessionState

    private val _prayerCount = MutableStateFlow(0)
    val prayerCount: StateFlow<Int> = _prayerCount

    private val _transcript = MutableStateFlow("")
    val transcript: StateFlow<String> = _transcript

    private val _sessionDuration = MutableStateFlow(0L)
    val sessionDuration: StateFlow<Long> = _sessionDuration

    private var service: PrayerListeningService? = null
    private var isBound = false

    private val serviceConnection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            val localBinder = binder as PrayerListeningService.LocalBinder
            service = localBinder.getService()
            isBound = true

            viewModelScope.launch {
                launch { service!!.sessionState.collect { _sessionState.value = it } }
                launch { service!!.prayerCount.collect { _prayerCount.value = it } }
                launch { service!!.transcript.collect { _transcript.value = it } }
            }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            service = null
            isBound = false
        }
    }

    fun startSession() {
        val intent = Intent(context, PrayerListeningService::class.java).apply {
            action = PrayerListeningService.ACTION_START
        }
        context.startForegroundService(intent)
        context.bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE)
    }

    fun stopSession() {
        service?.stopListening()
        if (isBound) {
            context.unbindService(serviceConnection)
            isBound = false
        }
        _sessionState.value = SessionState.Idle
    }

    override fun onCleared() {
        if (isBound) {
            context.unbindService(serviceConnection)
        }
        super.onCleared()
    }
}
