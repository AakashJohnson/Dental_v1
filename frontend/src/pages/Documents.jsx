import { ShieldCheck, ScanLine, FileLock2 } from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { DocumentLibrary } from '../components/public/DocumentLibrary.jsx';
import { Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { DOCUMENT_FAMILIES as FB_DOCUMENT_FAMILIES } from '../lib/data.js';
import { getDocumentFamilies } from '../api/documentApi.js';
import { useApiData } from '../hooks/useApiData.js';
import { DentalVector } from '../components/public/DentalVector.jsx';

const FEATURES = [
  { icon: FileLock2, t: 'SHA-256 hashed', s: 'Every file fingerprinted on upload', accent: '#4F46E5' },
  { icon: ScanLine, t: 'Virus + OCR scanned', s: 'Text extracted & checked by Document Detective', accent: '#3B82F6' },
  { icon: ShieldCheck, t: 'Clause-validated', s: 'Matched against the cited DCI regulation', accent: '#FB7185' },
];

export default function Documents() {
  const { data: DOCUMENT_FAMILIES } = useApiData(getDocumentFamilies, FB_DOCUMENT_FAMILIES, []);
  const total = DOCUMENT_FAMILIES.reduce((a, f) => a + (f.count || 0), 0);
  return (
    <div>
      <PageHero eyebrow="Document vault" title={`${total} documents across ${DOCUMENT_FAMILIES.length} families`}
        imageSrc="/images/dental-education.webp"
        imageAlt="Dental students learning in a modern simulation laboratory"
        description="Every document required for a new dental college scheme (Form I), organised by family and mapped to its DCI clause. Each upload is hashed, scanned and AI-validated." />

      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh py-12">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-15" />
        <div className="pointer-events-none absolute top-20 right-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />

        <div className="relative max-w-7xl mx-auto px-6">
          <Stagger className="grid sm:grid-cols-3 gap-4 mb-8" stagger={0.1}>
            {FEATURES.map((x, i) => (
              <StaggerItem key={x.t} className="group glow-card holo-shimmer flex items-start gap-4 p-5">
                <DentalVector
                  variant={['documents', 'ai', 'regulation'][i]}
                  accent={x.accent}
                  className="h-16 w-16 flex-shrink-0 transition-transform duration-300 group-hover:scale-105"
                />
                <div>
                  <p className="text-sm font-semibold text-navy">{x.t}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{x.s}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>

          {/* divider */}
          <div className="section-divider mb-8">
            <span className="divider-dot" />
          </div>

          <DocumentLibrary families={DOCUMENT_FAMILIES} />
        </div>
      </section>
    </div>
  );
}
