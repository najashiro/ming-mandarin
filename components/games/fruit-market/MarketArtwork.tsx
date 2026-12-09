import type { ReactNode } from 'react';
import type { VendorId } from '@/data/fruit-market';

/** Original Míng vector artwork. Decorative; the surrounding controls provide names. */
function FruitShape({ fruit }: { fruit: string }): ReactNode {
  if (fruit === 'orange') return <><circle cx="54" cy="60" r="37" fill="#ed982f"/><ellipse cx="42" cy="47" rx="20" ry="17" fill="#f5b548"/><path d="M54 25V12" stroke="#73513c" strokeWidth="4"/><path d="M55 21C64 5 83 9 88 18 75 28 64 28 55 21Z" fill="#5c864c"/><g fill="#d2812f">{[[37,69],[62,78],[77,53],[44,85],[69,41],[24,54]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.4"/>)}</g></>;
  if (fruit === 'grape') return <><path d="M55 28q-7-14 4-23" stroke="#76513e" strokeWidth="4" fill="none"/><path d="M56 26C70 6 87 16 94 28 75 32 69 42 56 26Z" fill="#6c8c53"/>{[[34,36],[58,35],[79,46],[28,59],[52,58],[70,70],[44,80],[55,94]].map(([x,y],i)=><g key={x}><circle cx={x} cy={y} r="15" fill={i%2?'#80609c':'#9871b0'}/><ellipse cx={x-4} cy={y-5} rx="5" ry="3" fill="#c4a7d8" opacity=".65"/></g>)}</>;
  if (fruit === 'apple') return <>
    <path d="M54 29c-1-10 2-17 6-21" stroke="#71513a" strokeWidth="5" strokeLinecap="round"/>
    <path d="M59 21c4-12 16-14 25-11-2 12-14 17-25 11Z" fill="#4d7854"/>
    <path d="M55 31C29 14 9 35 16 62c5 21 16 35 29 31 6-2 11-2 17 0 15 5 27-16 30-35 4-23-16-40-37-27Z" fill="#bf5348"/>
    <path d="M55 32C36 20 21 35 24 55c4 24 13 35 25 34-17-13-11-47 6-57Z" fill="#d66d58"/>
    <path d="M32 39c-6 5-9 13-7 21" stroke="#efaf91" strokeWidth="5" strokeLinecap="round" fill="none"/>
    <path d="M44 31q10 7 21-1" stroke="#9d4037" strokeWidth="3" fill="none"/>
  </>;
  if (fruit === 'strawberry') return <>
    <path d="M25 30c-16 13-7 34 9 53 7 8 14 15 21 14s13-8 21-20c13-19 20-37 6-48-15-12-44-10-57 1Z" fill="#c34c49"/>
    <path d="M26 32c-8 12-3 29 12 47 5 6 11 13 17 14-11-21-16-44-9-65Z" fill="#dc6b5f"/>
    <path d="m52 28-20-13 3 13-19-1 17 12 16-7 14 8 3-11 20-1-17-9-9 8 1-15Z" fill="#527a4e"/>
    <path d="M53 25 59 9" stroke="#3d6541" strokeWidth="4" strokeLinecap="round"/>
    <g fill="#f5c093">{[[34,47],[52,44],[72,46],[27,60],[43,60],[62,60],[74,63],[39,74],[56,75],[55,87]].map(([x,y])=><ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1.8" ry="3" transform={`rotate(15 ${x} ${y})`}/>)}</g>
  </>;
  if (fruit === 'blueberry') return <>
    <path d="M42 28c-3-13 6-21 19-21 3 13-5 22-19 21Z" fill="#5e8057"/><path d="M52 29c8-11 20-12 29-5-8 11-18 13-29 5Z" fill="#87a178"/>
    <circle cx="40" cy="43" r="23" fill="#6d7a9a"/><circle cx="70" cy="48" r="23" fill="#526587"/><circle cx="29" cy="73" r="23" fill="#536b8c"/><circle cx="62" cy="76" r="25" fill="#7084a0"/>
    <g fill="#dce2e7" opacity=".36"><ellipse cx="32" cy="34" rx="9" ry="4" transform="rotate(-32 32 34)"/><ellipse cx="62" cy="38" rx="8" ry="4" transform="rotate(-32 62 38)"/><ellipse cx="19" cy="64" rx="8" ry="4" transform="rotate(-32 19 64)"/><ellipse cx="52" cy="65" rx="10" ry="4" transform="rotate(-32 52 65)"/></g>
    <g fill="#354966"><path d="m43 41 2 4 5-2-2 5 3 4-5-1-4 4-1-5-5-2 5-2Z"/><path d="m74 46 2 3 5-2-2 5 2 3-5-1-3 3-1-4-4-2 4-1Z"/><path d="m31 74 3 3 4-2-1 5 2 3-5-1-3 4-1-5-4-2 4-1Z"/><path d="m68 73 2 5 6-2-2 6 3 4-6-1-4 4-1-6-5-2 5-2Z"/></g>
  </>;
  if (fruit === 'banana') return <>
    <path d="M74 13c1 31-18 47-51 41-6-1-11-4-15-6C7 69 28 91 53 82c28-10 36-39 30-64Z" fill="#deb257"/>
    <path d="M75 18c-2 31-23 47-51 41 9 19 31 24 47 5 12-14 13-29 9-45Z" fill="#f2d17a"/>
    <path d="M83 21c-1 27-13 51-40 63-7 3-15 4-22 2 15 19 43 19 61-3 16-19 15-43 10-58Z" fill="#e6bd61"/>
    <path d="M87 26c0 29-13 49-36 61-5 3-12 4-19 4 20 5 41-6 51-25 7-13 9-26 7-39Z" fill="#f7d984"/>
    <path d="m75 12 4-7 9 4-1 14-10-4Zm-69 34 7-1 2 8-7 1Zm12 38 7-1 4 8-6 1Z" fill="#786344"/>
    <path d="M37 68c15 3 28-8 35-21m-25 43c20-6 31-20 36-36" stroke="#c99c46" strokeWidth="2" fill="none" strokeLinecap="round"/>
  </>;
  if (fruit === 'watermelon') return <>
    <ellipse cx="52" cy="51" rx="43" ry="39" fill="#537d56"/>
    <path d="M37 14c-20 24-19 51-2 72m15-74c-8 23-7 55 1 77m12-75c13 21 14 49 4 72m11-63c12 16 14 36 8 50" stroke="#87a76a" strokeWidth="7" fill="none"/>
    <path d="m24 53 73 0c1 25-14 43-36 43S26 78 24 53Z" fill="#e7d8a9"/>
    <path d="M29 54h63c-1 22-14 36-31 36S32 75 29 54Z" fill="#d86b60"/>
    <path d="M28 53h65" stroke="#faf0cd" strokeWidth="3"/>
    <g fill="#4e453d"><ellipse cx="43" cy="65" rx="1.8" ry="3.2" transform="rotate(-30 43 65)"/><ellipse cx="61" cy="66" rx="1.8" ry="3.2"/><ellipse cx="78" cy="64" rx="1.8" ry="3.2" transform="rotate(30 78 64)"/><ellipse cx="54" cy="79" rx="1.7" ry="2.8" transform="rotate(-14 54 79)"/><ellipse cx="70" cy="78" rx="1.7" ry="2.8" transform="rotate(14 70 78)"/></g>
  </>;
  if (fruit === 'cherry') return <>
    <path d="M34 63c19-11 24-27 25-49m18 52c-6-18-14-29-18-52" stroke="#6e7446" strokeWidth="4" fill="none" strokeLinecap="round"/>
    <path d="M57 21C42 25 27 18 23 7c17-4 30 2 34 14Z" fill="#68895b"/><path d="M57 20C63 9 77 7 88 12c-7 12-18 14-31 8Z" fill="#8aa36d"/>
    <path d="M35 56C11 44 7 67 17 83c12 19 34 13 39-2 6-18-4-30-21-25Z" fill="#ab4b4e"/>
    <path d="M75 58c-20-11-32 9-24 26 9 20 33 16 42 1 11-19-4-35-18-27Z" fill="#c05c58"/>
    <path d="M24 61c-7 4-8 11-5 17m46-12c-7 4-8 11-5 17" stroke="#e69987" strokeWidth="4" fill="none" strokeLinecap="round"/>
    <path d="M31 57q6 6 13 0m25 2q6 6 13 0" stroke="#823c43" strokeWidth="3" fill="none"/>
  </>;
  if (fruit === 'mango') return <>
    <path d="M63 27C37 14 16 36 16 64c0 20 14 31 34 29 27-3 42-23 39-43-2-17-13-24-26-23Z" fill="#e3af58"/>
    <path d="M63 28c-26-3-41 18-39 39 1 12 8 19 19 21 24-4 41-21 42-38-4-16-12-20-22-22Z" fill="#f0c66a"/>
    <path d="M63 29c-14-7-32 2-37 16 17-5 28-3 35 8 5 8 14 9 23 3 3-14-7-26-21-27Z" fill="#d98a57" opacity=".7"/>
    <path d="M64 28c-1-9-3-13-7-18" stroke="#746342" strokeWidth="4" strokeLinecap="round"/>
    <path d="M62 20C75 5 93 9 98 20 83 29 71 27 62 20Z" fill="#6b8753"/><path d="m64 20 27-1" stroke="#a0b17c" strokeWidth="2"/>
    <path d="M32 43c-7 6-10 15-9 23" stroke="#f7dda0" strokeWidth="5" fill="none" strokeLinecap="round"/>
  </>;
  return null;
}

export function FruitIllustration({ fruit }: { fruit: string }) {
  return <svg viewBox="0 0 108 108" fill="none" aria-hidden="true"><ellipse cx="54" cy="98" rx="34" ry="4" fill="#273d31" opacity=".08"/><FruitShape fruit={fruit}/></svg>;
}

function VendorFigure({ vendor }: { vendor: VendorId }) {
  const lin = vendor === 'lin' || vendor === 'chen';
  const shirt = vendor === 'chen' ? '#6b8d9e' : vendor === 'lan' ? '#a37e9a' : lin ? '#65846e' : '#b57560';
  const apron = vendor === 'chen' ? '#3f637c' : vendor === 'lan' ? '#72516e' : lin ? '#2e6151' : '#8f4d3e';
  return <>
    {vendor === 'mei' && <ellipse cx="115" cy="32" rx="18" ry="21" fill="#3f3934"/>}
    {vendor === 'lan' && <><path d="M108 36C142 27 143 73 128 101q-6 12-17 12c12-24 10-49-3-77Z" fill="#423c36"/><path d="m114 40 13 0" stroke="#b58ab0" strokeWidth="7" strokeLinecap="round"/></>}
    <path d={vendor === "lin" ? "M47 79c-10-48 8-65 34-65 30 0 48 23 38 66l-10 23H56Z" : "M47 64c-8-37 9-50 34-50 29 0 43 19 37 55l-10 10H56Z"} fill={lin ? "#353b36" : "#423c36"}/><g fill="#3e3934">{vendor === "chen" && [77,91,105,119].map((y,i)=><ellipse key={y} cx={42-i*1.8} cy={y} rx="8" ry="10" transform={"rotate(-12 "+(42-i*1.8)+" "+y+")"}/>)}</g>{vendor === "chen" && <path d="m31 129 12 2" stroke="#6893a8" strokeWidth="7" strokeLinecap="round"/>}
    <path d="M18 158c4-31 20-49 51-52h25c29 2 46 20 49 52Z" fill={shirt}/>
    <path d="M69 91h25v25c-8 12-17 12-25 0Z" fill="#dca27b"/>
    <path d="M67 108 81 121 96 108l10 50H56Z" fill="#f1e2c6"/>
    <path d="M56 115 81 131l24-16 5 43H51Z" fill={apron}/>
    <path d="m56 115-4-7m53 7 5-7" stroke="#e4c7a5" strokeWidth="5"/>
    <path d="M48 53c0-25 16-31 33-31 21 0 33 14 33 34v16c0 23-15 37-33 37S48 95 48 72Z" fill="#edbc91"/>
    <ellipse cx="48" cy="70" rx="5" ry="9" fill="#edbc91"/><ellipse cx="114" cy="70" rx="5" ry="9" fill="#edbc91"/>
    {lin ? <><path d="M45 58C44 29 58 15 82 17c25 0 38 16 36 42-13-3-24-17-28-29-8 18-25 25-45 28Z" fill="#353b36"/><path d="M91 28c-8 13-21 21-35 23" stroke="#52594c" strokeWidth="3" fill="none" strokeLinecap="round"/></> : <><path d="M46 59C43 31 60 16 81 17c26 1 37 20 37 43-17-1-34-11-43-27-5 16-13 23-29 26Z" fill="#423c36"/><path d="M77 29c9 15 23 23 34 25" stroke="#655749" strokeWidth="3" fill="none" strokeLinecap="round"/></>}
    <path d="m59 64 10-1m25 0 10 1" stroke="#65503f" strokeWidth="2.4" strokeLinecap="round"/>
    {vendor === "chen" ? <g fill="#3f4033"><ellipse cx="64" cy="73" rx="2.5" ry="3"/><ellipse cx="98" cy="73" rx="2.5" ry="3"/></g> : <path d="M60 72q4-3 8 0m26 0q4-3 8 0" stroke="#3f4033" strokeWidth="2.6" fill="none" strokeLinecap="round"/>}
    <path d="m81 73-3 10h5" stroke="#ca906d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <path d={vendor === "chen" ? "M74 91q7 3 14-1" : vendor === "lan" ? "M74 90q7 5 14 0" : "M72 90q9 8 18-1"} stroke="#a66555" strokeWidth="2.3" strokeLinecap="round" fill="none"/>
    <ellipse cx="59" cy="82" rx="7" ry="3" fill="#d68a74" opacity=".45"/><ellipse cx="103" cy="82" rx="7" ry="3" fill="#d68a74" opacity=".45"/>
    {!lin && <><circle cx="49" cy="82" r="3" fill="#d3aa55"/><circle cx="113" cy="82" r="3" fill="#d3aa55"/></>}
    <path d="M31 145c11-12 21-12 33-5l11 11H33m96-6c-11-12-21-12-33-5l-11 11h42" fill="#edbc91"/>
    <path d="M66 139h29v19H66Z" fill="#e9d4ac"/><path d="M71 144h19m-19 5h19" stroke="#c9af80" strokeWidth="2"/>
  </>;
}

export function VendorPortrait({ vendor }: { vendor: VendorId }) {
  return <svg viewBox="0 0 164 164" fill="none" aria-hidden="true"><circle cx="82" cy="82" r="78" fill={vendor === 'chen' ? '#d7e5e9' : vendor === 'lan' ? '#e8dcea' : vendor === 'lin' ? '#e0e9db' : '#f0dfcf'}/><VendorFigure vendor={vendor}/></svg>;
}

export function MarketPanorama() {
  return <svg viewBox="0 0 680 430" fill="none" aria-hidden="true">
    <path d="M66 330V140C66 69 172 25 308 37s283 23 305 111c19 74-8 167-35 187Z" fill="#eee7d6"/>
    <circle cx="540" cy="87" r="36" fill="#e5c682" opacity=".65"/>
    <path d="M19 344c119-38 251-20 322-10 118-25 212-24 320 16" stroke="#d2ceb8" strokeWidth="2"/>
    <path d="M70 106c135 39 390 39 531-10" stroke="#bcae8f" strokeWidth="2"/>
    <g fill="#bd6b51"><path d="M157 125v14m-10 0h20v26h-20Z"/><path d="M486 121v14m-10 0h20v26h-20Z"/></g>
    <g stroke="#e2c17b" strokeWidth="2"><path d="M157 141v22m-10-14h20m-20 8h20m-10 8v8M486 137v25m-10-17h20m-20 8h20m-10 9v10"/></g>
    <g transform="translate(83 138)"><path d="M8 49h222v134H8Z" fill="#d7d9c0"/><path d="M17 41v163m205-163v163" stroke="#9c7951" strokeWidth="9"/>
      <g transform="translate(63 29) scale(.69)"><VendorFigure vendor="lin"/></g>
      <path d="M-8 41 23 0h194l30 41Z" fill="#48735e"/><path d="m29 0-14 41h36L61 0m30 0-4 41h36V0m31 0 4 41h36L184 0m31 0 16 41h16L217 0" fill="#e5dfc5"/>
      <path d="M-8 41v12q15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 47-1V41Z" fill="#38604d"/>
      <path d="M1 154h239v65H1Z" fill="#a77d54"/><path d="M-4 148h249v14H-4Z" fill="#cda77b"/>
      <path d="M12 175h216m-216 21h216m-164-32v50m81-50v50" stroke="#8c6444" strokeWidth="3"/>
      <g transform="translate(5 98) scale(.5)"><FruitShape fruit="apple"/></g><g transform="translate(59 101) scale(.47)"><FruitShape fruit="strawberry"/></g><g transform="translate(112 100) scale(.48)"><FruitShape fruit="blueberry"/></g><g transform="translate(173 98) scale(.49)"><FruitShape fruit="banana"/></g>
    </g>
    <g transform="translate(369 137)"><path d="M8 49h212v135H8Z" fill="#e6d1b9"/><path d="M17 41v164m195-164v164" stroke="#9c7951" strokeWidth="9"/>
      <g transform="translate(55 30) scale(.69)"><VendorFigure vendor="mei"/></g>
      <path d="M-8 41 23 0h184l30 41Z" fill="#ab6751"/><path d="m29 0-14 41h34L59 0m30 0-4 41h34V0m31 0 4 41h34L178 0m26 0 16 41h17L207 0" fill="#eadcc4"/>
      <path d="M-8 41v12q15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 30 0 15 15 37-1V41Z" fill="#96553f"/>
      <path d="M1 155h229v65H1Z" fill="#aa7e52"/><path d="M-4 149h239v14H-4Z" fill="#d5ac79"/>
      <path d="M12 176h206m-206 21h206m-157-32v50m76-50v50" stroke="#906644" strokeWidth="3"/>
      <g transform="translate(2 101) scale(.5)"><FruitShape fruit="mango"/></g><g transform="translate(63 105) scale(.44)"><FruitShape fruit="cherry"/></g><g transform="translate(119 100) scale(.5)"><FruitShape fruit="watermelon"/></g><g transform="translate(176 106) scale(.43)"><FruitShape fruit="apple"/></g>
    </g>
    <path d="M307 358c14-22 19-35 27-51m-13 13c-21-1-31-13-31-24 22-2 33 10 31 24m7-4c-1-17 9-30 25-33 5 17-5 31-25 33" fill="#65876a"/>
    <path d="m302 343 7 36h30l9-36Z" fill="#c29271"/><path d="M299 342h51v8h-51Z" fill="#d7ac83"/>
    <path d="M94 389h508" stroke="#ded7c5" strokeWidth="2"/>
  </svg>;
}
