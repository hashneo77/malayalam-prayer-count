package com.prayercount.malayalam.ui.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.prayercount.malayalam.data.model.SessionState
import com.prayercount.malayalam.ui.components.PrayerCounter
import com.prayercount.malayalam.ui.theme.PrayerActive
import com.prayercount.malayalam.ui.theme.PrayerInactive
import com.prayercount.malayalam.viewmodel.PrayerSessionViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PrayerSessionScreen(
    onBack: () -> Unit,
    viewModel: PrayerSessionViewModel = hiltViewModel()
) {
    val sessionState by viewModel.sessionState.collectAsState()
    val prayerCount by viewModel.prayerCount.collectAsState()
    val transcript by viewModel.transcript.collectAsState()
    val context = LocalContext.current
    var hasPermission by remember { mutableStateOf(false) }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasPermission = granted
        if (granted) {
            viewModel.startSession()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Prayer Session") },
                navigationIcon = {
                    IconButton(onClick = {
                        if (sessionState is SessionState.Listening) {
                            viewModel.stopSession()
                        }
                        onBack()
                    }) {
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
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(32.dp))

            PrayerCounter(
                count = prayerCount,
                isListening = sessionState is SessionState.Listening
            )

            Spacer(modifier = Modifier.height(32.dp))

            when (sessionState) {
                is SessionState.LoadingModel -> {
                    CircularProgressIndicator()
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Loading speech model...")
                }
                is SessionState.Error -> {
                    Text(
                        text = (sessionState as SessionState.Error).message,
                        color = MaterialTheme.colorScheme.error,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(onClick = { viewModel.startSession() }) {
                        Text("Retry")
                    }
                }
                else -> {}
            }

            Spacer(modifier = Modifier.height(24.dp))

            val isListening = sessionState is SessionState.Listening
            FilledTonalButton(
                onClick = {
                    if (isListening) {
                        viewModel.stopSession()
                    } else {
                        permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                colors = ButtonDefaults.filledTonalButtonColors(
                    containerColor = if (isListening)
                        MaterialTheme.colorScheme.errorContainer
                    else
                        PrayerActive.copy(alpha = 0.2f)
                )
            ) {
                Icon(
                    if (isListening) Icons.Default.MicOff else Icons.Default.Mic,
                    contentDescription = null,
                    modifier = Modifier.size(24.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(if (isListening) "Stop Listening" else "Start Listening")
            }

            if (transcript.isNotBlank()) {
                Spacer(modifier = Modifier.height(24.dp))

                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.surfaceVariant
                    )
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = "Live Transcript",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = transcript,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = when (sessionState) {
                    is SessionState.Idle -> "Tap Start to begin counting prayers"
                    is SessionState.Ready -> "Ready to listen"
                    is SessionState.Listening -> "Listening for Malayalam prayers..."
                    else -> ""
                },
                style = MaterialTheme.typography.bodyMedium,
                color = if (isListening) PrayerActive else PrayerInactive,
                textAlign = TextAlign.Center
            )
        }
    }
}
