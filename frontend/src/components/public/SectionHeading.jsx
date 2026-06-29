import { cn } from '../../lib/cn.js';
import { Badge } from './Badge.jsx';
import { Stagger, StaggerItem } from './Reveal.jsx';

export function SectionHeading({ eyebrow, title, description, dark = false, center = true, className = '' }) {
  return (
    <Stagger className={cn('mb-10', center && 'text-center', className)} amount={0.4} stagger={0.1}>
      {eyebrow && (
        <StaggerItem className={cn('mb-4', center && 'flex justify-center')}>
          <Badge tone={dark ? 'gold' : 'clinic'} className={dark ? 'badge-glow' : ''}>{eyebrow}</Badge>
        </StaggerItem>
      )}
      <StaggerItem
        as="h2"
        className={cn('font-display text-3xl tracking-tight md:text-5xl', dark ? 'text-white' : 'text-navy')}
      >
        {title}
      </StaggerItem>

      {/* decorative tricolor-inspired underline */}
      <StaggerItem className={cn('mt-3', center && 'flex justify-center')}>
        <div className="flex items-center gap-1.5">
          <span className={cn('h-0.5 w-12 rounded-full', dark ? 'bg-gradient-to-r from-gold/60 to-gold/20' : 'bg-gradient-to-r from-clinic to-azure')} />
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: dark ? 'rgba(252,211,77,0.6)' : '#4F46E5', boxShadow: dark ? '0 0 8px rgba(252,211,77,0.5)' : '0 0 8px rgba(79, 70, 229,0.5)' }}
          />
          <span className={cn('h-0.5 w-6 rounded-full', dark ? 'bg-gold/30' : 'bg-azure/50')} />
        </div>
      </StaggerItem>

      {description && (
        <StaggerItem
          as="p"
          className={cn('mt-4 max-w-2xl text-base md:text-lg', center && 'mx-auto', dark ? 'text-white/75' : 'text-slate-600')}
        >
          {description}
        </StaggerItem>
      )}
    </Stagger>
  );
}
