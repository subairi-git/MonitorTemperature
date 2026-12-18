import React, { useEffect, useState } from 'react';
import { Cloud, Droplets } from 'lucide-react';

interface Props {
  activeRoom: string;
  onSelectRoom: (room: string) => void;
  temperature: number | null;
  humidity: number | null;
}

const ROOM_SETS = [
  ['Bedroom', 'Living Room', 'Garage', 'Kitchen'],
  ['IoT Lab', 'Server Rack', 'Greenhouse', 'Studio'],
  ['Lobby', 'Control Room', 'Terrace', 'Workshop'],
];

export const RoomsAndWeatherPanel: React.FC<Props> = ({
  activeRoom,
  onSelectRoom,
  temperature,
  humidity,
}) => {
  const [pageIdx, setPageIdx] = useState(0);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dayStr = now.toLocaleDateString('en-US', { weekday: 'long' });
  const dateStr = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const rooms = ROOM_SETS[pageIdx];

  return (
    <div className="flex flex-col justify-between pt-2 text-white">
      <h2 className="text-lg font-semibold tracking-tight text-white/95">Rooms</h2>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-2xl font-medium leading-tight">{dayStr}</p>
          <p className="text-xl text-white/85 font-normal">{dateStr}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-3xl sm:text-4xl font-bold tracking-tight font-mono-tabular">
              {temperature !== null ? `${Math.round(temperature)}° C` : '--° C'}
            </div>
            <div className="flex items-center justify-end gap-1 text-xs text-white/80 font-mono-tabular mt-0.5">
              <Droplets className="w-3.5 h-3.5" />
              <span>{humidity !== null ? `${humidity.toFixed(0)}% RH` : '--% RH'}</span>
            </div>
          </div>
          <Cloud className="w-11 h-11 text-white fill-white/95 drop-shadow-md shrink-0" />
        </div>
      </div>

      {/* 2x2 Room Pill Grid */}
      <div className="mt-6 grid grid-cols-2 gap-3">
        {rooms.map((room) => {
          const isActive = activeRoom === room;
          return (
            <button
              key={room}
              type="button"
              onClick={() => onSelectRoom(room)}
              className={`relative py-2.5 px-4 rounded-full text-sm font-semibold transition-all duration-150 shadow-[0_8px_20px_rgba(9,25,60,0.18)] cursor-pointer truncate ${
                isActive
                  ? 'bg-white text-[#199CFF]'
                  : 'bg-white/95 text-slate-700 hover:bg-white'
              }`}
            >
              {room}
              {isActive && (
                <span
                  className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-[#199CFF]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Carousel Dots */}
      <div className="mt-5 flex items-center justify-center gap-2.5">
        {ROOM_SETS.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setPageIdx(idx)}
            aria-label={`Show room group ${idx + 1}`}
            className={`w-2.5 h-2.5 rounded-full transition-all cursor-pointer ${
              pageIdx === idx
                ? 'bg-[#199CFF] ring-2 ring-white scale-110'
                : 'bg-white/80 hover:bg-white'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
