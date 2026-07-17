interface PrayerCounterProps {
  count: number;
  isListening: boolean;
}

export function PrayerCounter({ count, isListening }: PrayerCounterProps) {
  return (
    <div className="flex justify-center">
      <div
        className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-500 ${
          isListening
            ? 'bg-prayer-active/15 animate-pulse'
            : 'bg-gray-100'
        }`}
      >
        <div
          className={`w-40 h-40 rounded-full flex flex-col items-center justify-center ${
            isListening ? 'bg-prayer-active/25' : 'bg-gray-50'
          }`}
        >
          <span
            className={`text-5xl font-bold ${
              isListening ? 'text-prayer-gold' : 'text-gray-700'
            }`}
          >
            {count}
          </span>
          <span className="text-sm text-gray-500">prayers</span>
        </div>
      </div>
    </div>
  );
}
