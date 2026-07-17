package com.prayercount.malayalam.di

import android.content.Context
import androidx.room.Room
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.prayercount.malayalam.data.local.AppDatabase
import com.prayercount.malayalam.data.local.dao.DailyStatsDao
import com.prayercount.malayalam.data.local.dao.PrayerSessionDao
import com.prayercount.malayalam.data.remote.FirebaseRepository
import com.prayercount.malayalam.speech.AudioRecorder
import com.prayercount.malayalam.speech.PrayerDetector
import com.prayercount.malayalam.speech.WhisperEngine
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideAppDatabase(@ApplicationContext context: Context): AppDatabase {
        return Room.databaseBuilder(
            context,
            AppDatabase::class.java,
            "prayer_database"
        ).build()
    }

    @Provides
    @Singleton
    fun providePrayerSessionDao(database: AppDatabase): PrayerSessionDao {
        return database.prayerSessionDao()
    }

    @Provides
    @Singleton
    fun provideDailyStatsDao(database: AppDatabase): DailyStatsDao {
        return database.dailyStatsDao()
    }

    @Provides
    @Singleton
    fun provideFirebaseAuth(): FirebaseAuth {
        return FirebaseAuth.getInstance()
    }

    @Provides
    @Singleton
    fun provideFirestore(): FirebaseFirestore {
        return FirebaseFirestore.getInstance()
    }

    @Provides
    @Singleton
    fun provideFirebaseRepository(
        auth: FirebaseAuth,
        firestore: FirebaseFirestore
    ): FirebaseRepository {
        return FirebaseRepository(auth, firestore)
    }

    @Provides
    @Singleton
    fun provideWhisperEngine(@ApplicationContext context: Context): WhisperEngine {
        return WhisperEngine(context)
    }

    @Provides
    @Singleton
    fun provideAudioRecorder(@ApplicationContext context: Context): AudioRecorder {
        return AudioRecorder(context)
    }

    @Provides
    @Singleton
    fun providePrayerDetector(): PrayerDetector {
        return PrayerDetector()
    }
}
