import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import type { DoseLog, Medicine, Patient, Reading } from './types';

/**
 * Everything is stored on the device, in IndexedDB. Nothing is sent anywhere:
 * the app is meant to work in a village clinic or a home with no connection.
 */
let store: UseStore | undefined;
const db = () => (store ??= createStore('baseline-care', 'kv'));

const K = { patient: 'patient', readings: 'readings', meds: 'medicines', doses: 'doses' } as const;

export const newId = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export async function getPatient(): Promise<Patient | undefined> {
  return get<Patient>(K.patient, db());
}
export async function savePatient(p: Patient): Promise<void> {
  await set(K.patient, p, db());
}

export async function getReadings(): Promise<Reading[]> {
  return (await get<Reading[]>(K.readings, db())) ?? [];
}
export async function addReading(r: Omit<Reading, 'id'>): Promise<Reading> {
  const reading: Reading = { ...r, id: newId() };
  const all = await getReadings();
  all.push(reading);
  all.sort((a, b) => a.at - b.at);
  await set(K.readings, all, db());
  return reading;
}
export async function saveReadings(all: Reading[]): Promise<void> {
  await set(K.readings, [...all].sort((a, b) => a.at - b.at), db());
}

export async function getMedicines(): Promise<Medicine[]> {
  return (await get<Medicine[]>(K.meds, db())) ?? [];
}
export async function saveMedicines(meds: Medicine[]): Promise<void> {
  await set(K.meds, meds, db());
}

export async function getDoses(): Promise<DoseLog[]> {
  return (await get<DoseLog[]>(K.doses, db())) ?? [];
}
export async function saveDoses(doses: DoseLog[]): Promise<void> {
  await set(K.doses, doses, db());
}
/** Records a dose, replacing any earlier answer for the same medicine, slot and day. */
export async function logDose(entry: DoseLog): Promise<DoseLog[]> {
  const doses = (await getDoses()).filter(
    (d) => !(d.medicineId === entry.medicineId && d.slot === entry.slot && d.day === entry.day),
  );
  doses.push(entry);
  await saveDoses(doses);
  return doses;
}

/** Recorded instructions are kept as Blobs under their own keys. */
export async function saveAudio(key: string, blob: Blob): Promise<void> {
  await set(`audio:${key}`, blob, db());
}
export async function getAudio(key: string): Promise<Blob | undefined> {
  return get<Blob>(`audio:${key}`, db());
}
export async function deleteAudio(key: string): Promise<void> {
  await del(`audio:${key}`, db());
}

/** Wipes every stored record. Used by "start over" and when leaving demo mode. */
export async function clearAll(): Promise<void> {
  const meds = await getMedicines();
  await Promise.all(meds.filter((m) => m.audioKey).map((m) => deleteAudio(m.audioKey!)));
  await Promise.all([...Object.values(K), 'value:painRest'].map((k) => del(k, db())));
}

export const dayKey = (t: number | Date = Date.now()) => {
  const d = new Date(t);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

/** Small named values, such as the resting face used by the pain watch. */
export async function getValue<T>(key: string): Promise<T | undefined> {
  return get<T>(`value:${key}`, db());
}
export async function setValue<T>(key: string, value: T): Promise<void> {
  await set(`value:${key}`, value, db());
}
