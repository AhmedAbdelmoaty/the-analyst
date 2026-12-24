import type { PointerEvent } from 'react';
import { platformAudio } from '@/features/platform-audio/mixer';

/** The hub cover's mouse tilt, shared by game and video cards. */
export const coverTilt = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches || platformAudio.snapshot().reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--card-tilt-x', `${((event.clientY - rect.top) / rect.height - .5) * -5}deg`);
    event.currentTarget.style.setProperty('--card-tilt-y', `${((event.clientX - rect.left) / rect.width - .5) * 5}deg`);
  },
  onPointerLeave(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.removeProperty('--card-tilt-x');
    event.currentTarget.style.removeProperty('--card-tilt-y');
  },
};
