import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { PrayerCounter } from '../components/PrayerCounter';
import { useAuth } from '../hooks/useAuth';
import { usePrayerSession } from '../hooks/usePrayerSession';

export function PrayerSession() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const {
    sessionState,
    prayerCount,
    sessionDuration,
    statusMessage,
    startSession,
    stopSession,
    manualIncrement,
  } = usePrayerSession(user?.uid ?? '');

  const isListening = sessionState.type === 'listening';

  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <Layout>
      <div className="max-w-lg mx-auto space-y-6 pb-20">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              if (isListening) stopSession();
              navigate('/dashboard');
            }}
            className="text-gray-500 hover:text-gray-700"
          >
            &larr; Back
          </button>
          <h1 className="text-2xl font-bold text-gray-800">Prayer Session</h1>
        </div>

        <div className="py-8">
          <PrayerCounter count={prayerCount} isListening={isListening} />
        </div>

        {isListening && (
          <div className="text-center">
            <span className="text-lg font-mono text-gray-600">
              {formatDuration(sessionDuration)}
            </span>
          </div>
        )}

        {sessionState.type === 'loading_model' && (
          <div className="text-center space-y-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-prayer-purple mx-auto" />
            <p className="text-gray-500">Starting microphone...</p>
          </div>
        )}

        {sessionState.type === 'error' && (
          <div className="text-center space-y-2">
            <p className="text-red-500 text-sm">{sessionState.message}</p>
            <button
              onClick={startSession}
              className="text-prayer-purple hover:underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={manualIncrement}
            className="flex-1 py-4 rounded-xl font-medium text-lg bg-prayer-purple text-white hover:bg-purple-700 transition"
          >
            +1 Count
          </button>
          <button
            onClick={isListening ? stopSession : startSession}
            disabled={sessionState.type === 'loading_model'}
            className={`flex-1 py-4 rounded-xl font-medium text-lg transition flex items-center justify-center gap-2 ${
              isListening
                ? 'bg-red-50 text-red-600 border-2 border-red-200 hover:bg-red-100'
                : 'bg-prayer-active/10 text-prayer-active border-2 border-prayer-active/30 hover:bg-prayer-active/20'
            } disabled:opacity-50`}
          >
            {isListening ? (
              <>
                <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                Stop
              </>
            ) : (
              'Auto Count'
            )}
          </button>
        </div>

        {statusMessage && statusMessage.startsWith('Error') && (
          <div className="rounded-lg p-3 text-sm bg-red-50 border border-red-200 text-red-700">
            {statusMessage}
          </div>
        )}
      </div>
    </Layout>
  );
}
