import React, { useEffect, useState } from 'react';

interface CountdownTimerProps {
  spinDate: string;
  spinTime: string;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function computeRemaining(spinDate: string, spinTime: string): TimeParts | null {
  if (!spinDate) return null;
  const timePart = spinTime && /^\d{2}:\d{2}/.test(spinTime) ? spinTime : '18:00';
  const target = new Date(`${spinDate}T${timePart}:00`);
  if (Number.isNaN(target.getTime())) return null;

  const diff = target.getTime() - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false };
}

export function CountdownTimer({ spinDate, spinTime }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState<TimeParts | null>(() =>
    computeRemaining(spinDate, spinTime)
  );

  useEffect(() => {
    setRemaining(computeRemaining(spinDate, spinTime));
    if (!spinDate) return;
    const timer = window.setInterval(() => {
      setRemaining(computeRemaining(spinDate, spinTime));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [spinDate, spinTime]);

  if (!remaining) {
    return (
      <p className="text-sm text-[#57534E]">
        Spin schedule will be announced by the organizer soon.
      </p>
    );
  }

  if (remaining.isPast) {
    return (
      <p className="text-sm font-medium text-[#1B4332]">
        Scheduled spin time has arrived — awaiting organizer activation.
      </p>
    );
  }

  const units = [
    { label: 'Days', value: remaining.days },
    { label: 'Hours', value: remaining.hours },
    { label: 'Minutes', value: remaining.minutes },
    { label: 'Seconds', value: remaining.seconds },
  ];

  return (
    <div className="grid grid-cols-4 gap-3 sm:gap-4 max-w-md">
      {units.map((unit) => (
        <div
          key={unit.label}
          className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl py-3 px-2 text-center"
        >
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#1B4332]">
            {String(unit.value).padStart(2, '0')}
          </div>
          <div className="text-xs text-[#57534E] mt-0.5">{unit.label}</div>
        </div>
      ))}
    </div>
  );
}
