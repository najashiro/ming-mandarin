import type { Match } from './duel-types';

// Draw both teams from the same sinuous profile. A mirrored head always
// faces its rival, while the strike and flame move on separate layers.
function Dragon({ blue }: { blue: boolean }) {
  const scale = blue ? '#3997dc' : '#ee543c';
  const high = blue ? '#83e3f6' : '#ff9c58';
  const low = blue ? '#2659a2' : '#b72d32';
  const dark = blue ? '#183660' : '#761f28';
  return (
    <svg className="da-beast" viewBox="0 0 234 174" aria-hidden="true">
      <g strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M75 92Q13 112 59 131C75 138 105 111 128 116C173 123 145 167 116 151Q95 139 87 162Q90 140 112 143"
          stroke={dark}
          strokeWidth="29"
          fill="none"
        />
        <path
          d="M75 92Q13 112 59 131C75 138 105 111 128 116C173 123 145 167 116 151Q95 139 87 162"
          stroke={scale}
          strokeWidth="22"
          fill="none"
        />
        <path d="M65 109Q37 115 53 129Q68 141 101 124T149 128" stroke={high} strokeWidth="5" fill="none" />
        <path
          d="M37 116L24 97 41 103 29 80 53 88 48 61 65 75 77 53 82 91Z"
          fill={low}
          stroke={dark}
          strokeWidth="3"
        />
        <path
          d="M158 69Q191 67 195 35L187 57Q212 38 217 16Q216 47 181 63"
          stroke="#ffd16a"
          strokeWidth="3"
          fill="none"
        />
        <path
          d="M124 80Q92 77 94 108T131 132Q124 104 172 111Z"
          fill="#ffce68"
          stroke={dark}
          strokeWidth="4"
        />
        <path
          d="M131 129Q103 125 103 115M131 118Q105 112 105 103"
          stroke="#de8534"
          strokeWidth="3"
          fill="none"
        />
        <path
          d="M143 83Q173 99 191 93Q203 101 191 108L161 111 145 105 128 94Z"
          fill={scale}
          stroke={dark}
          strokeWidth="4"
        />
        <path d="M130 91L184 83 192 99 161 105 149 101Z" fill="#612139" />
        <path d="M150 102Q169 96 181 102L165 105Z" fill="#f37379" />
        <path
          d="M138 45Q120 22 120 6L111 19 113 34 82 14 76 6 73 19 82 34 110 58"
          fill="#ffd472"
          stroke="#914630"
          strokeWidth="3"
        />
        <path
          d="M137 50L109 25 101 35 78 27 83 44 51 39 68 56 37 59 58 74 31 83 67 89 57 106 88 95 83 117 113 96Z"
          fill={high}
          stroke={dark}
          strokeWidth="4"
        />
        <path d="M129 56L108 40 97 49 70 45 84 63 59 68 86 79 71 93 109 86Z" fill={low} />
        <path d="M102 66L74 58Q69 71 102 79" fill={scale} stroke={dark} strokeWidth="4" />
        <path
          d="M92 74Q91 51 119 45L153 55 162 71 189 68Q204 68 202 80L198 91 166 94 148 88 135 98 112 104 119 95 95 104 104 88 86 91Z"
          fill={scale}
          stroke={dark}
          strokeWidth="4"
        />
        <path
          d="M110 53Q89 23 63 25L48 13 51 28 30 24Q38 44 66 41L92 63Z"
          fill="#ffd46c"
          stroke="#90472b"
          strokeWidth="3"
        />
        <path d="M99 63Q105 41 135 46L158 57 166 69 192 70 178 79 159 77 147 67Z" fill={high} />
        <path d="M127 57Q116 57 118 71Q123 86 148 74L143 62Z" fill="#fff4d1" stroke={dark} strokeWidth="3" />
        <ellipse cx="138" cy="69" rx="7" ry="9" fill="#261e32" />
        <circle cx="140" cy="65" r="2.8" fill="white" />
        <path
          d="M114 55Q109 50 104 41Q113 46 128 45L150 58 155 69Q145 59 132 58Z"
          fill="#ffe49c"
          stroke={dark}
          strokeWidth="3"
        />
        <path d="M151 86L156 98 161 89M182 91L186 100 190 90" fill="#fff4d6" />
        <path d="M179 80Q183 73 188 80L184 83Z" fill={dark} />
        <path d="M108 73L103 80 116 78M123 83L114 90 129 87" fill={high} />
        <path
          d="M174 84Q164 78 151 89T127 113Q113 119 108 105Q110 139 148 113T172 90Z"
          fill="#ffcf59"
          stroke="#874125"
          strokeWidth="2"
        />
        <path d="M190 80Q217 77 209 55T221 27" fill="none" stroke="#ffd671" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function DragonDuel({ match }: { match: Match }) {
  return (
    <div className="da-dragon" aria-hidden="true">
      <div className="da-aura" />
      {[0, 1].map((side) => {
        const hit = match.phase === 'reveal' && match.picks[side] === match.question.correct;
        return (
          <div key={side} className="da-team">
            <div className="da-flight" data-hit={hit}>
              <Dragon blue={side === 1} />
              {hit && <i className="da-flare" />}
            </div>
            <div className="da-power">
              {[1, 2, 3, 4, 5].map((level) => (
                <i key={level} data-lit={match.scores[side] >= level} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function HanziBoard({ word }: { word: string }) {
  const size = Array.from(word).length;
  return (
    <div className="da-hanzi">
      {[0, 1].map((index) => (
        <svg key={index} viewBox="0 0 170 125" aria-hidden="true" className="da-mountain">
          <path d="M0 124V4L25 24 38 16 80 74 130 114 147 102 166 125" fill="#7eac8c" />
          <path d="M0 115V39L22 32 48 92 64 82 113 125Z" fill="#418e78" />
          <path d="M0 125V73L23 60 55 100 78 97 106 125Z" fill="#23665b" />
          <path
            d="M8 44H50Q55 30 67 38Q79 23 92 39H120M81 48H140M31 76H68Q77 61 88 76H115"
            stroke="#fff5ca"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      ))}
      <div className="da-paper">
        <strong lang="zh-Hans" data-length={size <= 1 ? 'short' : size <= 3 ? 'medium' : 'long'}>
          {word}
        </strong>
      </div>
    </div>
  );
}
