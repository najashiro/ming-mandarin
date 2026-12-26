import './family-photo.css';

function Face({ x, y, glasses = false }: { x: number; y: number; glasses?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#ea9468" d="M-10 20H10V40H-10Z" />
      <circle cx="-27" cy="5" r="6" fill="#ef9e6e" />
      <circle cx="27" cy="5" r="6" fill="#ef9e6e" />
      <path fill="#ffc68e" d="M-28-7Q-28-29 0-29T28-7V7Q26 26 0 27T-28 7Z" />
      <path fill="#ea935f" opacity=".4" d="M-28-9V7Q-26 26 0 27Q22 26 26 12Q5 25-15 14L-18-13Z" />
      <path d="M-17-7Q-12-10-8-7M8-7Q13-10 17-7" stroke="#4c3031" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M-12 1V5M12 1V5" stroke="#342021" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M0 5-2 10H3" fill="#d77c50" />
      <path d="M-7 14Q0 16 7 14Q1 24-7 14Z" fill="#9c4736" />
      <path d="M-21 10H-16M16 10H21" stroke="#f08868" strokeWidth="5" strokeLinecap="round" />
      {glasses && (
        <g stroke="#473331" strokeWidth="2.6" fill="none">
          <rect x="-23" y="-4" width="19" height="15" rx="5" />
          <rect x="4" y="-4" width="19" height="15" rx="5" />
          <path d="M-4 1Q0-1 4 1" />
        </g>
      )}
    </g>
  );
}

export function FamilyPhoto() {
  return (
    <div className="mw-family-photo" role="img" aria-label="Xiaoyun con su hermano y sus padres">
      <svg viewBox="0 0 244 148" aria-hidden="true">
        <path fill="#9bdded" d="M0 0H244V148H0Z" />
        <path fill="#fff2ce" d="M0 43Q8 25 20 34Q35 2 61 33L115 42Q126 18 145 36L170 23Q202-1 227 21L244 17V96H0Z" />
        <path fill="#8aa85b" d="M0 4 38 13 44 45 88 54 129 75 209 50 227 16 244 8V148H0Z" />
        <path fill="#c7d867" d="M0 0H28L42 14 26 30 0 24ZM244 0H222L205 24 217 40 244 32Z" />
        <path fill="#557949" d="M0 65 49 42 107 86 161 55 244 68V148H0Z" />
        {/* Father, with his stethoscope. */}
        <path fill="#fffaf1" d="M31 148 39 88 70 70H97L125 88 133 148Z" />
        <path fill="#5ca2ae" d="M65 80 84 123 103 80Z" />
        <path fill="#373341" d="M50 49 53 27 48 18 64 19 72 8 100 10 115 24 114 53Z" />
        <Face x={83} y={47} glasses />
        <path fill="#373341" d="M54 45 50 31 70 15 105 17 115 29 112 44 103 29 91 32 70 29 61 33Z" />
        <path d="M69 76Q56 78 62 104T81 115M97 76Q108 79 106 96" fill="none" stroke="#285068" strokeWidth="4" />
        <circle cx="106" cy="100" r="7" fill="#4a6a7c" />
        <circle cx="106" cy="100" r="3.5" fill="#d8f5ed" />
        {/* Mother, holding a schoolbook. */}
        <path fill="#493332" d="M126 87 130 34Q132 11 158 13Q191 12 194 46L199 86Z" />
        <path fill="#267f7d" d="M111 148 120 91 148 75H176L206 93 214 148Z" />
        <Face x={160} y={51} />
        <path fill="#493332" d="M130 53 130 35 149 17 178 23 194 37 190 49Q171 44 158 30Q148 44 130 45Z" />
        <circle cx="132" cy="63" r="3.5" fill="#ffde78" />
        <circle cx="189" cy="63" r="3.5" fill="#ffde78" />
        <path fill="#ffe2aa" d="M146 79 160 85 174 79 167 95 160 89 151 95Z" />
        <path fill="#efae48" d="M128 100 163 103 157 148H121Z" />
        <path stroke="#fff4ce" strokeWidth="4" d="M134 109 155 111" />
        <path fill="#ffc489" d="M122 148 116 127Q115 121 121 120L134 122Q141 124 138 131L134 148Z" />
        {/* Older brother and Xiaoyun. */}
        <path fill="#344e85" d="M-3 153 1 120 27 106H52L80 120 85 153Z" />
        <path fill="#ffe097" d="M24 111 39 139 57 111Z" />
        <Face x={40} y={83} />
        <path fill="#302637" d="M9 88 5 66 12 49 21 52 37 42 47 49 63 48 74 65 69 87 62 69 44 71 50 63 29 72 32 65 17 71Z" />
        <path fill="#574056" d="M12 59 33 48 29 54 52 52 29 61Z" />
        <path fill="#e96179" d="M151 149 158 127 190 113H213L242 124 250 149Z" />
        <path fill="#a33f42" d="M174 121 182 118 185 149H177ZM222 120 231 122 228 149H220Z" />
        <path fill="#412733" d="M169 99 169 75 186 56 182 46 194 34 213 36 222 50 216 59 233 74 231 100Z" />
        <path d="M212 56 232 42" stroke="#ce7b28" strokeWidth="4" />
        <path fill="#ffcb43" d="M224 42 231 34 239 41 233 50Z" />
        <Face x={201} y={90} />
        <path fill="#412733" d="M170 96 165 77 180 58 207 53 232 67 233 91 221 75 209 72 190 76 177 83Z" />
        <path fill="#613b47" d="M174 72 184 60 202 57 193 66Z" />
      </svg>
    </div>
  );
}
