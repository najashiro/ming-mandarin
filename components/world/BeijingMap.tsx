import { memo, useId, useState } from 'react';
import { avenueArrivals, avenuePlaces, type AvenuePlace } from './avenue-layout';
import './avenue-map.css';
import { mapHeight, mapWidth, projectPlayer, type PlayerPosition } from './location';
import { Icon } from './Icons';
import { isJob, jobs, story, type Chapter } from './mission';
import './beijing-map.css';

// A visitor's map, with the hutong to the west and the garden beyond the campus.
// Buildings and pins have separate anchors to keep their proportions on rotation.
const stops = {
  intro: { name: 'Universidad', x: 72, y: 93 },
  plaza: { name: 'Jardín', x: 392, y: 95 },
  visit: { name: 'Cine', x: 239, y: 161 },
  call: { name: 'Supermercado', x: 240, y: 312 },
  market: { name: 'Mercado', x: 261, y: 249 },
  door: { name: 'Casa 35', x: 40, y: 207 },
  time: { name: 'Restaurante', x: 127, y: 248 },
  directions: { name: 'Universidad', x: 53, y: 52 },
};

const trees = [
  [12, 78, 1.1], [34, 62, 1.4], [48, 83, 1], [67, 36, 1.1], [53, 16, 0.9],
  [199, 33, 1.25], [214, 48, 0.83], [243, 7, 1], [266, 19, 0.8], [292, 10, 1.15],
  [415, 5, 1.3], [405, 85, 1], [422, 97, 1.15], [259, 116, 1], [240, 109, 0.75],
  [125, 135, 1.15], [146, 152, 1], [143, 186, 0.75], [18, 198, 1.05],
  [391, 170, 1.1], [414, 165, 0.95], [217, 196, 0.8], [230, 205, 1.3],
  [149, 241, 0.85], [136, 254, 0.69], [19, 261, 1.25], [42, 274, 0.84],
  [402, 264, 1.25], [419, 251, 0.89], [216, 274, 0.92], [152, 296, 1.2],
  [28, 343, 1.1], [116, 350, 1.2], [324, 319, 1.15], [345, 335, 1.35], [365, 316, 0.9],
];

function Streets() {
  const id = useId();
  const route = 'M187 325V104Q187 97 180 97H133M187 97H267Q284 97 298 90L341 72M187 161H311M187 211H65V179M78 250H309M187 312H253';
  return (
    <svg className="mw-map-streets" viewBox="0 0 432 360" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <g id={id + 'tree'}>
          <ellipse cx="4" cy="5" rx="12" ry="9" fill="#617941" opacity=".25" />
          <path fill="#68975e" d="M-12-4-5-12 5-11 12-4 10 6 2 11-7 9-13 3Z" />
          <path fill="currentColor" d="M-12-4-5-12 5-11 9-5 5 3-3 6-11 2Z" />
          <path fill="#deed91" d="M-12-4-5-12 5-11 0-5-7-3Z" opacity=".7" />
        </g>
        <pattern id={id + 'blocks'} width="86" height="61" patternUnits="userSpaceOnUse">
          <rect width="86" height="61" fill="#edd8af" />
          <path d="M2 1H84V58H2Z" fill="#e2cba0" />
          <path d="M5 5H77V24H5ZM5 31H42V51H5ZM48 31H77V51H48Z" fill="#c0a780" />
          <path d="M3 2H75V19H3ZM3 29H40V46H3ZM46 29H75V46H46Z" fill="#dcac7e" />
          <path d="M3 2H75L67 10H11ZM3 29H40L32 37H11ZM46 29H75L67 37H54Z" fill="#f3c79d" />
          <path d="M3 19H75L67 10H11ZM3 46H40L32 37H11ZM46 46H75L67 37H54Z" fill="#c88f6b" />
        </pattern>
      </defs>
      <path fill="#eee1b9" d="M0 0H432V360H0Z" />
      <path fill="#bfd891" d="M0 0H432V111L396 124 273 120 244 131 158 115 0 125Z" />
      <path d="M0 106H153Q164 106 164 95V0M217 0V90M262 0V95M0 135H432M0 216H432M0 291H432M111 125V360M378 121V360" fill="none" stroke="#fff4d5" strokeWidth="7" opacity=".8" />
      <path d="M0 115H94V127H0ZM0 128H32V189H0ZM100 121H159V194H100ZM0 230H132V277H0ZM0 290H155V360H0ZM385 128H432V233H385ZM264 183H432V214H264ZM337 288H432V360H337ZM213 348H344V360H213Z" fill={`url(#${id}blocks)`} opacity=".67" />
      <path d="M293 9C326 19 344-13 397 5S431 72 399 85C364 100 349 79 324 87S264 80 263 53Q260 18 293 9Z" fill="#6cc1b6" stroke="#f4edbb" strokeWidth="5" />
      <path d="M270 41Q286 8 321 21M382 79Q414 83 420 48M275 56H295M399 36H411M284 62H302" fill="none" stroke="#ade1d1" strokeWidth="3" strokeLinecap="round" />
      <path d="M297 37a8 6 0 1 1-2-4l-6 4ZM397 60a8 6 0 1 1-2-4l-6 4Z" fill="#478e73" />
      <path d="M0 305Q43 316 67 279T133 245M429 127Q360 155 430 200M428 318H333" fill="none" stroke="#c6d891" strokeWidth="34" />
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={route} stroke="#ddbf8e" strokeWidth="33" />
        <path d={route} stroke="#fff7dd" strokeWidth="28" />
        <path d={route} stroke="#d1ae77" strokeWidth="3" strokeDasharray="2 8" />
        <path d="M175 129H199M175 135H199M175 140H199M175 275H199M175 280H199M175 285H199" stroke="#e3c99a" strokeWidth="3" strokeLinecap="butt" />
      </g>
      {trees.map(([x, y, size], i) => (
        <use key={i} href={`#${id}tree`} color={['#9fc86c', '#89b964', '#b3cf60'][i % 3]}
          transform={`translate(${x} ${y}) scale(${size})`} />
      ))}
    </svg>
  );
}

function Campus() {
  return (
    <svg className="mw-map-campus" viewBox="0 0 132 88">
      <rect x="7" y="79" width="120" height="8" rx="3" fill="#784125" opacity=".22" />
      <path fill="#bd6246" d="M16 35H116V72H16ZM51 19H81V72H51Z" />
      <path fill="#ffe7b6" d="M17 38H116V42H17ZM54 21H78V59H54Z" />
      <path fill="#2c615b" d="M10 37 21 27H111L122 37ZM46 21 54 14 66 4 78 14 86 21Z" />
      <path stroke="#779997" strokeWidth="3" d="M19 29H50M82 29H112M53 16H79" />
      <circle cx="66" cy="33" r="10" fill="#fff3cc" stroke="#a85032" strokeWidth="2.5" />
      <path d="M66 27V33L71 35" fill="none" stroke="#694334" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M26 45V58M40 45V58M92 45V58M106 45V58" stroke="#633f36" strokeWidth="7" />
      <path d="M10 81H122" stroke="#ac885c" strokeWidth="6" strokeLinecap="round" />
      <path d="M14 55V80M43 52V80M89 52V80M118 55V80" stroke="#ac3c25" strokeWidth="7" />
      <path d="M5 56H127M35 50H97" stroke="#efb54a" strokeWidth="6" />
      <path d="M1 45Q10 54 26 43H106Q120 54 131 45L126 55H6ZM28 34Q40 43 51 33H81Q92 43 104 34L95 50H37Z" fill="#195853" />
      <path d="M37 43H95M9 51H31M101 51H123" stroke="#599891" strokeWidth="3" />
      <path fill="#e8ab38" d="M36 50H96V62H36Z" />
      <path fill="#963621" d="M48 50H84V64H48Z" />
      <path d="M55 57H77" stroke="#ffe6a1" strokeWidth="3" strokeDasharray="5 3" />
    </svg>
  );
}

function Pavilion() {
  return (
    <svg className="mw-map-pavilion" viewBox="0 0 100 88">
      <ellipse cx="50" cy="78" rx="43" ry="8" fill="#498e89" />
      <path d="M17 72H83L89 80H11Z" fill="#fae7b6" />
      <path d="M21 44V73M38 48V73M62 48V73M79 44V73" stroke="#b63e22" strokeWidth="7" />
      <path d="M20 60H37M63 60H80M20 68H37M63 68H80" stroke="#f88c50" strokeWidth="4" />
      <path d="M15 44H85L79 52H21Z" fill="#a33b25" />
      <path d="M49 10Q29 42 2 31L12 44Q50 53 88 44L98 31Q71 42 51 10Z" fill="#2a5373" />
      <path d="M50 10 35 45H65ZM51 11Q71 38 94 34L85 40H75Z" fill="#4f8aab" />
      <path d="M3 32Q7 48 50 48T97 32" fill="none" stroke="#ffc653" strokeWidth="3.8" />
      <path d="M50 1 56 11 50 17 44 11Z" fill="#f3aa20" />
    </svg>
  );
}

function Cinema() {
  return (
    <svg className="mw-map-cinema" viewBox="0 0 108 84">
      <rect x="7" y="75" width="95" height="8" rx="3" fill="#784125" opacity=".22" />
      <path d="M9 19H99V78H9Z" fill="#277467" />
      <path d="M14 50H94V78H14Z" fill="#c1432b" />
      <path d="M23 50V78M85 50V78" stroke="#ffa967" strokeWidth="5" />
      <path d="M36 55H72V78H36Z" fill="#623833" />
      <path d="M54 55V78" stroke="#f6c56a" strokeWidth="3" />
      <path fill="#ac3825" d="M1 23H107L99 53H9Z" />
      <path fill="#ffefba" d="M7 28H101L95 48H13Z" />
      <path d="M14 24H96M18 51H90" stroke="#ffca4b" strokeWidth="3" strokeDasharray="3 5" />
      <circle cx="54" cy="22" r="21" fill="#db543a" />
      <circle cx="54" cy="22" r="16" fill="#fff2c5" />
      <path d="M46 11 65 22 46 33Z" fill="#c1432b" />
      <path d="M20 38H32M76 38H88" stroke="#bc4827" strokeWidth="4" />
    </svg>
  );
}

function Supermarket() {
  return (
    <svg className="mw-map-supermarket" viewBox="0 0 100 76">
      <rect x="5" y="67" width="92" height="8" rx="3" fill="#784125" opacity=".22" />
      <path fill="#c88943" d="M6 22H94V72H6Z" />
      <path fill="#fff1b5" d="M9 20H91V69H9Z" />
      <path fill="#408d82" d="M14 41H38V63H14ZM43 41H57V70H43ZM62 41H86V63H62Z" />
      <path d="M17 57 29 44M67 57 79 44" stroke="#96d4c2" strokeWidth="4" />
      <path d="M2 19 11 4H89L98 19V34H2Z" fill="#18584f" />
      <path d="M2 19 11 4H89L98 19Z" fill="#358277" />
      <path d="M8 25H92" stroke="#eed89c" strokeWidth="3" />
      <circle cx="50" cy="22" r="17" fill="#fff1c5" />
      <path fill="#206956" d="M38 20H62L59 30H41Z" />
      <path d="M43 20 47 13M57 20 53 13" stroke="#206956" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Restaurant() {
  return (
    <svg className="mw-map-restaurant" viewBox="0 0 100 84">
      <rect x="5" y="75" width="91" height="8" rx="3" fill="#784125" opacity=".22" />
      <path fill="#a84927" d="M8 31H92V79H8Z" />
      <path fill="#643b2f" d="M15 45H85V77H15Z" />
      <path d="M25 46V78M39 46V78M61 46V78M75 46V78M13 59H39M61 59H87" stroke="#db773c" strokeWidth="4" />
      <path d="M1 26Q20 32 24 17H76Q80 32 99 26L92 39H8Z" fill="#535960" />
      <path d="M7 38H93" stroke="#f5b647" strokeWidth="5" />
      <path d="M15 45V51M85 45V51" stroke="#e94727" strokeWidth="14" strokeLinecap="round" />
      <path d="M16 48H14M86 48H84" stroke="#ffbd54" strokeWidth="7" strokeLinecap="round" />
      <circle cx="50" cy="29" r="22" fill="#c93d28" stroke="#ffca65" strokeWidth="3" />
      <path d="M34 27H66Q63 40 50 40T34 27ZM43 40H57V43H43Z" fill="#fff5cf" />
      <path d="M43 23Q38 21 43 16M51 23Q46 20 51 15M59 23Q54 21 59 16" stroke="#fff5cf" fill="none" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function Market() {
  return (
    <svg className="mw-map-market" viewBox="0 0 112 82">
      <rect x="9" y="73" width="95" height="8" rx="3" fill="#784125" opacity=".22" />
      <path d="M15 26V71M97 26V71" stroke="#913f26" strokeWidth="6" />
      <path d="M3 27 16 5H96L109 27Z" fill="#359065" />
      <path d="M18 27 27 5H42L33 27ZM48 27 49 5H63L64 27ZM79 27 70 5H85L94 27Z" fill="#fff0bc" />
      <path d="M10 27V30M41 27V30M71 27V30M102 27V30" stroke="#20714d" strokeWidth="15" strokeLinecap="round" />
      <path d="M25 27V30M56 27V30M87 27V30" stroke="#ffdf9c" strokeWidth="15" strokeLinecap="round" />
      <path d="M12 51H100V78H12Z" fill="#ac5b32" />
      <path d="M22 53 29 46 38 51 39 59H19Z" fill="#eb4d26" />
      <path d="M43 57 46 48 57 44 68 55V61H43Z" fill="#f9a51c" />
      <path d="M70 56 77 45 90 48 95 60H69Z" fill="#93b549" />
      <path d="M11 62H101M16 74H96" stroke="#edaa55" strokeWidth="5" />
    </svg>
  );
}

function Hutong() {
  return (
    <svg className="mw-map-hutong" viewBox="0 0 104 80">
      <rect x="3" y="71" width="100" height="8" rx="3" fill="#784125" opacity=".22" />
      <path fill="#e1a86a" d="M4 35H100V75H4Z" />
      <path fill="#fcdaad" d="M4 35H100V66H4Z" />
      <path fill="#803727" d="M26 27H78V75H26Z" />
      <path fill="#be3f25" d="M31 34H73V74H31Z" />
      <path d="M52 40V75" stroke="#783121" strokeWidth="3" />
      <circle cx="46" cy="57" r="3" fill="#ffcd62" />
      <circle cx="58" cy="57" r="3" fill="#ffcd62" />
      <path d="M0 20Q10 30 21 10H83Q94 30 104 20L99 30H5Z" fill="#384f59" />
      <path d="M21 10H83M8 25H96" stroke="#728790" strokeWidth="3" />
      <path d="M18 30H86" stroke="#ffd470" strokeWidth="4" />
      <path d="M13 31V57M91 31V57" stroke="#b54d2c" strokeWidth="3" />
      <path d="M13 42V45M91 42V45" stroke="#e74b2a" strokeWidth="15" strokeLinecap="round" />
      <path d="M13 41V44M91 41V44" stroke="#fd8e49" strokeWidth="6" strokeLinecap="round" />
      <rect x="34" y="22" width="36" height="20" rx="2" fill="#28534c" stroke="#ffcf77" strokeWidth="2" />
      <path d="M42 27H49V37H42M44 32H49M61 27H55V32H61V37H55" fill="none" stroke="#ffe7a8" strokeWidth="2.3" />
    </svg>
  );
}

const MapArtwork = memo(function MapArtwork() {
  return (
    <>
      <Streets />
      <span className="mw-map-places" aria-hidden="true">
        <Campus />
        <Pavilion />
        <Cinema />
        <Supermarket />
        <Restaurant />
        <Market />
        <Hutong />
      </span>
    </>
  );
});

function CompassArrow({ heading }: { heading: number }) {
  return (
    <svg
      className="mw-map-arrow"
      viewBox="0 0 32 32"
      aria-hidden="true"
      style={{ transform: `rotate(${heading}deg)` }}
    >
      <path
        d="M16 2 28 28 16 23 4 28Z"
        stroke="white"
        strokeWidth="3"
        strokeLinejoin="round"
        fill="#0757df"
      />
      <path d="M16 6 16 21 7 25Z" fill="#3397ff" />
    </svg>
  );
}

function MapPlayer({ player }: { player: PlayerPosition }) {
  const point = projectPlayer(player);
  return (
    <span
      className="mw-map-player"
      role="img"
      aria-label="Tu ubicación"
      data-x={player.x}
      data-z={player.z}
      data-heading={player.heading}
      style={{ left: `${(point.x / mapWidth) * 100}%`, top: `${(point.y / mapHeight) * 100}%` }}
    >
      <CompassArrow heading={player.heading} />
    </span>
  );
}

const business = {
  shop: ['服装店', 'Ropa', 'shirt', '#a33757'],
  cafe: ['咖啡', 'Café', 'cup', '#176852'],
  arcade: ['游戏厅', 'Juegos', 'arcade', '#4c4074'],
  film: ['电影院', 'Cine', 'movie', '#a63828'],
  bike: ['自行车', 'Bicis', 'bike', '#236976'],
  home: ['我家', 'Mi casa', 'door', '#98522b'],
} as const;

function AvenueArtwork({ travel, help }: { travel: (place?: AvenuePlace) => void; help: boolean }) {
  return (
    <>
      <svg viewBox="0 0 432 360" className="mw-map-streets" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0H432V360H0Z" fill="#c5d995" />
        <path d="M154 0H278V360H154Z" fill="#ffedc4" />
        <path d="M216 0V360" stroke="#d6aa69" strokeWidth="3" strokeDasharray="5 9" />
        {[100,190,279].map(y => <path key={y} d={`M30 ${y}H402`} stroke="#ffedc4" strokeWidth="27" />)}
        {[55,146,235,325].map(y => <g key={y}>
          {[158,274].map(x => <g key={x} transform={`translate(${x} ${y})`}>
            <ellipse rx="14" ry="11" cy="4" fill="#97a45d" />
            <circle r="11" fill="#507e4d" /><circle r="8" cy="-3" fill="#89b759" />
          </g>)}
        </g>)}
      </svg>
      {avenuePlaces.map(place => {
        const y = projectPlayer(avenueArrivals[place]).y;
        const left = avenueArrivals[place].x < 0 ? 21.5 : 78.5;
        const [zh, es, icon, color] = business[place];
        return (
          <button key={place} type="button" className="mw-shop-pin" aria-label={'Ir a ' + es}
            style={{ left: left + '%', top: y / mapHeight * 100 + '%', background: color }}
            onClick={() => travel(place)}>
            {icon === 'cup' || icon === 'bike' ?
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={icon === 'cup'
                  ? 'M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 9h1a3 3 0 0 1 0 6h-1M7 3v2m5-2v2M3 22h15'
                  : 'M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM23 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM5 16l4-8h7l-5 8H5Zm6 0-3-11H6m13 11L15 4h3'} />
              </svg> : <Icon name={icon} />}
            {help ? es : zh}
          </button>
        );
      })}
      <button type="button" className="mw-sheet-toggle is-travel" onClick={() => travel()}
        aria-label="Pasear por la avenida">Pasear <Icon name="next" /></button>
    </>
  );
}

export function BeijingMap({
  player,
  help,
  selected,
  done,
  onSelect,
  onAvenue,
}: {
  player: PlayerPosition;
  help: boolean;
  selected: Chapter;
  done: readonly Chapter[];
  onSelect: (id: Chapter) => void;
  onAvenue?: (place?: AvenuePlace) => void;
}) {
  const south = player.z > 10.1;
  const [avenue, setAvenue] = useState(south && !!onAvenue);
  const visible = isJob(selected) ? jobs : story;
  return (
    <div className="mw-city-map" role="group" aria-label="Mapa de Pekín">
      {avenue && onAvenue ? <AvenueArtwork travel={onAvenue} help={help} /> : <MapArtwork />}
      {onAvenue && <button type="button" className={'mw-sheet-toggle' + (avenue ? ' is-back' : '')}
        onClick={() => setAvenue(!avenue)}>
        <Icon name={avenue ? 'back' : 'compass'} />{avenue ? 'Pekín' : 'Avenida'}
      </button>}
      {south === avenue && <MapPlayer player={player} />}
      {south === avenue && <span className="mw-map-key" aria-hidden="true">
        <CompassArrow heading={0} />
        {help ? 'Tú' : '我'}
      </span>}
      {!avenue && visible.map((id, i) => {
        const { x, y, name } = stops[id];
        const symbol = id === 'time' ? 'clock' : id === 'directions' ? 'map' : null;
        const prefix = id === 'time' ? 'La hora' : id === 'directions' ? 'Direcciones' : i + 1;
        const label = `${prefix} · ${name}${done.includes(id) ? ' · Completada' : ''}`;
        return (
          <button
            key={id}
            type="button"
            className="mw-map-stop"
            style={{ left: `${(x / mapWidth) * 100}%`, top: `${(y / mapHeight) * 100}%` }}
            aria-label={label}
            title={label}
            aria-pressed={selected === id}
            onClick={() => onSelect(id)}
          >
            <span>{symbol ? <Icon name={symbol} /> : i + 1}</span>
            {done.includes(id) && (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m4 8 3 3 5-6" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}
