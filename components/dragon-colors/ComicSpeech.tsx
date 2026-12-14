'use client';

import './comic-speech.css';

export type SpeechMood = 'stern' | 'annoyed' | 'pleased' | 'welcoming';
export type ComicSpeechProps = {
  speaker: 'master' | 'vendor';
  mood: SpeechMood;
  hanzi: string;
  onReplay: () => void;
  sequence: number;
  compact?: boolean;
  feedback?: boolean;
};

const outline = '#40352d';
const skin = '#ebba8f';
const skinShade = '#cd8c69';
const silver = '#ded8bf';
const hair = '#343c38';

function MasterFace({ mood }: { mood: SpeechMood }) {
  const happy = mood === 'pleased' || mood === 'welcoming';
  const cross = mood === 'annoyed';
  return <g className="dc-comic__head">
    {/* The scholar's cap and bronze pin also identify him on the street. */}
    <path d="M36 34L38 15Q49 6 69 10L76 28L71 35Z" fill="#354448"/>
    <path d="M41 15Q50 11 61 12M42 18L40 28" fill="none" stroke="#64716d" strokeWidth="1.5"/>
    <path d="M30 32L76 22L80 24L77 26L32 35Z" fill="#b99156"/>
    <path d="M35 31Q55 25 77 26L80 34Q59 31 39 40Z" fill="#293537"/>
    <path d="M37 37C43 25 62 25 77 32C88 37 91 52 87 66L80 79L47 79L35 57Z" fill="#81867a"/>
    <path d="M42 51C38 44 31 47 33 56C35 64 41 67 46 62L50 73Q59 84 72 82Q83 77 86 63Q90 49 84 39Q80 32 71 31Q59 31 52 35Q51 43 44 48Z" fill={skin}/>
    <path d="M37 54Q37 50 40 54L42 59M71 54Q70 58 73 60Q75 62 78 59" fill="none" stroke="#a76e52" strokeWidth="1.7"/>
    <path d="M43 49C36 42 45 32 56 31Q61 27 74 31C61 33 59 38 54 39L56 36L48 47L45 54Z" fill={silver} strokeWidth="1.5"/>
    <path d="M47 40Q53 34 61 33M48 43Q51 39 54 38" stroke="#8b9082" fill="none" strokeWidth="1.05"/>
    <path d="M61 38Q66 36 72 38M62 40Q67 39 71 40" stroke="#bd8865" fill="none" strokeWidth="1.25"/>

    {happy ? <>
      <path d="M48 49Q54 40 64 46Q59 42 51 51Z M72 45Q79 38 85 46Q79 41 74 48Z" fill={silver} strokeWidth="1.5"/>
      <path d="M48 58Q55 46 64 54M73 53Q79 43 85 50" fill="none" strokeWidth="2.8"/>
      <path d="M49 60Q53 57 56 59M80 54Q84 51 86 54" stroke="#bd7d5f" fill="none" strokeWidth="1.4"/>
      <ellipse cx="52" cy="61" rx="5" ry="2.1" fill="#d58c72" opacity=".63" stroke="none"/>
    </> : cross ? <>
      <path d="M46 41Q50 39 55 43L67 51L66 54Q57 52 48 45Z M72 50L84 38L87 39Q86 45 75 54Z" fill={silver} strokeWidth="2.15"/>
      <path d="M50 53Q57 53 64 56Q59 60 54 57Z M74 55Q78 51 84 49Q84 55 79 57Z" fill="#fff5de" strokeWidth="1.65"/>
      <ellipse cx="60" cy="55.5" rx="2" ry="2.4" fill={outline} stroke="none"/><ellipse cx="80" cy="53" rx="1.9" ry="2.5" fill={outline} stroke="none"/>
      <path d="M64 40Q66 43 68 48M73 40Q72 43 70 47M50 60L55 61" fill="none" stroke="#985d44" strokeWidth="1.65"/>
    </> : <>
      <path d="M47 47Q54 40 65 46L65 49Q56 45 49 50Z M73 46Q80 40 86 43L85 46Q79 44 73 49Z" fill={silver} strokeWidth="1.65"/>
      <path d="M50 54Q57 49 64 53Q58 59 50 54Z M74 52Q80 47 85 50Q81 56 74 52Z" fill="#fff5de" strokeWidth="1.45"/>
      <ellipse cx="59" cy="53.7" rx="1.95" ry="2.5" fill={outline} stroke="none"/><ellipse cx="81" cy="50.8" rx="1.8" ry="2.3" fill={outline} stroke="none"/>
    </>}

    {/* A split beard leaves the mouth visible when the expression changes. */}
    <path d="M42 59Q44 66 50 67L49 61Q56 65 58 66Q65 69 69 66Q77 64 81 60L84 58Q86 68 81 77Q75 86 64 92L65 86L54 87L56 82Q47 80 44 70L42 72Z" fill={silver}/>
    {happy ? <g>
      <path d="M54 66Q66 73 81 62Q79 76 69 78Q60 80 54 66Z" fill="#673b33" strokeWidth="1.65"/>
      <path d="M58 68Q69 72 78 65Q74 71 67 72Q61 72 58 68Z" fill="#fff0d3" stroke="none"/>
      <path d="M64 75Q70 71 74 74Q70 78 65 76Z" fill="#c58069" stroke="none"/>
    </g> :
      cross ? <path d="M55 73Q65 59 80 67L78 70Q68 66 61 71L56 75Z" fill="#633c35" strokeWidth="1.75"/> :
      <path d="M59 69Q66 66 74 66" fill="none" strokeWidth="2.15"/>}
    <path d="M64 62Q59 58 55 63Q52 67 48 65Q53 73 60 67L66 64Q73 67 79 60Q74 61 71 59Q68 58 66 61Z" fill="#e3ddc6" strokeWidth="1.6"/>
    <path d="M52 72Q54 77 57 78M58 75L62 82M71 74Q73 77 71 80M78 68L76 75" fill="none" stroke="#a6a695" strokeWidth="1.4"/>
  </g>;
}

function Master({ mood }: { mood: SpeechMood }) {
  const cross = mood === 'annoyed';
  return <>
    <path d="M7 110Q10 90 28 85L48 76L64 75L78 80Q94 85 101 106L99 119L8 119Z" fill="#426359"/>
    <path d="M22 91Q30 87 43 84L34 112L16 116Z" fill="#53766a" stroke="none"/>
    <path d="M44 79L53 75L65 84L78 78L82 82L55 111L44 103L53 90Z" fill="#e0cfa9"/>
    <path d="M53 91L63 98M77 84L50 114" fill="none" stroke="#9b8c70" strokeWidth="1.4"/>
    <path d="M77 93L79 109M35 97L28 108" fill="none" stroke="#2e493e" strokeWidth="1.6"/>
    <MasterFace mood={mood}/>
    {cross ? <g className="dc-comic__correction-hand">
      <path d="M11 110Q11 104 14 93L15 83L26 81L31 89L32 107L24 115Z" fill="#577a69"/>
      <path d="M14 88L14 81L26 79L29 86Z" fill="#e3d0a7"/>
      <path d="M17 81L16 74Q13 70 12 66L13 61Q15 59 17 62L21 69L17 53Q16 49 19 48Q22 47 23 51L28 65Q29 62 32 63Q36 64 37 68L36 75L28 81Q22 84 17 81Z" fill={skin}/>
      <path d="M23 68Q28 64 31 69L32 72M28 66Q32 65 34 69" fill="none" stroke={skinShade} strokeWidth="1.6"/>
      <path d="M9 52L6 47M26 45L28 40" fill="none" stroke="#aa503b" strokeWidth="2.5"/>
    </g> : mood === 'pleased' ? <g className="dc-comic__praise-hand">
      <path d="M75 112Q69 105 67 97L76 89Q85 91 89 94L98 89L103 98Q91 114 82 115Z" fill="#53786a"/>
      <path d="M92 96L99 89L105 95L100 102Z" fill="#e3d0a7"/>
      <path d="M96 92L92 88Q88 86 87 83Q87 80 90 81L96 84L99 82L105 75Q108 73 109 75L106 81L111 76Q114 76 112 79L108 85Q112 81 113 83Q113 86 107 92L103 95Q100 97 96 92Z" fill={skin} strokeWidth="1.7"/>
      <path d="M97 88Q100 87 102 84" fill="none" stroke={skinShade} strokeWidth="1.4"/>
    </g> : <g>
      <path d="M79 111L67 103L61 98L65 89L72 89L83 99L94 105L96 114Z" fill="#53786a"/>
      <path d="M61 101L57 96L65 87L72 89Z" fill="#e3d0a7"/>
      <path d="M60 97L55 94Q51 93 49 88Q49 85 52 87L55 89L48 80Q48 76 51 78L58 85L54 78Q55 75 58 78L64 85Q67 88 66 91Z" fill={skin} strokeWidth="1.75"/>
      {mood === 'stern' && <g transform="rotate(15 54 84)">
        <path d="M52 53L55 50L57 98L54 102Z" fill="#a7814f" strokeWidth="1.65"/>
        <path d="M52 53Q50 44 55 36Q55 43 57 46L55 53Z" fill="#45453b" strokeWidth="1.25"/>
        <path d="M53 54L55 54M54 59L56 59" fill="none" stroke="#e4c47d" strokeWidth="2"/>
        <path d="M53 85Q55 82 59 85M54 89Q57 86 60 89" fill="none" stroke={skin} strokeWidth="2.5"/>
      </g>}
    </g>}
  </>;
}

function Vendor({ pleased }: { pleased: boolean }) {
  return <>
    <path d="M33 63C17 49 23 31 34 28C31 16 41 8 51 12C57 7 69 12 70 20Q86 23 91 40Q93 54 84 66L80 77L43 78Z" fill={hair}/>
    <path d="M34 32Q31 22 40 18Q45 15 47 17M36 32Q38 21 46 20M51 17Q58 14 64 20" fill="none" stroke="#677269" strokeWidth="1.9"/>
    <path d="M24 23L66 29L70 26L25 20Z" fill="#c09b59"/>
    <path d="M30 23Q22 23 23 17Q23 14 29 16Q27 10 32 10Q37 10 36 16Q41 13 44 17Q47 23 37 24Q35 29 31 28Z" fill="#c96d55" strokeWidth="1.5"/>
    <circle cx="33" cy="20" r="3" fill="#ebc373" strokeWidth="1.3"/>
    <path d="M29 25L27 41M33 26L32 36" fill="none" stroke="#c09b59" strokeWidth="1.35"/>
    <circle cx="27" cy="42" r="2.1" fill="#ba5840" strokeWidth="1.1"/>
    <path d="M13 115Q13 97 25 89L49 78L67 75L83 84Q98 88 105 109L103 118Z" fill="#a74939"/>
    <path d="M39 82L50 76L60 79L71 74L79 81L53 111L46 106Z" fill="#e7c99b"/>
    <path d="M77 83L56 110M41 87L49 98" fill="none" stroke="#674c37" strokeWidth="1.6"/>
    <path d="M79 87L82 84Q99 92 103 108L101 116L62 115L64 107Z" fill="#ab5540"/>
    <path d="M47 67L47 78L59 86L68 76L66 68Z" fill={skin}/>
    <path d="M48 68L65 67L64 74L53 79L48 76Z" fill={skinShade} stroke="none"/>
    <g className="dc-comic__head">
      <path d="M42 50Q38 43 33 47Q28 53 35 61Q38 64 43 63Q45 72 55 76Q61 80 68 77Q80 72 84 60Q89 47 84 37Q78 26 61 26Q46 27 41 36Z" fill={skin}/>
      <path d="M36 52Q38 50 40 55L40 58M67 52Q66 56 70 58L73 56" stroke="#af7154" fill="none" strokeWidth="1.55"/>
      <path d="M37 49Q31 37 40 28Q51 17 71 24Q86 25 87 39Q73 40 61 30Q57 36 49 39L54 33Q47 40 42 40L41 53Z" fill={hair}/>
      <path d="M45 31Q51 24 63 24M67 27Q75 35 84 35" fill="none" stroke="#72756a" strokeWidth="1.35"/>
      <path d="M49 46Q54 40 62 43M72 43Q78 38 83 42" stroke="#4d4639" strokeWidth="2.65" fill="none"/>
      {pleased ? <path d="M49 52Q55 46 61 50M73 50Q78 44 84 48" fill="none" strokeWidth="2.35"/> : <>
        <path d="M47 52Q54 45 62 50Q57 56 50 54Z M72 49Q79 43 84 47Q82 54 75 53Z" fill="#fff5dd" strokeWidth="1.5"/>
        <ellipse cx="57" cy="50.7" rx="2.1" ry="2.65" fill={outline} stroke="none"/>
        <ellipse cx="80" cy="48.8" rx="2" ry="2.7" fill={outline} stroke="none"/>
      </>}
      <path d="M57 63Q64 66 76 59Q73 68 65 69Q60 69 57 63Z" fill="#985844" strokeWidth="1.45"/>
      <path d="M60 64Q68 65 73 62" fill="none" stroke="#f6dbbc" strokeWidth="1.3"/>
      <circle cx="39" cy="63" r="2.8" fill="#be975a" strokeWidth="1.1"/>
      <path d="M39 66L40 70" stroke="#997543" strokeWidth="1.1"/>
      <ellipse cx="40" cy="71" rx="2" ry="3" fill="#67a595" strokeWidth="1.05"/>
    </g>
    <path d="M17 113Q12 111 15 98L18 82L29 82L35 92L37 108Z" fill="#b25b44"/>
    <path d="M17 87L16 81L29 78L32 85Z" fill="#e4c99b"/>
    <path d="M19 82L16 76L12 67Q10 64 12 63Q14 62 16 65L19 68L16 56Q16 53 18 53Q20 53 21 55L24 64L23 52Q23 49 25 49Q28 49 28 52L29 64L30 55Q30 52 32 53Q35 53 34 58L34 70L35 67Q38 63 40 65Q41 66 39 70L35 78L29 82Q23 86 19 82Z" fill={skin} strokeWidth="1.9"/>
    <path d="M20 72Q25 69 29 73" fill="none" stroke={skinShade} strokeWidth="1.4"/>
  </>;
}

function Portrait({ speaker, mood, feedback }: Pick<ComicSpeechProps, 'speaker' | 'mood' | 'feedback'>) {
  const vendor = speaker === 'vendor';
  const label = feedback ? (mood === 'annoyed' ? 'El maestro frunce el ceño y niega con la cabeza' : 'El maestro sonríe y asiente') : undefined;
  const wash = vendor ? '#e2bd8e' : feedback ? (mood === 'annoyed' ? '#d2a18c' : '#e8c77e') : '#aabdab';
  return <svg viewBox="0 0 116 122" aria-label={label} role={label ? 'img' : undefined} aria-hidden={!label} focusable="false" className="dc-comic__portrait">
    <path d="M9 107Q0 88 7 60Q11 27 43 18Q75 7 97 31Q119 51 110 78Q108 97 98 110Q58 125 9 107Z"
      fill={wash} stroke="#4a584a" strokeWidth="2.1"/>
    <path d="M10 73Q14 38 43 26M90 31L95 36M6 79L6 85" fill="none" stroke="#f3e7c9" strokeWidth="2" strokeLinecap="round"/>
    <g stroke={outline} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      {vendor ? <Vendor pleased={mood === 'pleased'}/> : <Master mood={mood}/>}
    </g>
  </svg>;
}

export function ComicSpeech({ speaker, mood, hanzi, onReplay, sequence, compact = false, feedback = false }: ComicSpeechProps) {
  const person = speaker === 'master' ? 'al maestro' : 'a la vendedora';
  return <div className="dc-comic" data-speaker={speaker} data-mood={mood} data-compact={compact}
    data-feedback={feedback} data-length={hanzi.length > 10 ? 'long' : 'short'}>
    <div className="dc-comic__actor" key={'actor-' + sequence}><Portrait speaker={speaker} mood={mood} feedback={feedback}/></div>
    <div className="dc-comic__bubble">
      <div className="dc-comic__outline" key={'shell-' + sequence} aria-hidden="true">
        <svg className="dc-comic__tail" viewBox="0 0 24 26" preserveAspectRatio="none" focusable="false">
          <path d="M24 2C18 7 11 12 2 13C7 19 15 21 24 23" fill="#fff9e9" stroke="#3b4236" strokeWidth="2" strokeLinejoin="round"/>
        </svg>
      </div>
      <span className="dc-comic__hanzi" lang="zh-CN" aria-live="polite" aria-atomic="true"><span key={'text-' + sequence}>{hanzi}</span></span>
      <button className="dc-comic__replay" type="button" onClick={onReplay} aria-label={'Volver a escuchar ' + person}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d="M4 9h3l5-4v14l-5-4H4z" fill="currentColor" strokeWidth="1.2"/><path d="M15 8.5a5.2 5.2 0 0 1 0 7M18 5.7a9 9 0 0 1 0 12.6"/>
        </svg>
      </button>
    </div>
  </div>;
}
