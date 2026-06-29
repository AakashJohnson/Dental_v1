import { motion } from 'framer-motion';
import { Badge } from './Badge.jsx';
import { Atmosphere } from './Atmosphere.jsx';
import { Stagger, StaggerItem } from './Reveal.jsx';

const floatingShapes = [
  { size: 8, x: '12%', y: '18%', delay: 0, rotate: 45 },
  { size: 6, x: '85%', y: '25%', delay: 0.5, rotate: 12 },
  { size: 10, x: '78%', y: '72%', delay: 1.2, rotate: 60 },
  { size: 5, x: '22%', y: '80%', delay: 0.8, rotate: 30 },
  { size: 7, x: '55%', y: '12%', delay: 1.5, rotate: 72 },
];

export function PageHero({ eyebrow, title, description, imageSrc, imageAlt = '', children }) {
  return (
    <section className="public-banner-opaque relative overflow-hidden bg-gradient-to-br from-navy via-clinic-900 to-azure-dark text-white">
      {imageSrc && (
        <>
          <img
            src={imageSrc}
            alt={imageAlt}
            className="absolute inset-y-0 right-0 h-full w-full object-cover opacity-35 hero-ken-burns lg:w-[62%] lg:opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/20 lg:via-navy/80" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy/70 via-transparent to-transparent" />
        </>
      )}
      <div className="absolute inset-0 dot-grid opacity-30" />
      <Atmosphere variant="dark" />
      <div className="pointer-events-none absolute -top-10 right-1/4 h-96 w-96 rounded-full bg-clinic/25 blur-xl float-slower" />
      <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-iris/25 blur-xl float-slow" />
      <div className="pointer-events-none absolute top-1/3 right-[10%] h-56 w-56 rounded-full bg-gold/10 blur-xl float-slow" />
      <div className="pointer-events-none absolute -bottom-10 right-1/3 h-64 w-64 rounded-full bg-plum/15 blur-xl float-slower" />

      {/* floating geometric shapes */}
      {floatingShapes.map((s, i) => (
        <motion.div
          key={i}
          className="pointer-events-none absolute rounded-sm border border-white/15 bg-white/8"
          style={{
            width: s.size,
            height: s.size,
            left: s.x,
            top: s.y,
            rotate: s.rotate,
            boxShadow: '0 0 8px rgba(79, 70, 229,0.15)',
          }}
          animate={{
            y: [0, -12, 0],
            rotate: [s.rotate, s.rotate + 90, s.rotate],
            opacity: [0.3, 0.6, 0.3],
          }}
          transition={{
            duration: 6 + i,
            delay: s.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}

      <Stagger className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 md:py-24" amount={0.3} stagger={0.12}>
        {eyebrow && (
          <StaggerItem className="mb-5 relative">
            {/* radial glow behind badge */}
            <div className="absolute -top-4 -left-4 h-16 w-40 rounded-full bg-gold/15 blur-2xl pointer-events-none" />
            <Badge tone="gold" className="badge-glow-ring">{eyebrow}</Badge>
          </StaggerItem>
        )}
        <StaggerItem
          as="h1"
          className="hero-hud-frame max-w-3xl font-display text-3xl leading-[1.08] tracking-tight sm:text-4xl md:text-5xl lg:text-6xl text-gradient-animate bg-gradient-to-r from-white via-clinic-200 to-white bg-clip-text text-transparent"
          style={{ backgroundSize: '220% auto' }}
        >
          {title}
        </StaggerItem>
        {description && (
          <StaggerItem as="p" className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:mt-5 sm:text-lg">
            {description}
          </StaggerItem>
        )}
        {/* decorative line under description */}
        <StaggerItem>
          <div className="mt-6 flex items-center gap-2">
            <span className="h-1 w-16 rounded-full bg-gradient-to-r from-clinic to-azure" />
            <span className="h-1 w-4 rounded-full bg-gold/60" />
            <span className="h-1 w-1.5 rounded-full bg-coral/50" />
          </div>
        </StaggerItem>
        {children && <StaggerItem>{children}</StaggerItem>}
      </Stagger>
    </section>
  );
}
