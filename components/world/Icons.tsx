const paths = {
  trophy: 'M6 3h12v5c0 4-2.4 7-6 7S6 12 6 8ZM6 5H2c0 5 2 7 5 7m11-7h4c0 5-2 7-5 7m-5 3v5m-5 1h10M12 6v5m-2-3 2-2 2 2',
  duel: 'm3 3 4 1 12 13-2 2L4 7Zm11 16 5-5m-1 4 3 3m0-18-4 1-3 4 2 2 4-3Zm-11 11-5 5m0-5 5 5m-4-1-3 3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.5 3.5 0 1 0 .001 0',
  star: 'm12 2 3.1 6.3 7 .95-5.05 4.95L18.2 21 12 17.8 5.8 21l1.15-6.8L1.9 9.25l7-.95z',
  shirt: 'm8 3-6 4 3 5 2-1v10h10V11l2 1 3-5-6-4c-2 3.5-6 3.5-8 0Z',
  arcade: 'M7 6h10c3 0 4 3 5 10 0 4-3 4-6 0H8c-3 4-6 4-6 0 1-7 2-10 5-10Zm0 3v5m-2-2.5h4m6 .5h.1m2-2h.1',
  profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2z',
  pencil: 'm14 5 5 5M3 21l5-1L21 7l-5-5L3 15Z',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  photo: 'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  movie: 'M3 10h18v11H3zM3 10 2 6l18-4 1 4zM7 5l3 3M14 4l3 3',
  compass: 'M12 2a10 10 0 1 0 .01 0M17 7l-3 7-7 3 3-7Z',

  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2',
  wallet: 'M20 8V6a2 2 0 0 0-2-2L5 5a3 3 0 0 0-3 3v10a2 2 0 0 0 2 2h16V8H4m17 4h-5a2 2 0 0 0 0 4h5z',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 5h4M11 19h2',
  call: 'M4 3q-2 1-1 6 3 9 12 12 4 1 6-1l1-3-6-3-2 2q-4-2-6-6l2-2-3-6z',
  bag: 'M9 5V4a3 3 0 0 1 6 0v1M5 10q0-5 5-5h4q5 0 5 5v10q0 2-2 2H7q-2 0-2-2zM5 11H4q-2 0-2 2v6h3m14 0h3v-6q0-2-3-2M8 19v-5h8v5M9 9h6m-1 0v2',
  clue: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 20h4m-3 2h2',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6',
  replay: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  pageMenu: 'M3 4h18v7H3zM3 15h18M3 19h12',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'M4 12l5 5L20 6',
  hint: 'M12 2a10 10 0 1 0 .01 0M9 9c0-4 6-4 6 0 0 2-3 2-3 5m0 3v.35',
  chat: 'M21 11c0 5-4 8-9 8l-3-.4-5 2.5 1-5A7.3 7.3 0 0 1 3 11c0-5 4-8 9-8s9 3 9 8ZM8 11h.1m3.9 0h.1m3.9 0h.1',
  lane: 'M20 19v-6q0-6-6-6H4m5-5L4 7l5 5',
  door: 'M3 20V9l9-7 9 7v11H3Zm6 0v-8h6v8',
  reset: 'M3 4v6h6M4 9a9 9 0 1 1 .5 8',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  gift: 'M2 8h20v4H2zM4 12v9h16v-9m-8 9V8M12 8c-9 0-8-7-4-6 2 0 4 4 4 6 0-2 2-6 4-6 4-1 5 6-4 6Z',
  map: 'M2.5 5 9 2l6 3 6.5-3v17L15 22l-6-3-6.5 3zM9 2v17m6-14v17',
  wave: 'M3 11v2m4-6v10m5-14v18m5-14v10m4-6v2',
};
export type IconName = keyof typeof paths;
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Strawberry() {
  return (
    <svg className="mw-berry" viewBox="0 0 60 62" aria-hidden="true">
      <path fill="#aa3125" d="M7 19 25 12 44 13 55 23 52 39 38 55 28 59 12 47 4 32Z" />
      <path fill="#ee5239" d="M7 19 25 12 43 14 47 28 39 43 26 53 12 47 4 32Z" />
      <path fill="#ff7750" d="M7 19 21 18 26 33 12 47 4 32Z" />
      <path fill="#548339" d="M26 11 27 3 32 1 34 12 52 8 41 18 48 23 33 21 24 30 21 21 7 21 17 13 11 5Z" />
      <path fill="#9cc957" d="M9 20 19 14 12 6 27 12 30 16 24 29 21 20Z" />
      <path
        stroke="#ffe29a"
        strokeWidth="3"
        strokeLinecap="round"
        d="m13 29 1 2m18-5v2m10 5-1 2m-11 8-1 2m-8-9v2"
      />
    </svg>
  );
}
export function Letter() {
  return (
    <svg className="mw-letter" viewBox="0 0 110 84" aria-hidden="true">
      <path fill="#cc983f" d="M4 9H106V77H4Z" />
      <path fill="#ffe5a8" d="M4 9H106L55 54Z" />
      <path fill="#efd398" d="M4 12 55 54 106 12V75H4Z" />
      <path fill="#ffe5a8" d="M4 76 48 40H62L106 76Z" />
      <circle cx="55" cy="44" r="15" fill="#cb4939" />
      <path d="M46 40H64M48 48V40M62 48V40M46 48H64M51 40V36M59 40V36" stroke="#ffe09c" strokeWidth="2" />
    </svg>
  );
}
