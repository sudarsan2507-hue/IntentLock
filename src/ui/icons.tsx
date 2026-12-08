import { Activity, HeartPulse, Mic, Pill } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Track } from '../core/types';

export const TRACK_ICON: Record<Track, ReactNode> = {
  voice: <Mic size={30} />,
  meds: <Pill size={30} />,
  pain: <HeartPulse size={30} />,
  move: <Activity size={30} />,
};
