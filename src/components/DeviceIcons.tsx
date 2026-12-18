import React from 'react';
import type { DeviceKind } from '../types/iot';

interface IconProps {
  kind: DeviceKind;
  isOn: boolean;
  className?: string;
}

export const DeviceOutlineIcon: React.FC<IconProps> = ({ kind, isOn, className = 'w-14 h-14' }) => {
  const stroke = isOn && kind === 'bulb' ? '#D97706' : '#1E293B';

  switch (kind) {
    case 'bulb':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {isOn && (
            <circle cx="32" cy="24" r="19" fill="#FEF08A" fillOpacity="0.65" />
          )}
          <path
            d="M32 10C23.7 10 17 16.7 17 25C17 30.2 19.6 34.8 23.6 37.5C24.8 38.3 25.5 39.6 25.5 41V43H38.5V41C38.5 39.6 39.2 38.3 40.4 37.5C44.4 34.8 47 30.2 47 25C47 16.7 40.3 10 32 10Z"
            fill={isOn ? '#FDE047' : 'none'}
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M33.5 19L28 26.5H33L30.5 33L36 25.5H31L33.5 19Z"
            fill={isOn ? '#B45309' : '#1E293B'}
          />
          <path d="M26 47.5H38" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M28 52H36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case 'ac':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="8"
            y="18"
            width="48"
            height="22"
            rx="4"
            stroke="#1E293B"
            strokeWidth="2.8"
          />
          <path d="M16 32H48" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M21 25H43" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M15 39.5H49V40C49 41.1 48.1 42 47 42H17C15.9 42 15 41.1 15 40V39.5Z"
            fill="#1E293B"
          />
          {isOn && (
            <>
              <path d="M21 47V52" stroke="#199CFF" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M32 47V54" stroke="#199CFF" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M43 47V52" stroke="#199CFF" strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}
        </svg>
      );

    case 'fridge':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="20"
            y="10"
            width="24"
            height="44"
            rx="3.5"
            stroke="#1E293B"
            strokeWidth="2.8"
          />
          <path d="M20 26H44" stroke="#1E293B" strokeWidth="2.5" />
          <path d="M25 16V21" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M25 32V40" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 54V56.5M40 54V56.5" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'tv':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="10"
            y="15"
            width="44"
            height="28"
            rx="3"
            fill={isOn ? '#E0F2FE' : 'none'}
            stroke="#1E293B"
            strokeWidth="2.8"
          />
          <path d="M32 43V51" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M22 51H42" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case 'microwave':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="10"
            y="18"
            width="44"
            height="28"
            rx="3.5"
            stroke="#1E293B"
            strokeWidth="2.8"
          />
          <rect
            x="15"
            y="23"
            width="26"
            height="18"
            rx="2"
            fill={isOn ? '#FEF3C7' : 'none'}
            stroke="#1E293B"
            strokeWidth="2.4"
          />
          <path d="M23 32H33" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="47.5" cy="27" r="2" fill="#1E293B" />
          <rect x="45.5" y="33" width="4" height="7" rx="1" fill="#1E293B" />
        </svg>
      );

    case 'fan':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="30" r="17" stroke="#1E293B" strokeWidth="2.8" />
          <circle cx="32" cy="30" r="4" fill={isOn ? '#199CFF' : '#1E293B'} />
          <path
            d="M32 15C35.5 15 37 18.5 34.5 23.5C33.5 25.5 32 26 32 26C32 26 28.5 23.5 28.5 19.5C28.5 16.5 30 15 32 15Z"
            stroke="#1E293B"
            strokeWidth="2.2"
          />
          <path
            d="M45 37.5C43.2 40.5 39.5 40 36.2 35.8C34.8 34 35.3 32.2 35.3 32.2C35.3 32.2 39.2 30.8 42.6 32.8C45.2 34.3 46 36 45 37.5Z"
            stroke="#1E293B"
            strokeWidth="2.2"
          />
          <path
            d="M19 37.5C18 36 18.8 34.3 21.4 32.8C24.8 30.8 28.7 32.2 28.7 32.2C28.7 32.2 29.2 34 27.8 35.8C24.5 40 20.8 40.5 19 37.5Z"
            stroke="#1E293B"
            strokeWidth="2.2"
          />
          <path d="M24 52H40" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
  }
};
