import { Check, Smile, Volume2, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { getAudio, logDose } from '../core/storage';
import type { Medicine, TimeSlot } from '../core/types';
import { speak } from '../ui/speak';
import { useApp } from '../ui/state';
import { FoodIcon } from './MedEditor';
import { playBlob } from './media';
import { PillGlyph } from './PillGlyph';
import { SLOTS, doseDay, dosesForDay, sayDose, slotAt, slotEnd, type ScheduledDose } from './schedule';
import { SLOT_COLOUR, SlotIcon } from './SlotIcon';

/**
 * The patient's view. No words are needed: the time of day is a picture of the sky,
 * each medicine is drawn in its real colour and shape (or shown as a photo),
 * the amount is shown by repeating the drawing, and a tap plays the instruction
 * in the caregiver's own voice.
 */
export function TakeView() {
  const { medicines, doses, refresh, patient } = useApp();
  const [now] = useState(() => new Date());
  const day = doseDay(now);
  const current = slotAt(now);
  const today = dosesForDay(medicines, doses, day);
  const dueNow = today.filter((d) => d.slot === current);
  const nextSlot = SLOTS.find((s) => s.id !== current && today.some((d) => d.slot === s.id && !d.log && slotEnd(day, s.id) > now.getTime()));

  const hear = async (med: Medicine, slot: TimeSlot) => {
    const blob = med.audioKey ? await getAudio(med.audioKey) : undefined;
    if (blob) await playBlob(blob).catch(() => speak(sayDose(med, slot), patient?.voiceLang));
    else speak(sayDose(med, slot), patient?.voiceLang);
  };
  const answer = async (d: ScheduledDose, status: 'taken' | 'skipped') => {
    await logDose({ medicineId: d.med.id, slot: d.slot, day, status, at: Date.now() });
    await refresh();
    if (status === 'taken') speak('Well done.', patient?.voiceLang);
  };

  if (!medicines.length) {
    return (
      <div className="card empty">
        <p>No medicines have been set up yet.</p>
        <p className="small">Switch to <strong>Caregiver</strong> at the top to add them.</p>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="card" aria-label="Today">
        <div className="row" style={{ justifyContent: 'space-around' }}>
          {SLOTS.map((s) => {
            const mine = today.filter((d) => d.slot === s.id);
            const over = slotEnd(day, s.id) < now.getTime();
            const allTaken = mine.length > 0 && mine.every((d) => d.log?.status === 'taken');
            const missed = mine.some((d) => d.log?.status === 'skipped' || (!d.log && over));
            return (
              <div key={s.id} style={{ display: 'grid', justifyItems: 'center', gap: 6, opacity: mine.length ? 1 : 0.3 }}
                aria-label={`${s.say}: ${!mine.length ? 'nothing' : allTaken ? 'done' : missed ? 'missed' : 'to take'}`}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  border: `4px solid ${s.id === current ? SLOT_COLOUR[s.id] : 'transparent'}`, background: '#fff',
                }}>
                  <SlotIcon slot={s.id} size={34} />
                </div>
                {mine.length > 0 && (allTaken ? <Check size={26} color="var(--ok)" strokeWidth={3} /> :
                  missed ? <X size={26} color="var(--flag)" strokeWidth={3} /> : <span style={{ width: 14, height: 14, borderRadius: '50%', border: '3px solid var(--line)', margin: 6 }} />)}
              </div>
            );
          })}
        </div>
      </div>

      {dueNow.length ? dueNow.map((d) => (
        <div key={d.med.id} className="card" style={{ '--c': SLOT_COLOUR[d.slot], borderLeft: `10px solid ${SLOT_COLOUR[d.slot]}` } as CSSProperties}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: 18 }}>
              <SlotIcon slot={d.slot} size={48} />
              <div className="row" style={{ gap: 4 }} aria-label={`${d.med.count} of these`}>
                {d.med.photo ? (
                  <img src={d.med.photo} alt="" width={96} height={96} style={{ borderRadius: 18, objectFit: 'cover', border: '3px solid var(--line)' }} />
                ) : null}
                {Array.from({ length: Math.max(1, Math.ceil(d.med.count)) }, (_, i) => (
                  <span key={i} style={d.med.count === 0.5 ? { width: 40, overflow: 'hidden', display: 'inline-block' } : undefined}>
                    <PillGlyph shape={d.med.shape} colour={d.med.colour} size={80} />
                  </span>
                ))}
              </div>
              <span style={{ transform: 'scale(1.6)', marginLeft: 12 }}><FoodIcon rule={d.med.food} /></span>
            </div>
            <button className="icon-btn" style={{ width: 72, height: 72 }} aria-label="Hear how to take it" onClick={() => void hear(d.med, d.slot)}>
              <Volume2 size={34} />
            </button>
          </div>
          {d.log ? (
            <p className="row" style={{ marginTop: 16, fontSize: 22, fontWeight: 700, color: d.log.status === 'taken' ? 'var(--ok)' : 'var(--flag)' }}>
              {d.log.status === 'taken' ? <><Check size={34} strokeWidth={3} /> Taken</> : <><X size={34} strokeWidth={3} /> Not taken</>}
            </p>
          ) : (
            <div className="row" style={{ marginTop: 18 }}>
              <button className="btn big yes" style={{ flex: 2 }} onClick={() => void answer(d, 'taken')} aria-label="I have taken it">
                <Check size={44} strokeWidth={3} />
              </button>
              <button className="btn big no" style={{ flex: 1 }} onClick={() => void answer(d, 'skipped')} aria-label="Not now">
                <X size={40} strokeWidth={3} />
              </button>
            </div>
          )}
        </div>
      )) : (
        <div className="card empty">
          <Smile size={64} color="var(--ok)" />
          <p style={{ fontSize: 20 }}>Nothing to take now.</p>
          {nextSlot && <p className="row" style={{ justifyContent: 'center' }}>Next: <SlotIcon slot={nextSlot.id} size={36} /></p>}
        </div>
      )}
    </div>
  );
}
