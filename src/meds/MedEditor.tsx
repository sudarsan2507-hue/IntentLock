import { Camera, Check, Mic, Pencil, Play, Plus, Square, Trash2, Utensils, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { deleteAudio, getAudio, newId, saveAudio, saveMedicines } from '../core/storage';
import type { FoodRule, Medicine, TimeSlot } from '../core/types';
import { speak } from '../ui/speak';
import { useApp } from '../ui/state';
import { photoToDataUrl, playBlob, recordClip } from './media';
import { PILL_COLOURS, PILL_SHAPES, PillGlyph } from './PillGlyph';
import { SLOTS, sayDose } from './schedule';
import { SlotIcon } from './SlotIcon';

const blank = (): Medicine => ({
  id: newId(), label: '', colour: 'white', shape: 'round', count: 1, slots: ['morning'], food: 'after',
});

const FOOD: { id: FoodRule; label: string }[] = [
  { id: 'before', label: 'Before food' },
  { id: 'after', label: 'After food' },
  { id: 'any', label: 'Any time' },
];

const pick = (on: boolean): CSSProperties => ({
  minHeight: 56, minWidth: 56, padding: '6px 10px', borderRadius: 16, cursor: 'pointer', background: on ? '#e9f4ee' : '#fff',
  border: `3px solid ${on ? 'var(--meds)' : 'var(--line)'}`, display: 'inline-grid', placeItems: 'center',
});

/** Caregiver screen: describe each medicine by what it looks like, and record how to take it. */
export function MedEditor() {
  const { medicines, refresh, patient } = useApp();
  const [draft, setDraft] = useState<Medicine | null>(null);
  const [recording, setRecording] = useState<{ stop: () => Promise<Blob> } | null>(null);
  const [error, setError] = useState('');

  const save = async () => {
    if (!draft) return;
    const rest = medicines.filter((m) => m.id !== draft.id);
    await saveMedicines([...rest, { ...draft, label: draft.label.trim() || `${draft.colour} ${draft.shape}` }]);
    setDraft(null);
    await refresh();
  };
  const remove = async (m: Medicine) => {
    if (m.audioKey) await deleteAudio(m.audioKey);
    await saveMedicines(medicines.filter((x) => x.id !== m.id));
    await refresh();
  };
  const toggleRec = async () => {
    setError('');
    if (!draft) return;
    if (recording) {
      const blob = await recording.stop();
      setRecording(null);
      const key = draft.audioKey ?? `med-${draft.id}`;
      await saveAudio(key, blob);
      setDraft({ ...draft, audioKey: key });
      return;
    }
    try {
      setRecording(await recordClip());
    } catch {
      setError('The microphone could not be opened.');
    }
  };
  const play = async (m: Medicine) => {
    const blob = m.audioKey ? await getAudio(m.audioKey) : undefined;
    if (blob) await playBlob(blob);
    else speak(sayDose(m, m.slots[0] ?? 'morning'), patient?.voiceLang);
  };

  if (draft) {
    const d = draft;
    const set = (p: Partial<Medicine>) => setDraft({ ...d, ...p });
    return (
      <div className="card stack">
        <div className="row">
          {d.photo ? <img src={d.photo} alt="" width={72} height={72} style={{ borderRadius: 14, objectFit: 'cover' }} /> : <PillGlyph shape={d.shape} colour={d.colour} size={72} />}
          <h2 style={{ margin: 0 }}>{medicines.some((m) => m.id === d.id) ? 'Edit medicine' : 'Add a medicine'}</h2>
        </div>
        <div className="field">
          <label htmlFor="med-label">Name (only you see this)</label>
          <input id="med-label" value={d.label} onChange={(e) => set({ label: e.target.value })} placeholder="e.g. Metformin 500 mg" />
        </div>
        <div className="field">
          <label>Colour</label>
          <div className="row">
            {PILL_COLOURS.map((c) => (
              <button key={c.id} type="button" aria-label={c.id} aria-pressed={d.colour === c.id} onClick={() => set({ colour: c.id })} style={pick(d.colour === c.id)}>
                <span style={{ width: 28, height: 28, borderRadius: '50%', background: c.hex, border: '2px solid #17282a' }} />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Shape</label>
          <div className="row">
            {PILL_SHAPES.map((s) => (
              <button key={s} type="button" aria-label={s} aria-pressed={d.shape === s} onClick={() => set({ shape: s })} style={pick(d.shape === s)}>
                <PillGlyph shape={s} colour={d.colour} size={40} />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>How many each time</label>
          <div className="row">
            {[0.5, 1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={d.count === n} onClick={() => set({ count: n })} style={{ ...pick(d.count === n), fontWeight: 700, fontSize: 20 }}>
                {n === 0.5 ? '½' : n}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>When</label>
          <div className="row">
            {SLOTS.map((s) => {
              const on = d.slots.includes(s.id);
              const slots: TimeSlot[] = on ? d.slots.filter((x) => x !== s.id) : [...d.slots, s.id];
              return (
                <button key={s.id} type="button" aria-label={s.say} aria-pressed={on} onClick={() => set({ slots })} style={pick(on)}>
                  <SlotIcon slot={s.id} size={30} />
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <label>Food</label>
          <div className="row">
            {FOOD.map((f) => (
              <button key={f.id} type="button" aria-pressed={d.food === f.id} onClick={() => set({ food: f.id })} style={{ ...pick(d.food === f.id), gridAutoFlow: 'column', gap: 8 }}>
                <FoodIcon rule={f.id} /> <span className="small">{f.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <label className="btn ghost" style={{ cursor: 'pointer' }}>
            <Camera size={22} /> {d.photo ? 'Retake photo' : 'Photo of the tablet'}
            <input type="file" accept="image/*" capture="environment" hidden
              onChange={async (e) => e.target.files?.[0] && set({ photo: await photoToDataUrl(e.target.files[0]) })} />
          </label>
          <button type="button" className="btn ghost" onClick={() => void toggleRec()} style={recording ? { borderColor: 'var(--flag)', color: 'var(--flag)' } : undefined}>
            {recording ? <><Square size={20} /> Stop recording</> : <><Mic size={22} /> {d.audioKey ? 'Re-record instruction' : 'Record instruction'}</>}
          </button>
          <button type="button" className="btn ghost" onClick={() => void play(d)}><Play size={22} /> Hear it</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Record it in the language they speak: “One white tablet after breakfast.” Without a recording, the phone reads out:
          <em> {sayDose(d, d.slots[0] ?? 'morning')}</em>
        </p>
        {error && <p className="note" role="alert">{error}</p>}
        <div className="row">
          <button className="btn" style={{ background: 'var(--meds)' }} disabled={!d.slots.length || !!recording} onClick={() => void save()}>
            <Check size={22} /> Save
          </button>
          <button className="btn ghost" onClick={() => setDraft(null)}><X size={22} /> Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Medicine plan</h2>
        <button className="btn" style={{ background: 'var(--meds)' }} onClick={() => setDraft(blank())}><Plus size={22} /> Add</button>
      </div>
      {!medicines.length && <p className="muted">No medicines yet. Add each one by its colour and shape, then record how to take it.</p>}
      {medicines.map((m) => (
        <div key={m.id} className="row" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          {m.photo ? <img src={m.photo} alt="" width={52} height={52} style={{ borderRadius: 12, objectFit: 'cover' }} /> : <PillGlyph shape={m.shape} colour={m.colour} size={52} />}
          <div style={{ flex: 1, minWidth: 140 }}>
            <strong>{m.label}</strong>
            <div className="row" style={{ gap: 6 }}>
              {m.slots.map((s) => <SlotIcon key={s} slot={s} size={22} />)}
              <span className="muted small">× {m.count === 0.5 ? '½' : m.count} · {FOOD.find((f) => f.id === m.food)?.label}{m.audioKey ? ' · recorded' : ''}</span>
            </div>
          </div>
          <button className="icon-btn" aria-label={`Hear ${m.label}`} onClick={() => void play(m)}><Play size={22} /></button>
          <button className="icon-btn" aria-label={`Edit ${m.label}`} onClick={() => setDraft(m)}><Pencil size={22} /></button>
          <button className="icon-btn" aria-label={`Remove ${m.label}`} onClick={() => void remove(m)}><Trash2 size={22} /></button>
        </div>
      ))}
    </div>
  );
}

/** Before food: plate with an arrow into it. After food: arrow out of the plate. */
export function FoodIcon({ rule, size = 26 }: { rule: FoodRule; size?: number }) {
  if (rule === 'any') return <Utensils size={size} aria-hidden opacity={0.35} />;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }} aria-hidden>
      {rule === 'before' && <Arrow size={size} />}
      <Utensils size={size} />
      {rule === 'after' && <Arrow size={size} />}
    </span>
  );
}
const Arrow = ({ size }: { size: number }) => (
  <svg width={size * 0.7} height={size} viewBox="0 0 18 24" aria-hidden>
    <path d="M2 12h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
