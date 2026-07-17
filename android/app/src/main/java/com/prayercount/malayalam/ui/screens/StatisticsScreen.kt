package com.prayercount.malayalam.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.prayercount.malayalam.ui.components.PrayerBarChart
import com.prayercount.malayalam.ui.components.StatsCard
import com.prayercount.malayalam.viewmodel.DashboardViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StatisticsScreen(
    onBack: () -> Unit,
    viewModel: DashboardViewModel = hiltViewModel()
) {
    val stats by viewModel.userStats.collectAsState()
    val weeklyData by viewModel.weeklyData.collectAsState()
    val monthlyData by viewModel.monthlyData.collectAsState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Statistics") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                StatsCard(
                    title = "Today",
                    value = stats.todayCount.toString(),
                    modifier = Modifier.weight(1f)
                )
                StatsCard(
                    title = "Lifetime",
                    value = stats.lifetimeCount.toString(),
                    modifier = Modifier.weight(1f)
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                StatsCard(
                    title = "Streak",
                    value = "${stats.currentStreak}",
                    subtitle = "days",
                    modifier = Modifier.weight(1f)
                )
                StatsCard(
                    title = "Daily Average",
                    value = String.format("%.1f", stats.averageDaily),
                    subtitle = "prayers/day",
                    modifier = Modifier.weight(1f)
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            Card(modifier = Modifier.fillMaxWidth()) {
                PrayerBarChart(
                    data = weeklyData.map { it.date.takeLast(5) to it.totalPrayers },
                    title = "Weekly Overview",
                    modifier = Modifier.padding(16.dp)
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            Card(modifier = Modifier.fillMaxWidth()) {
                PrayerBarChart(
                    data = monthlyData.map { it.date.takeLast(5) to it.totalPrayers },
                    title = "Monthly Overview",
                    modifier = Modifier.padding(16.dp),
                    barColor = MaterialTheme.colorScheme.tertiary
                )
            }
        }
    }
}
