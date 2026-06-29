/**
 * Dental tooth glyphs — lucide-react has no tooth icon, so these match its
 * API (24×24 viewBox, currentColor stroke, round caps) and accept className.
 */

export function ToothIcon({ className = 'w-5 h-5', strokeWidth = 2, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 5.5C10.5 3.8 8.7 3 7 3 4 3 2.5 5.2 2.5 8.2c0 1.9.5 3.2 1.1 5.1.4 1.3.7 3.1.9 4.7.2 1.4.5 2.5 1.5 2.5s1.3-1.1 1.6-2.7c.3-1.7.5-3.1 1.4-3.1h2c.9 0 1.1 1.4 1.4 3.1.3 1.6.6 2.7 1.6 2.7s1.3-1.1 1.5-2.5c.2-1.6.5-3.4.9-4.7.6-1.9 1.1-3.2 1.1-5.1 0-3-1.5-5.2-4.5-5.2-1.7 0-3.5.8-5 2.5Z" />
    </svg>
  );
}

export function ToothCheckIcon({ className = 'w-5 h-5', strokeWidth = 2, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 5.5C10.5 3.8 8.7 3 7 3 4 3 2.5 5.2 2.5 8.2c0 1.9.5 3.2 1.1 5.1.4 1.3.7 3.1.9 4.7.2 1.4.5 2.5 1.5 2.5s1.3-1.1 1.6-2.7c.3-1.7.5-3.1 1.4-3.1h2c.9 0 1.1 1.4 1.4 3.1.3 1.6.6 2.7 1.6 2.7s1.3-1.1 1.5-2.5c.2-1.6.5-3.4.9-4.7.6-1.9 1.1-3.2 1.1-5.1 0-3-1.5-5.2-4.5-5.2-1.7 0-3.5.8-5 2.5Z" />
      <path d="M9.2 9.6l1.8 1.8 3.6-3.6" />
    </svg>
  );
}
