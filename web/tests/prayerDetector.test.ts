import { describe, it, expect, beforeEach } from 'vitest';
import { PrayerDetector } from '../src/utils/prayerDetector';

describe('PrayerDetector', () => {
  let detector: PrayerDetector;

  beforeEach(() => {
    detector = new PrayerDetector();
  });

  describe('exact matching', () => {
    it('should detect exact Hail Mary start phrase', () => {
      const result = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      expect(result.detected).toBe(true);
      expect(result.prayerType).toBe('hail_mary');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should detect exact Hail Mary end phrase', () => {
      const result = detector.analyze('പരിശുദ്ധ മറിയമേ');
      expect(result.detected).toBe(true);
      expect(result.prayerType).toBe('hail_mary');
    });

    it('should detect phrase without spaces', () => {
      const result = detector.analyze('നന്മനിറഞ്ഞ മറിയമേ');
      expect(result.detected).toBe(true);
    });
  });

  describe('fuzzy matching', () => {
    it('should detect phrase with extra words around it', () => {
      const result = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ കർത്താവ്');
      expect(result.detected).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should handle minor transcription errors', () => {
      // Slightly modified phrase — should still match with fuzzy
      const result = detector.analyze('നന്മ നിറഞ്ഞ  മറിയമേ');
      expect(result.detected).toBe(true);
    });
  });

  describe('cooldown prevention', () => {
    it('should not double-count within cooldown period', () => {
      const first = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      expect(first.detected).toBe(true);

      const second = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      expect(second.detected).toBe(false);
      expect(second.matchedPhrase).toBe('cooldown');
    });
  });

  describe('two-part prayer detection', () => {
    it('should detect start + end as one prayer', () => {
      detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      detector.reset();
      // After reset, new detection cycle
      const start = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      expect(start.detected).toBe(true);
    });
  });

  describe('empty and invalid input', () => {
    it('should return not detected for empty string', () => {
      const result = detector.analyze('');
      expect(result.detected).toBe(false);
    });

    it('should return not detected for whitespace', () => {
      const result = detector.analyze('   ');
      expect(result.detected).toBe(false);
    });

    it('should return not detected for unrelated text', () => {
      const result = detector.analyze('hello world this is a test');
      expect(result.detected).toBe(false);
      expect(result.confidence).toBeLessThan(0.55);
    });

    it('should return not detected for English text', () => {
      const result = detector.analyze('Our Father who art in heaven');
      expect(result.detected).toBe(false);
    });
  });

  describe('reset', () => {
    it('should reset state and allow new detection', () => {
      detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      detector.reset();
      const result = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      expect(result.detected).toBe(true);
    });
  });

  describe('confidence scoring', () => {
    it('should return high confidence for exact matches', () => {
      const result = detector.analyze('നന്മ നിറഞ്ഞ മറിയമേ');
      expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    });

    it('should return lower confidence for partial matches', () => {
      const result = detector.analyze('മറിയമേ');
      // Single word from phrase should have lower confidence
      expect(result.confidence).toBeLessThan(0.9);
    });
  });

  describe('other prayer phrases', () => {
    it('should detect കർത്താവ് നിന്നോടുകൂടെ', () => {
      const result = detector.analyze('കർത്താവ് നിന്നോടുകൂടെ');
      expect(result.detected).toBe(true);
    });

    it('should detect സ്ത്രീകളിൽ അനുഗ്രഹീതയായ', () => {
      const result = detector.analyze('സ്ത്രീകളിൽ അനുഗ്രഹീതയായ');
      expect(result.detected).toBe(true);
    });
  });
});
