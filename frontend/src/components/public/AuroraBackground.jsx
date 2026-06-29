/**
 * Global drifting "aurora" — three large, blurred mint/teal blobs that slowly
 * float behind all page content for ambient background motion. Fixed-position,
 * pointer-events-none, and purely CSS-animated (cheap; pauses on reduced-motion).
 */
export function AuroraBackground() {
  return (
    <div className="aurora" aria-hidden="true">
      <span className="aurora-blob aurora-blob-1" />
      <span className="aurora-blob aurora-blob-2" />
      <span className="aurora-blob aurora-blob-3" />
      <span className="aurora-blob aurora-blob-4" />
    </div>
  );
}
