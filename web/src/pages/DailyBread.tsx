import { useState, useEffect, useRef, useCallback } from 'react';
import { Layout } from '../components/Layout';
import { useAuth } from '../hooks/useAuth';
import { BibleVerse, DailyVerseProgress } from '../types';
import {
  addVerse,
  deleteVerse,
  getUserVerses,
  getDailyVerseProgress,
  incrementVerseProgress,
  decrementVerseProgress,
} from '../services/firestoreService';

export function DailyBread() {
  const { user } = useAuth();
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [progress, setProgress] = useState<Record<string, DailyVerseProgress>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newVerseText, setNewVerseText] = useState('');
  const [newReference, setNewReference] = useState('');
  const [newTargetCount, setNewTargetCount] = useState(3);
  const [selectedVerseId, setSelectedVerseId] = useState<string | null>(null);
  const [listeningVerseId, setListeningVerseId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const speechStateRef = useRef<'silent' | 'speaking'>('silent');
  const silenceStartRef = useRef<number>(0);
  const speechStartRef = useRef<number>(0);
  const activeVerseRef = useRef<BibleVerse | null>(null);
  const selectedVerseRef = useRef<BibleVerse | null>(null);

  const today = new Date().toISOString().split('T')[0];

  const loadData = useCallback(async () => {
    if (!user) return;
    const [v, p] = await Promise.all([
      getUserVerses(user.uid),
      getDailyVerseProgress(user.uid, today),
    ]);
    setVerses(v);
    const progressMap: Record<string, DailyVerseProgress> = {};
    p.forEach((dp) => { progressMap[dp.verseId] = dp; });
    setProgress(progressMap);
  }, [user, today]);

  useEffect(() => { loadData(); }, [loadData]);

  // Keep selectedVerseRef in sync
  useEffect(() => {
    selectedVerseRef.current = verses.find((v) => v.id === selectedVerseId) ?? null;
  }, [selectedVerseId, verses]);

  // Volume button handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const verse = selectedVerseRef.current;
      if (!verse) return;

      if (e.key === 'AudioVolumeUp' || e.key === 'VolumeUp') {
        e.preventDefault();
        e.stopPropagation();
        if (!isComplete(verse.id)) doIncrement(verse);
      } else if (e.key === 'AudioVolumeDown' || e.key === 'VolumeDown') {
        e.preventDefault();
        e.stopPropagation();
        doDecrement(verse);
      }
    };

    document.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => document.removeEventListener('keydown', handleKeyDown, { capture: true });
  });

  const handleAddVerse = async () => {
    if (!user || !newVerseText.trim()) return;
    setError('');
    try {
      const verse: BibleVerse = {
        id: crypto.randomUUID(),
        userId: user.uid,
        verseText: newVerseText.trim(),
        reference: newReference.trim(),
        targetCount: newTargetCount,
        createdAt: Date.now(),
      };
      await addVerse(verse);
      setNewVerseText('');
      setNewReference('');
      setNewTargetCount(3);
      setShowAddForm(false);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async (verseId: string) => {
    if (listeningVerseId === verseId) stopListening();
    if (selectedVerseId === verseId) setSelectedVerseId(null);
    await deleteVerse(verseId);
    await loadData();
  };

  const doIncrement = async (verse: BibleVerse) => {
    if (!user) return;
    try {
      const updated = await incrementVerseProgress(
        user.uid, verse.id, today, verse.targetCount
      );
      setProgress((prev) => ({ ...prev, [verse.id]: updated }));
      if (updated.completed) {
        if (listeningVerseId === verse.id) stopListening();
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const doDecrement = async (verse: BibleVerse) => {
    if (!user) return;
    const current = progress[verse.id];
    if (!current || current.currentCount <= 0) return;
    try {
      const updated = await decrementVerseProgress(
        user.uid, verse.id, today, verse.targetCount
      );
      setProgress((prev) => ({ ...prev, [verse.id]: updated }));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleTap = (verse: BibleVerse) => {
    if (isComplete(verse.id)) return;
    doIncrement(verse);
  };

  const selectVerse = (verse: BibleVerse) => {
    setSelectedVerseId((prev) => prev === verse.id ? null : verse.id);
  };

  // Auto speech-pause detection
  const startListening = async (verse: BibleVerse) => {
    if (!user) return;
    setListeningVerseId(verse.id);
    setSelectedVerseId(verse.id);
    activeVerseRef.current = verse;
    setError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;

      speechStateRef.current = 'silent';
      silenceStartRef.current = Date.now();
      speechStartRef.current = 0;

      detectSpeechLoop();
    } catch (err) {
      setError((err as Error).message);
      setListeningVerseId(null);
    }
  };

  const detectSpeechLoop = () => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);

    const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
    const isSpeaking = avg > 15;
    const now = Date.now();

    if (isSpeaking && speechStateRef.current === 'silent') {
      speechStateRef.current = 'speaking';
      speechStartRef.current = now;
    } else if (!isSpeaking && speechStateRef.current === 'speaking') {
      if (silenceStartRef.current === 0) {
        silenceStartRef.current = now;
      }
      if (now - silenceStartRef.current > 1500) {
        const speechDuration = silenceStartRef.current - speechStartRef.current;
        if (speechDuration > 2000 && activeVerseRef.current) {
          doIncrement(activeVerseRef.current);
        }
        speechStateRef.current = 'silent';
        silenceStartRef.current = 0;
      }
    } else if (isSpeaking) {
      silenceStartRef.current = 0;
    }

    rafRef.current = requestAnimationFrame(detectSpeechLoop);
  };

  const stopListening = () => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    analyserRef.current = null;
    activeVerseRef.current = null;
    setListeningVerseId(null);
  };

  const getProgress = (verseId: string) => progress[verseId];
  const isComplete = (verseId: string) => getProgress(verseId)?.completed ?? false;
  const currentCount = (verseId: string) => getProgress(verseId)?.currentCount ?? 0;
  const allDone = verses.length > 0 && verses.every((v) => isComplete(v.id));

  return (
    <Layout>
      <div className="max-w-lg mx-auto space-y-6 pb-20">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">My Daily Bread</h1>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-prayer-purple text-white px-4 py-2 rounded-lg text-sm hover:bg-purple-700 transition"
          >
            {showAddForm ? 'Cancel' : '+ Add Verse'}
          </button>
        </div>

        {allDone && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
            <span className="text-2xl block mb-1">&#10003;</span>
            <p className="text-green-700 font-medium">All verses completed for today!</p>
          </div>
        )}

        {showAddForm && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Verse (Malayalam)
              </label>
              <textarea
                value={newVerseText}
                onChange={(e) => setNewVerseText(e.target.value)}
                placeholder="Enter Bible verse in Malayalam..."
                className="w-full border border-gray-300 rounded-lg p-3 text-base resize-none focus:ring-2 focus:ring-prayer-purple focus:border-transparent"
                rows={3}
                dir="auto"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reference (optional)
              </label>
              <input
                type="text"
                value={newReference}
                onChange={(e) => setNewReference(e.target.value)}
                placeholder="e.g. John 3:16"
                className="w-full border border-gray-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-prayer-purple focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Daily target count
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {[3, 10, 20, 25, 50, 100].map((n) => (
                  <button
                    key={n}
                    onClick={() => setNewTargetCount(n)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${
                      newTargetCount === n
                        ? 'bg-prayer-purple text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >{n}</button>
                ))}
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => setNewTargetCount(Math.max(1, newTargetCount - 1))}
                  className="w-10 h-10 rounded-full bg-gray-100 text-gray-700 font-bold text-lg hover:bg-gray-200"
                >-</button>
                <input
                  type="number"
                  min={1}
                  value={newTargetCount}
                  onChange={(e) => setNewTargetCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 text-xl font-bold text-center border border-gray-300 rounded-lg py-1 focus:ring-2 focus:ring-prayer-purple focus:border-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  onClick={() => setNewTargetCount(newTargetCount + 1)}
                  className="w-10 h-10 rounded-full bg-gray-100 text-gray-700 font-bold text-lg hover:bg-gray-200"
                >+</button>
              </div>
            </div>
            <button
              onClick={handleAddVerse}
              disabled={!newVerseText.trim()}
              className="w-full bg-prayer-purple text-white py-2 rounded-lg font-medium hover:bg-purple-700 transition disabled:opacity-50"
            >
              Add Verse
            </button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {selectedVerseId && (
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-center text-sm text-purple-700">
            Volume Up = +1 &nbsp; | &nbsp; Volume Down = -1
          </div>
        )}

        {verses.length === 0 && !showAddForm && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-lg">No verses added yet</p>
            <p className="text-sm mt-1">Tap "+ Add Verse" to add a Malayalam Bible verse</p>
          </div>
        )}

        <div className="space-y-3">
          {verses.map((verse) => {
            const done = isComplete(verse.id);
            const count = currentCount(verse.id);
            const isActive = listeningVerseId === verse.id;
            const isSelected = selectedVerseId === verse.id;
            const progressPct = Math.min((count / verse.targetCount) * 100, 100);

            return (
              <div
                key={verse.id}
                onClick={() => selectVerse(verse)}
                className={`bg-white border rounded-xl p-4 transition cursor-pointer ${
                  done
                    ? 'border-green-300 bg-green-50/50'
                    : isSelected
                    ? 'border-prayer-purple border-2 shadow-md ring-2 ring-prayer-purple/20'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {isSelected && !done && (
                        <span className="inline-block w-2 h-2 rounded-full bg-prayer-purple animate-pulse" />
                      )}
                      {verse.reference && (
                        <p className="text-xs font-medium text-prayer-purple">
                          {verse.reference}
                        </p>
                      )}
                    </div>
                    <p className="text-base text-gray-800 leading-relaxed" dir="auto">
                      {verse.verseText}
                    </p>
                  </div>
                  {!isActive && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(verse.id); }}
                      className="text-gray-300 hover:text-red-400 ml-2 text-lg"
                      title="Delete"
                    >
                      &times;
                    </button>
                  )}
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-500">
                      {count} / {verse.targetCount}
                    </span>
                    {done && (
                      <span className="text-xs font-medium text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                        Done
                      </span>
                    )}
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        done ? 'bg-green-500' : 'bg-prayer-purple'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {!done && isSelected && (
                  <div className="flex gap-2 mt-3" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => doDecrement(verse)}
                      disabled={count === 0}
                      className="w-12 py-2.5 rounded-lg font-bold text-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition disabled:opacity-30"
                    >
                      -
                    </button>
                    <button
                      onClick={() => handleTap(verse)}
                      className="flex-1 py-2.5 rounded-lg font-medium text-sm bg-prayer-purple text-white hover:bg-purple-700 transition"
                    >
                      +1 Count
                    </button>
                    <button
                      onClick={() => isActive ? stopListening() : startListening(verse)}
                      disabled={listeningVerseId !== null && !isActive}
                      className={`flex-1 py-2.5 rounded-lg font-medium text-sm transition flex items-center justify-center gap-2 ${
                        isActive
                          ? 'bg-red-50 text-red-600 border border-red-200'
                          : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'
                      } disabled:opacity-30`}
                    >
                      {isActive ? (
                        <>
                          <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                          Stop
                        </>
                      ) : (
                        'Auto'
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Layout>
  );
}
