import { MARKET_THOUGHT } from './dialogue';
import './market-thought.css';

function ApprenticePortrait() {
  return <svg className="dc-thought__portrait" viewBox="0 0 84 92" aria-hidden="true" focusable="false">
    <g stroke="#343e37" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d="M5 74C0 58 5 38 17 28C28 17 47 15 62 23C80 32 85 50 78 67Q74 80 65 85Q29 92 5 74Z" fill="#c5d0b3"/>
      <path d="M9 54Q12 34 27 28M71 33L74 37" fill="none" stroke="#f2ebce" strokeWidth="1.5"/>
      {/* The red wrap and gold pin are also worn by the walking character. */}
      <path d="M28 27Q18 22 23 13Q26 8 33 9Q37 4 44 7Q52 10 49 18L45 24Z" fill="#293438"/>
      <path d="M25 22Q36 24 47 16L49 20Q43 27 29 28Z" fill="#ab4939"/>
      <path d="M19 26L52 12L57 12L53 15L20 28Z" fill="#d1a567" strokeWidth="1.1"/>
      <path d="M6 86Q8 70 23 64L38 58L49 57L68 66Q74 71 78 84Q49 91 6 86Z" fill="#277a77"/>
      <path d="M24 66L30 62L46 74L58 64L64 66L44 84Z" fill="#83b8a2"/>
      <path d="M34 55L33 63L46 71L52 65L51 54Z" fill="#d3a17a"/>
      <path d="M33 58L51 56L49 61L40 66L34 63Z" fill="#b78060" stroke="none"/>
      <path d="M27 43C22 39 18 44 22 50Q24 54 29 54Q33 62 43 65Q52 67 60 59Q65 53 67 42Q69 33 59 26Q49 19 37 24Q24 28 27 43Z" fill="#e1af85"/>
      <path d="M24 47Q24 44 27 48M51 43Q50 46 54 47" fill="none" stroke="#af775c" strokeWidth="1.3"/>
      <path d="M25 44Q18 39 21 30Q23 21 36 18Q52 14 63 24Q69 29 69 35Q59 33 51 26Q47 33 39 36L43 29Q38 34 32 36L30 47Z" fill="#2b3335"/>
      <path d="M28 28Q33 21 40 21M42 20Q54 17 63 27" fill="none" stroke="#60706d" strokeWidth="1.2"/>
      <path d="M34 38Q39 33 45 36 M55 34Q61 28 65 31" fill="none" strokeWidth="2.1"/>
      <path d="M34 43Q39 38 45 41Q42 46 37 45Z M55 38Q59 33 64 35Q62 41 57 41Z" fill="#fff3da" strokeWidth="1.35"/>
      <circle cx="42" cy="41" r="1.8" fill="#343e37" stroke="none"/>
      <circle cx="61" cy="36" r="1.7" fill="#343e37" stroke="none"/>
      <path d="M45 54Q50 51 54 53" fill="none" strokeWidth="1.6"/>
      <path d="M10 77L13 70L42 87L33 87Z" fill="#a77d53"/>
      <path d="M52 85L48 78L56 67L65 68L70 74L63 85Z" fill="#397f77"/>
      <path d="M49 77L47 73L55 65L62 67L60 72Z" fill="#83b8a2"/>
      {/* One finger rests on the chin while the eyes turn towards the thought. */}
      <path d="M50 72L47 69Q43 66 43 62Q43 60 46 61L49 64L48 57Q47 54 49 54Q51 54 52 57L54 61L57 58Q60 57 61 60Q65 60 63 64L60 69L55 72Z" fill="#e1af85"/>
      <path d="M53 64L57 61M56 67L60 64" fill="none" stroke="#af775c" strokeWidth="1.1"/>
    </g>
  </svg>;
}

export function MarketThought() {
  return <div className="dc-thought" role="group" aria-label="Pensamiento del aprendiz">
    <ApprenticePortrait/>
    <div className="dc-thought__cloud">
      <svg className="dc-thought__paper" viewBox="0 0 220 74" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path vectorEffect="non-scaling-stroke" d="M23 56C5 58 0 42 10 32C4 16 23 9 37 14C47 1 64 3 75 8C87 1 101 2 109 8C124 0 141 2 150 9C166 4 177 7 185 16C202 12 214 21 211 33C224 44 214 60 199 60C190 72 173 73 163 66C151 75 134 72 126 67C112 75 98 72 88 67C72 75 59 71 51 65C37 70 26 66 23 56Z"/>
      </svg>
      <span className="dc-thought__dots" aria-hidden="true"><i/><i/></span>
      <span className="dc-thought__hanzi" lang="zh-CN">{MARKET_THOUGHT}</span>
    </div>
  </div>;
}
