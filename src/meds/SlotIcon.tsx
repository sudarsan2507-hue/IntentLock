import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { TimeSlot } from '../core/types';

export const SLOT_COLOUR: Record<TimeSlot, string> = {
  morning: '#e8913a',
  noon: '#d8a400',
  evening: '#c4553b',
  night: '#3c4f9a',
};

export function SlotIcon({ slot, size = 28 }: { slot: TimeSlot; size?: number }) {
  const props = { size, color: SLOT_COLOUR[slot], strokeWidth: 2.4, 'aria-hidden': true } as const;
  if (slot === 'morning') return <Sunrise {...props} />;
  if (slot === 'noon') return <Sun {...props} />;
  if (slot === 'evening') return <Sunset {...props} />;
  return <Moon {...props} />;
}
