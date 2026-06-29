import { motion, useReducedMotion } from 'framer-motion';

/**
 * Scroll-reveal helpers (framer-motion). Everything degrades gracefully when
 * the user prefers reduced motion — elements simply appear in place.
 */

const EASE = [0.22, 0.61, 0.36, 1];

/** Single element that fades + slides in once it scrolls into view. */
export function Reveal({
  children,
  as = 'div',
  y = 24,
  x = 0,
  delay = 0,
  duration = 0.6,
  once = true,
  amount = 0.2,
  className,
  ...props
}) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as] || motion.div;
  return (
    <MotionTag
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y, x }}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once, amount }}
      transition={{ duration, delay, ease: EASE }}
      {...props}
    >
      {children}
    </MotionTag>
  );
}

/** Container that staggers the entrance of its <StaggerItem> children. */
export function Stagger({
  children,
  as = 'div',
  stagger = 0.08,
  delayChildren = 0.05,
  once = true,
  amount = 0.15,
  className,
  ...props
}) {
  const MotionTag = motion[as] || motion.div;
  return (
    <MotionTag
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once, amount }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: stagger, delayChildren } },
      }}
      {...props}
    >
      {children}
    </MotionTag>
  );
}

/** Child of <Stagger>; rises + fades in as part of the sequence. */
export function StaggerItem({ children, as = 'div', y = 22, className, ...props }) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as] || motion.div;
  return (
    <MotionTag
      className={className}
      variants={{
        hidden: reduce ? { opacity: 0 } : { opacity: 0, y },
        show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
      }}
      {...props}
    >
      {children}
    </MotionTag>
  );
}
