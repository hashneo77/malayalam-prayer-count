package com.prayercount.malayalam.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.auth.FirebaseAuth
import com.prayercount.malayalam.data.local.dao.DailyStatsDao
import com.prayercount.malayalam.data.local.dao.PrayerSessionDao
import com.prayercount.malayalam.data.local.entity.DailyStatsEntity
import com.prayercount.malayalam.data.model.UserStats
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.*
import javax.inject.Inject

@HiltViewModel
class DashboardViewModel @Inject constructor(
    private val sessionDao: PrayerSessionDao,
    private val dailyStatsDao: DailyStatsDao,
    private val auth: FirebaseAuth
) : ViewModel() {

    private val _userStats = MutableStateFlow(UserStats())
    val userStats: StateFlow<UserStats> = _userStats

    private val _weeklyData = MutableStateFlow<List<DailyStatsEntity>>(emptyList())
    val weeklyData: StateFlow<List<DailyStatsEntity>> = _weeklyData

    private val _monthlyData = MutableStateFlow<List<DailyStatsEntity>>(emptyList())
    val monthlyData: StateFlow<List<DailyStatsEntity>> = _monthlyData

    init {
        loadStats()
    }

    private fun loadStats() {
        val userId = auth.currentUser?.uid ?: "local"
        val dateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val calendar = Calendar.getInstance()

        val today = dateFormat.format(calendar.time)
        calendar.add(Calendar.DAY_OF_YEAR, -7)
        val weekAgo = dateFormat.format(calendar.time)
        calendar.add(Calendar.DAY_OF_YEAR, -23)
        val monthAgo = dateFormat.format(calendar.time)

        val startOfDay = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis

        viewModelScope.launch {
            combine(
                sessionDao.getDailyCount(userId, startOfDay),
                sessionDao.getLifetimeCount(userId),
                dailyStatsDao.getStatsBetween(userId, weekAgo, today),
                dailyStatsDao.getStatsBetween(userId, monthAgo, today),
                dailyStatsDao.getCurrentStreak(userId)
            ) { todayCount, lifetimeCount, weekStats, monthStats, streak ->
                val weekTotal = weekStats.sumOf { it.totalPrayers }
                val monthTotal = monthStats.sumOf { it.totalPrayers }
                val daysWithData = monthStats.count { it.totalPrayers > 0 }
                val avgDaily = if (daysWithData > 0) monthTotal.toFloat() / daysWithData else 0f

                _weeklyData.value = weekStats
                _monthlyData.value = monthStats

                UserStats(
                    todayCount = todayCount ?: 0,
                    weekCount = weekTotal,
                    monthCount = monthTotal,
                    lifetimeCount = lifetimeCount ?: 0,
                    currentStreak = streak ?: 0,
                    averageDaily = avgDaily
                )
            }.collect { stats ->
                _userStats.value = stats
            }
        }
    }

    fun refresh() {
        loadStats()
    }
}
