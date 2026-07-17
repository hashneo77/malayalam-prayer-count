package com.prayercount.malayalam.speech

import android.util.Log
import com.prayercount.malayalam.data.model.DetectionResult
import com.prayercount.malayalam.data.model.PrayerType
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.math.min
import kotlin.math.sqrt

@Singleton
class PrayerDetector @Inject constructor() {

    companion object {
        private const val TAG = "PrayerDetector"
        private const val CONFIDENCE_THRESHOLD = 0.55f
        private const val COOLDOWN_MS = 8000L
        private const val BUFFER_MAX_LENGTH = 500

        val HAIL_MARY_PHRASES = listOf(
            "നന്മ നിറഞ്ഞ മറിയമേ",
            "നന്മനിറഞ്ഞ മറിയമേ",
            "പരിശുദ്ധ മറിയമേ",
            "പരിശുദ്ധമറിയമേ",
            "കർത്താവ് നിന്നോടുകൂടെ",
            "സ്ത്രീകളിൽ അനുഗ്രഹീതയായ",
            "നിന്റെ ഉദരത്തിന്റെ ഫലമായ",
            "ഈശോയും അനുഗ്രഹിക്കപ്പെട്ടവൻ",
        )

        val HAIL_MARY_START_PHRASES = listOf(
            "നന്മ നിറഞ്ഞ മറിയമേ",
            "നന്മനിറഞ്ഞ മറിയമേ",
        )

        val HAIL_MARY_END_PHRASES = listOf(
            "പരിശുദ്ധ മറിയമേ",
            "പരിശുദ്ധമറിയമേ",
        )
    }

    private var lastDetectionTime = 0L
    private val transcriptBuffer = StringBuilder()
    private var hailMaryStartDetected = false
    private var startDetectionTime = 0L

    fun analyze(transcript: String): DetectionResult {
        val cleanedTranscript = transcript.trim()
        if (cleanedTranscript.isEmpty()) {
            return DetectionResult(false, 0f, PrayerType.UNKNOWN, "")
        }

        appendToBuffer(cleanedTranscript)

        val now = System.currentTimeMillis()
        if (now - lastDetectionTime < COOLDOWN_MS) {
            return DetectionResult(false, 0f, PrayerType.HAIL_MARY, "cooldown")
        }

        val fullText = transcriptBuffer.toString()

        // Check for start phrase of Hail Mary
        val startMatch = findBestMatch(cleanedTranscript, HAIL_MARY_START_PHRASES)
        if (startMatch.first >= CONFIDENCE_THRESHOLD && !hailMaryStartDetected) {
            hailMaryStartDetected = true
            startDetectionTime = now
            Log.d(TAG, "Hail Mary start detected: ${startMatch.second}")
        }

        // Check for end phrase (completes one Hail Mary)
        if (hailMaryStartDetected) {
            val endMatch = findBestMatch(cleanedTranscript, HAIL_MARY_END_PHRASES)
            if (endMatch.first >= CONFIDENCE_THRESHOLD) {
                hailMaryStartDetected = false
                lastDetectionTime = now
                clearBuffer()
                Log.i(TAG, "Complete Hail Mary detected!")
                return DetectionResult(
                    detected = true,
                    confidence = (startMatch.first + endMatch.first) / 2,
                    prayerType = PrayerType.HAIL_MARY,
                    matchedPhrase = "${startMatch.second} ... ${endMatch.second}"
                )
            }

            // Timeout: if start was detected but end wasn't within 60s, count as partial
            if (now - startDetectionTime > 60_000L) {
                hailMaryStartDetected = false
            }
        }

        // Direct full-phrase matching (single chunk contains entire prayer indicator)
        val directMatch = findBestMatch(cleanedTranscript, HAIL_MARY_PHRASES)
        if (directMatch.first >= CONFIDENCE_THRESHOLD) {
            lastDetectionTime = now
            hailMaryStartDetected = false
            clearBuffer()
            Log.i(TAG, "Direct prayer match: ${directMatch.second} (${directMatch.first})")
            return DetectionResult(
                detected = true,
                confidence = directMatch.first,
                prayerType = PrayerType.HAIL_MARY,
                matchedPhrase = directMatch.second
            )
        }

        return DetectionResult(false, directMatch.first, PrayerType.UNKNOWN, "")
    }

    private fun findBestMatch(text: String, phrases: List<String>): Pair<Float, String> {
        var bestScore = 0f
        var bestPhrase = ""

        for (phrase in phrases) {
            val score = maxOf(
                fuzzyMatch(text, phrase),
                tokenSimilarity(text, phrase),
                cosineSimilarity(text, phrase)
            )
            if (score > bestScore) {
                bestScore = score
                bestPhrase = phrase
            }
        }

        return Pair(bestScore, bestPhrase)
    }

    private fun fuzzyMatch(text: String, pattern: String): Float {
        if (text.contains(pattern)) return 1.0f

        val distance = levenshteinDistance(text, pattern)
        val maxLen = maxOf(text.length, pattern.length)
        if (maxLen == 0) return 0f

        return 1.0f - (distance.toFloat() / maxLen)
    }

    private fun levenshteinDistance(s1: String, s2: String): Int {
        val len1 = s1.length
        val len2 = s2.length

        // Use sliding window for substring matching
        if (len1 > len2) {
            var minDist = len2
            for (i in 0..len1 - len2) {
                val sub = s1.substring(i, min(i + len2, len1))
                val dist = levenshteinFull(sub, s2)
                minDist = min(minDist, dist)
            }
            return minDist
        }

        return levenshteinFull(s1, s2)
    }

    private fun levenshteinFull(s1: String, s2: String): Int {
        val dp = Array(s1.length + 1) { IntArray(s2.length + 1) }
        for (i in 0..s1.length) dp[i][0] = i
        for (j in 0..s2.length) dp[0][j] = j

        for (i in 1..s1.length) {
            for (j in 1..s2.length) {
                val cost = if (s1[i - 1] == s2[j - 1]) 0 else 1
                dp[i][j] = minOf(
                    dp[i - 1][j] + 1,
                    dp[i][j - 1] + 1,
                    dp[i - 1][j - 1] + cost
                )
            }
        }
        return dp[s1.length][s2.length]
    }

    private fun tokenSimilarity(text: String, pattern: String): Float {
        val textTokens = text.split("\\s+".toRegex()).toSet()
        val patternTokens = pattern.split("\\s+".toRegex()).toSet()

        if (patternTokens.isEmpty()) return 0f

        val intersection = textTokens.intersect(patternTokens)
        return intersection.size.toFloat() / patternTokens.size
    }

    private fun cosineSimilarity(text: String, pattern: String): Float {
        val textChars = text.toCharArray().map { it.code.toFloat() }
        val patternChars = pattern.toCharArray().map { it.code.toFloat() }

        if (textChars.isEmpty() || patternChars.isEmpty()) return 0f

        val allChars = (text + pattern).toSet()
        val textVec = allChars.map { c -> textChars.count { it == c.code.toFloat() }.toFloat() }
        val patternVec = allChars.map { c -> patternChars.count { it == c.code.toFloat() }.toFloat() }

        var dot = 0f
        var normA = 0f
        var normB = 0f
        for (i in textVec.indices) {
            dot += textVec[i] * patternVec[i]
            normA += textVec[i] * textVec[i]
            normB += patternVec[i] * patternVec[i]
        }

        val denom = sqrt(normA) * sqrt(normB)
        return if (denom > 0) dot / denom else 0f
    }

    private fun appendToBuffer(text: String) {
        if (transcriptBuffer.isNotEmpty()) {
            transcriptBuffer.append(" ")
        }
        transcriptBuffer.append(text)

        if (transcriptBuffer.length > BUFFER_MAX_LENGTH) {
            val excess = transcriptBuffer.length - BUFFER_MAX_LENGTH
            transcriptBuffer.delete(0, excess)
        }
    }

    private fun clearBuffer() {
        transcriptBuffer.clear()
    }

    fun reset() {
        clearBuffer()
        lastDetectionTime = 0L
        hailMaryStartDetected = false
        startDetectionTime = 0L
    }
}
