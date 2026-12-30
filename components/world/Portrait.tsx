// Same silhouettes, clothing and accessory order as the four street avatars.
const shirts = ['#21866f', '#d45848', '#377cc3', '#df9c2e'];

function Outfit({ id }: { id: number }) {
  return (
    <>
      <path fill={shirts[id]} d="M14 84.7 21 75 39 69H61L79 75 86 84.7A50 50 0 0 1 14 84.7Z" />
      <path fill="#fff6cc" opacity=".21" d="M14 84.7 21 75 39 69 30 78 20 84 18 88.4Z" />
      <path fill="#432539" opacity=".21" d="M60 69 79 75 86 84.7 76 92.6 67 81 49 83Z" />
      <path fill="#f1a267" d="M39 61H61V75L56 80H44L39 75Z" />
      <path fill="#b85435" opacity=".5" d="M39 66H61V76L52 78 39 74Z" />
      {id === 3 ? (
        <>
          <path fill="#17485b" d="M36 72 50 79 64 72V80L52 85V100H48V85L36 80Z" />
          <path stroke="#ffe6a0" strokeWidth="2.5" strokeLinecap="round" d="M44 90H56" />
          <circle fill="#fff4c2" cx="53" cy="90" r="2.3" />
        </>
      ) : id === 1 ? (
        <>
          <path fill="#773727" d="M67 71 75 74 54 99.8 44 99.6Z" />
          <path fill="#b05a32" d="M67 71 70 72 49 100 45 99.7Z" />
          <path fill="#ffd374" d="M60 79 67 85 65 88 58 82Z" />
        </>
      ) : (
        <>
          <path fill="#843f28" d="M25 74 33 71 36 98 27 94.3ZM67 71 75 74 73 94.3 64 98Z" />
          <path fill="#ba6239" d="M25 74 30 72 32 96.6 27 94.3ZM67 71 72 73 69 96.2 64 98Z" />
          <path fill="#ffcc70" d="M26 85 34 84 34 88 26 89ZM66 84 74 85 74 89 66 88Z" />
        </>
      )}
    </>
  );
}

function Hair({ id }: { id: number }) {
  if (id === 0) {
    return (
      <>
        <path fill="#352431" d="M15 33 24 20H75L85 32 79 54 75 41 64 34 49 31 29 38 22 46 20 54Z" />
        <path fill="#b5382a" d="M13 34 17 20 29 11 48 7 69 10 82 20 87 34 67 30 35 29Z" />
        <path fill="#ed5840" d="M14 32 18 20 30 11 48 7 63 14 69 29 37 29Z" />
        <path fill="#ff7955" d="M18 20 30 11 48 7 35 14Z" />
        <path fill="#f9ba51" d="M42 19 49 13 56 19 49 25Z" />
        <path fill="#8c2c29" d="M12 34 30 27 64 26 84 32 72 37 47 35 23 38Z" />
        <path fill="#d9472d" d="M10 33 28 26 53 24 75 28 83 32 52 30 25 35Z" />
      </>
    );
  }
  if (id === 1) {
    return (
      <>
        <path fill="#362231" d="M17 50 12 32 21 19 17 13 33 14 47 7 64 9 77 17 86 32 81 50 76 51 75 37 63 28 52 35 56 28 39 35 26 37 22 52Z" />
        <path fill="#503041" d="M12 32 21 19 17 13 33 14 47 7 64 9 49 23 24 35Z" />
        <path fill="#694254" d="M21 19 33 14 47 7 40 16 53 13 33 24Z" />
        <path fill="#432a39" d="M63 27 64 9 77 17 86 32 76 36Z" />
      </>
    );
  }
  if (id === 2) {
    return (
      <>
        <path fill="#382331" d="M39 21 38 12 45 4 59 2 68 7 72 15 67 23Z" />
        <path fill="#5d3946" d="M38 12 45 4 59 2 49 11Z" />
        <path fill="#d63c46" d="M37 16 68 13 69 20 36 23Z" />
        <path stroke="#b67227" strokeWidth="2.5" d="M47 23 74 13" />
        <path fill="#ffcd57" d="M68 12 74 8 79 13 75 19 69 17Z" />
        <path fill="#fff2aa" d="M68 12 74 8 73 14 69 17Z" />
        <path fill="#392331" d="M16 53 13 37 22 25 37 17 55 15 72 21 84 34 85 47 80 56 75 42 63 32 50 33 34 38 24 43 21 54Z" />
        <path fill="#512f42" d="M13 37 22 25 37 17 55 15 44 29 25 39Z" />
        <path fill="#704352" d="M22 25 37 17 55 15 39 21 29 31Z" />
      </>
    );
  }
  return (
    <>
      <path fill="#4b3b50" d="M17 52 12 36 18 20 32 12 50 8 70 10 83 21 87 35 82 52 77 55 74 37 63 29 52 31 40 29 26 35 22 53Z" />
      <path fill="#756477" d="M12 36 18 20 32 12 50 8 70 10 49 23 24 33 22 52 17 48Z" />
      <path fill="#a28a96" d="M18 20 32 12 50 8 36 16 47 15 28 24Z" />
      <path fill="#68576b" d="M63 29 70 10 83 21 87 35 80 51 74 37Z" />
    </>
  );
}

export function Portrait({ avatar }: { avatar: number }) {
  const id = Number.isInteger(avatar) && shirts[avatar] ? avatar : 0;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <Outfit id={id} />
      <g transform={`rotate(${[-3, 3, -4, 1][id]} 50 50)`}>
        <path fill="#ed9c68" d="M22 48 15 47 11 52 13 59 22 62ZM78 48 85 47 89 52 87 59 78 62Z" />
        <path fill="#ffbf88" d="M18 35 36 19 62 18 82 34 81 55 74 65 62 72 50 74 37 72 25 65 19 56Z" />
        <path fill="#ffd29b" d="M18 35 36 19 62 18 53 35 32 47 20 54Z" />
        <path fill="#ed9f66" d="M65 26 82 34 81 55 74 65 62 72 50 74 37 72 25 65 36 68 58 68 70 60 73 41Z" />
        <path fill="#c76d47" opacity=".35" d="M70 60 81 55 74 65 62 72Z" />
        <Hair id={id} />
        {[34, 66].map((x) => (
          <g key={x} transform={`translate(${x} 48)`}>
            <path d="M-5-9Q0-12 5-9" fill="none" stroke="#643636" strokeWidth="2.3" strokeLinecap="round" />
            <ellipse fill="#351e26" rx="3.9" ry="6.2" />
            <circle fill="#ffefcb" cx="-1.2" cy="-2.3" r="1.3" />
            <ellipse fill="#f27e64" cx={x < 50 ? -5 : 5} cy="9" rx="5.7" ry="3.5" />
          </g>
        ))}
        {id === 3 && (
          <g fill="none" stroke="#302837" strokeWidth="2.8">
            <circle cx="34" cy="48" r="11" />
            <circle cx="66" cy="48" r="11" />
            <path d="M45 48Q50 45 55 48M23 44 19 43M77 44 81 43" />
          </g>
        )}
        <path fill="#e58b58" d="M50 50 54 55 50 57 47 55Z" />
        <path fill="#bd5f47" d="M50 57 54 55 51 53Z" />
        <path fill="#792e30" d="M41 59Q50 62 59 59Q57 67 50 67T41 59Z" />
        <path fill="#ff866c" d="M44 65Q50 61 56 65Q50 69 44 65Z" />
      </g>
    </svg>
  );
}
