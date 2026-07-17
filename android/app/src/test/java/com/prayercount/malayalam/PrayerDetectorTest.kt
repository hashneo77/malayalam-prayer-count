package com.prayercount.malayalam

import com.prayercount.malayalam.speech.PrayerDetector
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class PrayerDetectorTest {

    private lateinit var detector: PrayerDetector

    @Before
    fun setUp() {
        detector = PrayerDetector()
    }

    @Test
    fun `detect exact Hail Mary start phrase`() {
        val result = detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ")
        assertTrue(result.detected)
        assertEquals("hail_mary", result.prayerType)
        assertTrue(result.confidence > 0.5f)
    }

    @Test
    fun `detect exact Hail Mary end phrase`() {
        val result = detector.analyze("പരിശുദ്ധ മറിയമേ")
        assertTrue(result.detected)
        assertEquals("hail_mary", result.prayerType)
    }

    @Test
    fun `detect phrase without spaces`() {
        val result = detector.analyze("നന്മനിറഞ്ഞ മറിയമേ")
        assertTrue(result.detected)
    }

    @Test
    fun `detect phrase with extra words`() {
        val result = detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ കർത്താവ്")
        assertTrue(result.detected)
        assertTrue(result.confidence > 0.5f)
    }

    @Test
    fun `return not detected for empty string`() {
        val result = detector.analyze("")
        assertFalse(result.detected)
    }

    @Test
    fun `return not detected for whitespace`() {
        val result = detector.analyze("   ")
        assertFalse(result.detected)
    }

    @Test
    fun `return not detected for unrelated text`() {
        val result = detector.analyze("hello world this is a test")
        assertFalse(result.detected)
        assertTrue(result.confidence < 0.55f)
    }

    @Test
    fun `cooldown prevents double counting`() {
        val first = detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ")
        assertTrue(first.detected)

        val second = detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ")
        assertFalse(second.detected)
        assertEquals("cooldown", second.matchedPhrase)
    }

    @Test
    fun `reset allows new detection`() {
        detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ")
        detector.reset()
        val result = detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ")
        assertTrue(result.detected)
    }

    @Test
    fun `high confidence for exact match`() {
        val result = detector.analyze("നന്മ നിറഞ്ഞ മറിയമേ")
        assertTrue(result.confidence >= 0.9f)
    }

    @Test
    fun `detect other prayer phrases`() {
        val result1 = detector.analyze("കർത്താവ് നിന്നോടുകൂടെ")
        assertTrue(result1.detected)

        detector.reset()

        val result2 = detector.analyze("സ്ത്രീകളിൽ അനുഗ്രഹീതയായ")
        assertTrue(result2.detected)
    }
}
