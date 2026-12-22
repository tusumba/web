const paths = {
  calendar: 'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM8 3v4m8-4v4M3 10h18M8 15h.1m3.9 0h.1m3.9 0h.1',
  grid: 'M5 3h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM16 3h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2V5q0-2 2-2ZM5 14h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2v-3q0-2 2-2ZM16 14h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2v-3q0-2 2-2Z',
  bookmark: 'M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21Z',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  sliders: 'M3 8h4m5 0h9M3 16h9m5 0h4M7 8a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Zm5 8a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Z',
  forward: 'M4 12h16m-6-6 6 6-6 6',
  pin: 'M12 22S4.5 15 4.5 9.5a7.5 7.5 0 1 1 15 0C19.5 15 12 22 12 22Zm0-9.5a3 3 0 1 0 0-6 3 3 0 1 0 0 6Z',
  check: 'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM8 12l3 3 5-6',
  ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2',
  close: 'M6 6l12 12M6 18 18 6',
  friends: 'M15.5 20.5V19c0-3.1-2.7-5-6.5-5s-6.5 1.9-6.5 5v1.5 M9 10.5a3.75 3.75 0 1 1 0-7.5a3.75 3.75 0 1 1 0 7.5Z M15.5 3.5a3.6 3.6 0 0 1 0 7 M17.5 14.5q4 1 4 5V20',
  applications: 'M15 5h2.5Q20 5 20 7.5v11Q20 21 17.5 21h-11Q4 21 4 18.5V7.5Q4 5 6.5 5H9 M10.5 3h3Q15 3 15 4.5v1Q15 7 13.5 7h-3Q9 7 9 5.5v-1Q9 3 10.5 3Z M8.5 12h7M8.5 16h4',
  moderation: 'M12 2L20 5V11Q20 18 12 22Q4 18 4 11V5Z M8.5 11.5L11 14L15.5 9.5',
  exit: 'M10 3H6Q3 3 3 6V18Q3 21 6 21H10 M9 12H21M16 7L21 12L16 17',
  user: 'M5 20Q5 14 12 14T19 20 M12 11a4 4 0 1 1 0-8a4 4 0 1 1 0 8Z',
  new: 'M12 4v16M4 12h16',
  arrow: 'M9 6l6 6-6 6',
  diagonal: 'M6 18L18 6H7M18 6V17',
};

export function Glyph({ name }: { name: keyof typeof paths }) {
  return <svg className="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85"
    strokeLinecap="round" strokeLinejoin="round" width="22" height="22" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
