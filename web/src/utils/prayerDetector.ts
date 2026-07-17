import { DetectionResult, PrayerType } from '../types';

const HAIL_MARY_PHRASES = [
  'നന്മ നിറഞ്ഞ മറിയമേ',
  'നന്മനിറഞ്ഞ മറിയമേ',
  'പരിശുദ്ധ മറിയമേ',
  'പരിശുദ്ധമറിയമേ',
  'കർത്താവ് നിന്നോടുകൂടെ',
  'സ്ത്രീകളിൽ അനുഗ്രഹീതയായ',
  'നിന്റെ ഉദരത്തിന്റെ ഫലമായ',
  'ഈശോയും അനുഗ്രഹിക്കപ്പെട്ടവൻ',
];

const HAIL_MARY_START = [
  'നന്മ നിറഞ്ഞ മറിയമേ',
  'നന്മനിറഞ്ഞ മറിയമേ',
];

const HAIL_MARY_END = [
  'പരിശുദ്ധ മറിയമേ',
  'പരിശുദ്ധമറിയമേ',
];

const CONFIDENCE_THRESHOLD = 0.55;
const COOLDOWN_MS = 8000;
const BUFFER_MAX_LENGTH = 500;

export class PrayerDetector {
  private lastDetectionTime = 0;
  private transcriptBuffer = '';
  private hailMaryStartDetected = false;
  private startDetectionTime = 0;
  private customPhrases: string[] | null = null;

  setPhrases(phrases: string[]): void {
    this.customPhrases = phrases;
  }

  analyze(transcript: string): DetectionResult {
    const cleaned = transcript.trim();
    if (!cleaned) {
      return { detected: false, confidence: 0, prayerType: PrayerType.UNKNOWN, matchedPhrase: '' };
    }

    this.appendToBuffer(cleaned);

    const now = Date.now();
    if (now - this.lastDetectionTime < COOLDOWN_MS) {
      return { detected: false, confidence: 0, prayerType: PrayerType.HAIL_MARY, matchedPhrase: 'cooldown' };
    }

    // Custom phrase mode (Daily Bread verses) — more lenient matching
    if (this.customPhrases) {
      const fullText = this.transcriptBuffer;
      for (const phrase of this.customPhrases) {
        const score = Math.max(
          this.tokenSimilarity(cleaned, phrase),
          this.tokenSimilarity(fullText, phrase),
          this.partialTokenMatch(cleaned, phrase),
          this.cosineSimilarity(cleaned, phrase),
        );
        if (score >= 0.4) {
          this.lastDetectionTime = now;
          this.clearBuffer();
          return {
            detected: true,
            confidence: score,
            prayerType: 'verse',
            matchedPhrase: phrase,
          };
        }
      }
      return { detected: false, confidence: 0, prayerType: PrayerType.UNKNOWN, matchedPhrase: '' };
    }

    // Default Hail Mary detection
    const startMatch = this.findBestMatch(cleaned, HAIL_MARY_START);
    if (startMatch.score >= CONFIDENCE_THRESHOLD && !this.hailMaryStartDetected) {
      this.hailMaryStartDetected = true;
      this.startDetectionTime = now;
    }

    if (this.hailMaryStartDetected) {
      const endMatch = this.findBestMatch(cleaned, HAIL_MARY_END);
      if (endMatch.score >= CONFIDENCE_THRESHOLD) {
        this.hailMaryStartDetected = false;
        this.lastDetectionTime = now;
        this.clearBuffer();
        return {
          detected: true,
          confidence: (startMatch.score + endMatch.score) / 2,
          prayerType: PrayerType.HAIL_MARY,
          matchedPhrase: `${startMatch.phrase} ... ${endMatch.phrase}`,
        };
      }

      if (now - this.startDetectionTime > 60_000) {
        this.hailMaryStartDetected = false;
      }
    }

    const directMatch = this.findBestMatch(cleaned, HAIL_MARY_PHRASES);
    if (directMatch.score >= CONFIDENCE_THRESHOLD) {
      this.lastDetectionTime = now;
      this.hailMaryStartDetected = false;
      this.clearBuffer();
      return {
        detected: true,
        confidence: directMatch.score,
        prayerType: PrayerType.HAIL_MARY,
        matchedPhrase: directMatch.phrase,
      };
    }

    return { detected: false, confidence: directMatch.score, prayerType: PrayerType.UNKNOWN, matchedPhrase: '' };
  }

  private findBestMatch(text: string, phrases: string[]): { score: number; phrase: string } {
    let bestScore = 0;
    let bestPhrase = '';

    for (const phrase of phrases) {
      const score = Math.max(
        this.fuzzyMatch(text, phrase),
        this.tokenSimilarity(text, phrase),
        this.cosineSimilarity(text, phrase)
      );
      if (score > bestScore) {
        bestScore = score;
        bestPhrase = phrase;
      }
    }

    return { score: bestScore, phrase: bestPhrase };
  }

  private fuzzyMatch(text: string, pattern: string): number {
    if (text.includes(pattern)) return 1.0;
    const distance = this.levenshteinDistance(text, pattern);
    const maxLen = Math.max(text.length, pattern.length);
    if (maxLen === 0) return 0;
    return 1.0 - distance / maxLen;
  }

  private levenshteinDistance(s1: string, s2: string): number {
    if (s1.length > s2.length) {
      let minDist = s2.length;
      for (let i = 0; i <= s1.length - s2.length; i++) {
        const sub = s1.substring(i, Math.min(i + s2.length, s1.length));
        const dist = this.levenshteinFull(sub, s2);
        minDist = Math.min(minDist, dist);
      }
      return minDist;
    }
    return this.levenshteinFull(s1, s2);
  }

  private levenshteinFull(s1: string, s2: string): number {
    const dp: number[][] = Array(s1.length + 1)
      .fill(null)
      .map(() => Array(s2.length + 1).fill(0));

    for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
    for (let j = 0; j <= s2.length; j++) dp[0][j] = j;

    for (let i = 1; i <= s1.length; i++) {
      for (let j = 1; j <= s2.length; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[s1.length][s2.length];
  }

  private tokenSimilarity(text: string, pattern: string): number {
    const textTokens = new Set(text.split(/\s+/));
    const patternTokens = pattern.split(/\s+/);
    if (patternTokens.length === 0) return 0;
    const matches = patternTokens.filter((t) => textTokens.has(t)).length;
    return matches / patternTokens.length;
  }

  private partialTokenMatch(text: string, pattern: string): number {
    const textTokens = text.split(/\s+/).filter(Boolean);
    const patternTokens = pattern.split(/\s+/).filter(Boolean);
    if (patternTokens.length === 0 || textTokens.length === 0) return 0;

    let matched = 0;
    for (const pt of patternTokens) {
      for (const tt of textTokens) {
        if (tt === pt || tt.includes(pt) || pt.includes(tt)) {
          matched++;
          break;
        }
      }
    }
    // If at least 2 words match, or >30% of verse tokens match, count it
    const ratio = matched / patternTokens.length;
    if (matched >= 2 && ratio >= 0.3) return Math.max(ratio, 0.5);
    return ratio;
  }

  private cosineSimilarity(text: string, pattern: string): number {
    const allChars = new Set([...text, ...pattern]);
    const textVec: number[] = [];
    const patternVec: number[] = [];

    for (const c of allChars) {
      textVec.push([...text].filter((ch) => ch === c).length);
      patternVec.push([...pattern].filter((ch) => ch === c).length);
    }

    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < textVec.length; i++) {
      dot += textVec[i] * patternVec[i];
      normA += textVec[i] * textVec[i];
      normB += patternVec[i] * patternVec[i];
    }

    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom > 0 ? dot / denom : 0;
  }

  private appendToBuffer(text: string): void {
    if (this.transcriptBuffer.length > 0) {
      this.transcriptBuffer += ' ';
    }
    this.transcriptBuffer += text;
    if (this.transcriptBuffer.length > BUFFER_MAX_LENGTH) {
      this.transcriptBuffer = this.transcriptBuffer.slice(-BUFFER_MAX_LENGTH);
    }
  }

  private clearBuffer(): void {
    this.transcriptBuffer = '';
  }

  reset(): void {
    this.clearBuffer();
    this.lastDetectionTime = 0;
    this.hailMaryStartDetected = false;
    this.startDetectionTime = 0;
  }
}
