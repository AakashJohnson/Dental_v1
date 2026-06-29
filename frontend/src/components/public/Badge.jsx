import { cn } from '../../lib/cn.js';

/**
 * Eyebrow pill badge (naifs-style): uppercase, wide tracking, tinted with an
 * inset hairline ring. Tones map onto the dental palette.
 */
export function Badge({ children, tone = 'clinic', icon: Icon, className }) {
  const toneClass = {
    clinic: 'eyebrow-clinic',
    gold: 'eyebrow-gold',
    coral: 'eyebrow-coral',
    light: 'eyebrow-light',
  }[tone] || 'eyebrow-clinic';

  return (
    <span className={cn(toneClass, className)}>
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}
