import { Check, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { newId, savePatient } from '../core/storage';
import { useApp } from '../ui/state';
import { loadDemo } from './demo';

export const LANGS = [
  { tag: 'en-IN', name: 'English' },
  { tag: 'hi-IN', name: 'हिन्दी Hindi' },
  { tag: 'ta-IN', name: 'தமிழ் Tamil' },
  { tag: 'te-IN', name: 'తెలుగు Telugu' },
  { tag: 'kn-IN', name: 'ಕನ್ನಡ Kannada' },
  { tag: 'ml-IN', name: 'മലയാളം Malayalam' },
  { tag: 'bn-IN', name: 'বাংলা Bengali' },
  { tag: 'mr-IN', name: 'मराठी Marathi' },
];

/** Who is being cared for. The language sets the voice used for spoken prompts. */
export function Setup({ onDone }: { onDone?: () => void }) {
  const { patient, refresh } = useApp();
  const [name, setName] = useState(patient?.name ?? '');
  const [age, setAge] = useState(patient?.age ? String(patient.age) : '');
  const [lang, setLang] = useState(patient?.voiceLang ?? 'en-IN');

  const save = async () => {
    await savePatient({
      id: patient?.id ?? newId(),
      createdAt: patient?.createdAt ?? Date.now(),
      name: name.trim() || 'Patient',
      age: age ? Number(age) : undefined,
      voiceLang: lang,
    });
    await refresh();
    onDone?.();
  };

  return (
    <div className="card stack">
      <h2>{patient ? 'About them' : 'Who are you caring for?'}</h2>
      <div className="field">
        <label htmlFor="p-name">Name</label>
        <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lakshmi" />
      </div>
      <div className="field">
        <label htmlFor="p-age">Age</label>
        <input id="p-age" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))} />
      </div>
      <div className="field">
        <label htmlFor="p-lang">Language for spoken prompts</label>
        <select id="p-lang" value={lang} onChange={(e) => setLang(e.target.value)}>
          {LANGS.map((l) => <option key={l.tag} value={l.tag}>{l.name}</option>)}
        </select>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        Prompts use the phone's own voices. If a language has no voice installed, record medicine instructions in your own voice instead.
      </p>
      <div className="row">
        <button className="btn" onClick={() => void save()}><Check size={22} /> Save</button>
        {!patient && (
          <button className="btn ghost" onClick={async () => { await loadDemo(); await refresh(); onDone?.(); }}>
            <Sparkles size={20} /> Try a demo patient instead
          </button>
        )}
      </div>
    </div>
  );
}
