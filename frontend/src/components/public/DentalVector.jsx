const scenes = {
  dentist: (
    <>
      <circle cx="31" cy="20" r="7" fill="#F2C7A5" />
      <path d="M23 20c1-10 15-10 16 0-4-2-12-2-16 0Z" fill="#163B57" />
      <path d="M18 49c1-13 7-20 13-20s13 7 14 20" fill="#fff" />
      <path d="M27 30l4 7 4-7 3 19H24l3-19Z" fill="#DDF7F3" />
      <path d="M16 50h31" stroke="#3730A3" strokeWidth="2" strokeLinecap="round" />
      <circle cx="44" cy="35" r="4" fill="#fff" stroke="#3B82F6" strokeWidth="2" />
      <path d="M40 35h-5" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  hospital: (
    <>
      <path d="M10 48V22l22-10 22 10v26H10Z" fill="#E7F7FA" stroke="#3B82F6" strokeWidth="2" />
      <path d="M23 48V31h18v17" fill="#fff" stroke="#3B82F6" strokeWidth="2" />
      <path d="M29 16h6v10h-6zM27 18h10v6H27z" fill="#FB7185" />
      <path d="M15 28h6v6h-6zM43 28h6v6h-6zM15 38h6v6h-6zM43 38h6v6h-6z" fill="#fff" stroke="#4F46E5" />
      <path d="M7 50h50" stroke="#3730A3" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  inspection: (
    <>
      <path d="M10 44h27l5 6H15l-5-6Z" fill="#DDF7F3" stroke="#3730A3" strokeWidth="2" />
      <path d="M14 18h25v26H14z" fill="#fff" stroke="#3B82F6" strokeWidth="2" />
      <path d="m20 25 3 3 6-7M20 34l3 3 6-7" fill="none" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M34 25h10M34 34h7" stroke="#9ACBD3" strokeWidth="2" strokeLinecap="round" />
      <circle cx="46" cy="43" r="9" fill="#FB7185" />
      <path d="m42 43 3 3 5-7" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  education: (
    <>
      <path d="m7 22 25-11 25 11-25 11L7 22Z" fill="#3B82F6" />
      <path d="M17 27v12c9 7 21 7 30 0V27" fill="#DDF7F3" stroke="#4F46E5" strokeWidth="2" />
      <path d="M54 24v17" stroke="#FB7185" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="54" cy="44" r="3" fill="#FB7185" />
      <path d="M25 35c3 2 11 2 14 0" stroke="#3730A3" strokeWidth="2" strokeLinecap="round" />
      <path d="M21 49h22" stroke="#3730A3" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  documents: (
    <>
      <path d="M15 15h25l9 9v27H15V15Z" fill="#fff" stroke="#3B82F6" strokeWidth="2" />
      <path d="M40 15v10h9" fill="#DDF7F3" stroke="#3B82F6" strokeWidth="2" />
      <path d="M22 31h20M22 37h20M22 43h12" stroke="#9ACBD3" strokeWidth="2" strokeLinecap="round" />
      <circle cx="45" cy="46" r="9" fill="#4F46E5" />
      <path d="m41 46 3 3 5-7" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  ai: (
    <>
      <rect x="14" y="15" width="36" height="34" rx="8" fill="#E7F7FA" stroke="#3B82F6" strokeWidth="2" />
      <circle cx="25" cy="31" r="3" fill="#3730A3" />
      <circle cx="39" cy="31" r="3" fill="#3730A3" />
      <path d="M25 40c4 3 10 3 14 0" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M32 15V9M9 27H5M59 27h-4M20 53v5M44 53v5" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="8" r="3" fill="#FB7185" />
    </>
  ),
  chair: (
    <>
      <path d="M15 39h33c5 0 7 8 2 11H20c-7 0-9-11-5-11Z" fill="#DDF7F3" stroke="#3B82F6" strokeWidth="2" />
      <path d="M20 39 16 21c-1-5 8-7 10-2l7 20M43 39l5-18" stroke="#3730A3" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 50v7M23 57h18" stroke="#3730A3" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M49 20h7v15" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
      <circle cx="56" cy="37" r="3" fill="#FB7185" />
    </>
  ),
  regulation: (
    <>
      <path d="M13 18h38v32H13z" fill="#fff" stroke="#3B82F6" strokeWidth="2" />
      <path d="M20 26h24M20 33h24M20 40h16" stroke="#9ACBD3" strokeWidth="2" strokeLinecap="round" />
      <path d="M32 13v37" stroke="#4F46E5" strokeWidth="2" />
      <path d="M19 12h26M19 54h26" stroke="#3730A3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="46" cy="45" r="8" fill="#FB7185" />
      <path d="m42 45 3 3 5-7" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

export function DentalVector({ variant = 'dentist', className = '', accent = '#4F46E5' }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <circle cx="32" cy="32" r="30" fill={accent} opacity="0.1" />
      <circle cx="50" cy="12" r="5" fill="#FCD34D" opacity="0.75" />
      <circle cx="11" cy="49" r="4" fill="#FB7185" opacity="0.55" />
      {scenes[variant] || scenes.dentist}
    </svg>
  );
}
