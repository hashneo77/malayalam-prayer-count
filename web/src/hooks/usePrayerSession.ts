import { useState, useCallback, useRef } from 'react';
import { PrayerDetector } from '../utils/prayerDetector';
import { SessionState, PrayerSession } from '../types';
import { savePrayerSession, saveDailyStats } from '../services/firestoreService';
import { CloudSpeechService } from '../services/speechService';

export function usePrayerSession(userId: string) {
  const [sessionState, setSessionState] = useState<SessionState>({ type: 'idle' });
  const [prayerCount, setPrayerCount] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [sessionDuration, setSessionDuration] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

  const detectorRef = useRef(new PrayerDetector());
  const speechRef = useRef(new CloudSpeechService());
  const sessionRef = useRef<PrayerSession | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countRef = useRef(0);

  const startSession = useCallback(async () => {
    try {
      setSessionState({ type: 'loading_model' });
      setStatusMessage('Requesting microphone access...');

      const sessionId = crypto.randomUUID();
      const startTime = Date.now();
      sessionRef.current = {
        id: sessionId,
        userId,
        startTime,
        endTime: null,
        prayerCount: 0,
        durationSeconds: 0,
        isActive: true,
        createdAt: startTime,
      };

      setPrayerCount(0);
      countRef.current = 0;
      setTranscript('');
      setSessionDuration(0);
      detectorRef.current.reset();

      timerRef.current = setInterval(() => {
        setSessionDuration((d) => d + 1);
      }, 1000);

      await speechRef.current.startRecording(
        (text: string, confidence: number) => {
          setTranscript(text);
          console.log(`[Transcript] "${text}" (confidence: ${confidence.toFixed(2)})`);

          const result = detectorRef.current.analyze(text);
          if (result.detected) {
            countRef.current += 1;
            setPrayerCount(countRef.current);
            console.log(`[Prayer #${countRef.current}] ${result.matchedPhrase} (${result.confidence.toFixed(2)})`);
          }
        },
        6000,
        (error: string) => {
          console.error('[Speech Error]', error);
          setStatusMessage(`Error: ${error}`);
        },
        (status: string) => {
          setStatusMessage(status);
        },
      );

      setSessionState({ type: 'listening' });
    } catch (err) {
      const msg = (err as Error).message;
      console.error('[Session Error]', msg);
      setSessionState({ type: 'error', message: msg });
      setStatusMessage(`Failed: ${msg}`);
    }
  }, [userId]);

  const stopSession = useCallback(async () => {
    speechRef.current.stopRecording();

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (sessionRef.current) {
      const endTime = Date.now();
      const duration = Math.floor((endTime - sessionRef.current.startTime) / 1000);
      const finalSession: PrayerSession = {
        ...sessionRef.current,
        endTime,
        durationSeconds: duration,
        prayerCount: countRef.current,
        isActive: false,
      };

      try {
        await savePrayerSession(finalSession);

        const today = new Date().toISOString().split('T')[0];
        await saveDailyStats(userId, {
          date: today,
          userId,
          totalPrayers: countRef.current,
          totalSessions: 1,
          totalDurationSeconds: duration,
        });
      } catch (err) {
        console.error('Failed to save session:', err);
      }
    }

    setSessionState({ type: 'idle' });
    setStatusMessage('');
    sessionRef.current = null;
  }, [userId]);

  const manualIncrement = useCallback(() => {
    countRef.current += 1;
    setPrayerCount(countRef.current);
  }, []);

  return {
    sessionState,
    prayerCount,
    transcript,
    sessionDuration,
    statusMessage,
    startSession,
    stopSession,
    manualIncrement,
  };
}
