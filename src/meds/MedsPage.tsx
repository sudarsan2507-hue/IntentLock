import { Pill } from 'lucide-react';
import { PageHead } from '../ui/components';
import { useApp } from '../ui/state';
import { AdherenceCard } from './AdherenceCard';
import { MedEditor } from './MedEditor';
import { TakeView } from './TakeView';

export function MedsPage() {
  const { mode } = useApp();
  return (
    <main className="page">
      <PageHead icon={<Pill size={30} />} title="Medicines" colour="var(--meds)"
        say="Your medicines. Tap the speaker to hear how to take each one. Tap the green tick when you have taken it."
        sub={mode === 'caregiver'
          ? 'A plan described by colour, shape and time of day, with instructions in a familiar voice.'
          : undefined} />
      {mode === 'caregiver' ? (
        <div className="grid2" style={{ alignItems: 'start' }}>
          <MedEditor />
          <AdherenceCard />
        </div>
      ) : (
        <TakeView />
      )}
    </main>
  );
}
