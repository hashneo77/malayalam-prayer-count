package com.prayercount.malayalam.data.local

import androidx.room.Database
import androidx.room.RoomDatabase
import com.prayercount.malayalam.data.local.dao.DailyStatsDao
import com.prayercount.malayalam.data.local.dao.PrayerSessionDao
import com.prayercount.malayalam.data.local.entity.DailyStatsEntity
import com.prayercount.malayalam.data.local.entity.PrayerRecordEntity
import com.prayercount.malayalam.data.local.entity.PrayerSessionEntity

@Database(
    entities = [
        PrayerSessionEntity::class,
        PrayerRecordEntity::class,
        DailyStatsEntity::class
    ],
    version = 1,
    exportSchema = true
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun prayerSessionDao(): PrayerSessionDao
    abstract fun dailyStatsDao(): DailyStatsDao
}
