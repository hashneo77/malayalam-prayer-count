interface TranscriptDisplayProps {
  transcript: string;
  isListening: boolean;
}

export function TranscriptDisplay({ transcript, isListening }: TranscriptDisplayProps) {
  if (!transcript && !isListening) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs text-gray-500 uppercase tracking-wide">
          Live Transcript
        </span>
        {isListening && (
          <span className="flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-prayer-active opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-prayer-active" />
          </span>
        )}
      </div>
      <p className="text-gray-700 text-sm leading-relaxed min-h-[2rem]">
        {transcript || (isListening ? 'Listening...' : '')}
      </p>
    </div>
  );
}
