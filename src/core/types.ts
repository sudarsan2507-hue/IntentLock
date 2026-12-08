/** The four Buildathon tracks, as one app. */
export type Track = 'voice' | 'meds' | 'pain' | 'move';

export interface Patient {
  id: string;
  name: string;
  /** Age matters for the movement thresholds, which come from studies of older adults. */
  age?: number;
  /** BCP-47 tag used for spoken prompts, e.g. "en-IN", "hi-IN", "ta-IN". */
  voiceLang: string;
  createdAt: number;
}

/** One measurement session on one track. Metrics are plain numbers keyed by metric id. */
export interface Reading {
  id: string;
  track: Track;
  at: number;
  metrics: Record<string, number>;
  /** Readings created by the demo seeder, so they can be cleared in one go. */
  demo?: boolean;
}

export type TimeSlot = 'morning' | 'noon' | 'evening' | 'night';
export type FoodRule = 'before' | 'after' | 'any';
export type PillShape = 'round' | 'oval' | 'capsule' | 'liquid' | 'drop' | 'inhaler';

/** A medicine described by what it looks like, not by its written name. */
export interface Medicine {
  id: string;
  /** Shown to the caregiver only. The patient sees the picture, colour and shape. */
  label: string;
  colour: string;
  shape: PillShape;
  count: number;
  slots: TimeSlot[];
  food: FoodRule;
  /** Optional photo of the real tablet or strip, as a data URL. */
  photo?: string;
  /** Key of a recorded spoken instruction in storage, in the caregiver's own voice. */
  audioKey?: string;
}

export interface DoseLog {
  medicineId: string;
  slot: TimeSlot;
  /** Calendar day in local time, YYYY-MM-DD. */
  day: string;
  status: 'taken' | 'skipped';
  at: number;
  demo?: boolean;
}
