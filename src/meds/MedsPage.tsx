import { Pill } from 'lucide-react';
import { PageHead } from '../ui/components';
import { MedEditor } from './MedEditor';

export function MedsPage() {
  return (
    <main className="page">
      <PageHead icon={<Pill size={30} />} title="Medicines" colour="var(--meds)"
        sub="A plan described by colour, shape and time of day, with instructions in a familiar voice." />
      <MedEditor />
    </main>
  );
}
