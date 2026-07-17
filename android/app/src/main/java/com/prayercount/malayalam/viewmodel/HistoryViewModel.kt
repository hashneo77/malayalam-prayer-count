package com.prayercount.malayalam.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.auth.FirebaseAuth
import com.prayercount.malayalam.data.local.dao.PrayerSessionDao
import com.prayercount.malayalam.data.local.entity.PrayerSessionEntity
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class HistoryViewModel @Inject constructor(
    private val sessionDao: PrayerSessionDao,
    private val auth: FirebaseAuth
) : ViewModel() {

    private val _sessions = MutableStateFlow<List<PrayerSessionEntity>>(emptyList())
    val sessions: StateFlow<List<PrayerSessionEntity>> = _sessions

    init {
        loadSessions()
    }

    private fun loadSessions() {
        val userId = auth.currentUser?.uid ?: "local"
        viewModelScope.launch {
            sessionDao.getSessionsByUser(userId).collect { sessions ->
                _sessions.value = sessions.filter { !it.isActive }
            }
        }
    }
}
