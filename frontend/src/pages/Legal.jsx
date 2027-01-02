import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Panel } from '../components/arena/kit';
import { LEGAL_DOCS } from '../utils/legalDocs';

export default function Legal() {
  const { doc } = useParams();
  const d = LEGAL_DOCS[doc] || LEGAL_DOCS.privacy;
  return (
    <div className="max-w-2xl mx-auto pb-8">
      <header className="flex items-center gap-3 pt-1">
        <Link to="/settings" aria-label="Back to Settings" className="w-10 h-10 -ml-1 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200 active:scale-95"><ArrowLeft size={18} /></Link>
        <h1 className="font-display text-[24px] font-semibold tracking-tight text-white">{d.title}</h1>
      </header>
      <Panel as="div" className="mt-5 p-5 space-y-5">
        {d.sections.map(([h, t]) => (
          <section key={h}>
            <h2 className="text-[15px] font-semibold text-white">{h}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-400">{t}</p>
          </section>
        ))}
      </Panel>
    </div>
  );
}
