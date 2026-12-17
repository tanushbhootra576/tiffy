import type { ReactNode } from 'react';

/**
 * Local dish illustrations. Every tile is a small flat SVG drawn in a 120x120
 * viewBox: no emoji, no network requests, no stock-photo licence. Dishes are
 * matched to an illustration by keyword.
 */
type DishKind =
  | 'dosa' | 'roll' | 'bowl' | 'paneer' | 'curry' | 'noodles' | 'coffee' | 'drink'
  | 'snack' | 'dessert' | 'chocolate' | 'thali' | 'bread' | 'chips' | 'milk'
  | 'banana' | 'chikki' | 'eggs' | 'grocery' | 'plate';

const RULES: Array<[RegExp, DishKind]> = [
  [/dosa|uttapam|idli|paratha|poha|upma/i, 'dosa'],
  [/roll|wrap|kathi|shawarma/i, 'roll'],
  [/sandwich|toast|bread/i, 'bread'],
  [/chips|crisp|salted|nachos/i, 'chips'],
  [/noodle|ramen|pasta|munch/i, 'noodles'],
  [/chikki|peanut/i, 'chikki'],
  [/chocolate|bar\b|candy/i, 'chocolate'],
  [/jamun|dessert|sweet|gulab/i, 'dessert'],
  [/milk/i, 'milk'],
  [/banana/i, 'banana'],
  [/egg/i, 'eggs'],
  [/coffee|latte|sachet/i, 'coffee'],
  [/paneer|makhani|butter masala/i, 'paneer'],
  [/chicken|mutton|fish|curry|keema/i, 'curry'],
  [/combo|tiffin|thali/i, 'thali'],
  [/bowl|rice|pulao|rajma|curd|biryani/i, 'bowl'],
  [/lemonade|tea|drink|juice|coconut|water|soda|lassi/i, 'drink'],
  [/samosa|vada|pakora|snack|roll-up/i, 'snack'],
  [/product|instamart|grocery/i, 'grocery'],
];

export function foodKind(name: string): DishKind {
  for (const [pattern, kind] of RULES) if (pattern.test(name)) return kind;
  return 'plate';
}

function steam(x = 48): ReactNode {
  return (
    <g fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" opacity=".85">
      <path d={`M${x} 31c3-4 .5-7 0-10`} />
      <path d={`M${x + 15} 29c3-4 .5-7 0-10`} />
    </g>
  );
}

function plateBase(): ReactNode {
  return (
    <>
      <circle cx="60" cy="66" r="41" fill="#ffffff" />
      <circle cx="60" cy="66" r="33" fill="none" stroke="#eadfd2" strokeWidth="2" />
    </>
  );
}

function bowlBase(fill: string, body = '#ffffff'): ReactNode {
  return (
    <>
      {steam()}
      <ellipse cx="60" cy="54" rx="34" ry="12" fill={fill} />
      <path d="M25 54A35 13 0 0 0 95 54C95 73 82 86 60 89 38 86 25 73 25 54Z" fill={body} />
      <path d="M33 63c3 9 10 15 20 18" fill="none" stroke="#efe7dd" strokeWidth="3" strokeLinecap="round" />
      <rect x="50" y="87" width="20" height="6" rx="3" fill="#efe8de" />
    </>
  );
}

function Dish({ kind }: { kind: DishKind }) {
  switch (kind) {
    case 'dosa':
      return (
        <>
          {plateBase()}
          <circle cx="40" cy="86" r="9.5" fill="#fff" />
          <circle cx="40" cy="86" r="6.5" fill="#6f9a3d" />
          <circle cx="38.5" cy="84.5" r="2" fill="#8bb956" />
          <circle cx="55" cy="91" r="7.5" fill="#fff" />
          <circle cx="55" cy="91" r="5" fill="#d9772b" />
          <path d="M31 71 71 33 93 64Z" fill="#d4923f" />
          <path d="M35 69 70 37 89 62Z" fill="#efb55f" />
          <path d="M70 37 66 62 89 62Z" fill="#f7c97c" />
          <path d="M70 37 66 62" fill="none" stroke="#c8842f" strokeWidth="2" />
          <circle cx="57" cy="55" r="1.6" fill="#c8842f" opacity=".7" />
          <circle cx="65" cy="49" r="1.4" fill="#c8842f" opacity=".7" />
          <circle cx="75" cy="56" r="1.8" fill="#b5711f" opacity=".55" />
          <circle cx="79" cy="47" r="1.3" fill="#7f9a3a" />
          <circle cx="71" cy="52" r="1.3" fill="#7f9a3a" />
        </>
      );
    case 'roll':
      return (
        <>
          {plateBase()}
          <g transform="rotate(-34 60 64)">
            <rect x="24" y="47" width="62" height="33" rx="16" fill="#e2a955" />
            <path d="M36 51v25M48 49v29M60 49v29" stroke="#c98c3c" strokeWidth="2.4" opacity=".6" />
            <ellipse cx="86" cy="63.5" rx="10" ry="16.5" fill="#f8e7c4" />
            <ellipse cx="86" cy="63.5" rx="6.6" ry="12" fill="#e8cf9f" />
            <circle cx="85" cy="57" r="3" fill="#5c9a3f" />
            <circle cx="89" cy="63" r="2.8" fill="#d9532b" />
            <circle cx="84" cy="68" r="2.6" fill="#f0b93c" />
            <circle cx="87" cy="73" r="2.2" fill="#5c9a3f" />
          </g>
          <path d="M36 88c5-4 10-5 15-3" fill="none" stroke="#5c9a3f" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    case 'bowl':
      return (
        <>
          {bowlBase('#c14e2a')}
          <ellipse cx="45" cy="50" rx="15" ry="8.5" fill="#fff8ea" />
          <path d="M37 49h2.4M42 46h2.4M47 49h2.4M51 52h2.2M41 53h2.2" stroke="#e6d7bf" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="64" cy="54" r="3.4" fill="#7c2a15" />
          <circle cx="72" cy="51" r="2.8" fill="#8e341a" />
          <circle cx="77" cy="57" r="3" fill="#7c2a15" />
          <circle cx="68" cy="59" r="2.4" fill="#8e341a" />
          <circle cx="58" cy="46" r="1.6" fill="#7fae57" />
          <circle cx="80" cy="49" r="1.5" fill="#7fae57" />
          <path d="M25 54A35 13 0 0 0 95 54" fill="none" stroke="#efe7dd" strokeWidth="2" />
        </>
      );
    case 'paneer':
      return (
        <>
          {bowlBase('#e9782a')}
          <path d="M46 52q10-6 22 0t16-1" fill="none" stroke="#fff3e2" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="38" y="42" width="13" height="11" rx="2.5" fill="#fff4df" transform="rotate(-10 44.5 47.5)" />
          <rect x="55" y="42" width="13" height="11" rx="2.5" fill="#ffefd2" transform="rotate(8 61.5 47.5)" />
          <rect x="72" y="45" width="12" height="10" rx="2.5" fill="#fff4df" transform="rotate(-6 78 50)" />
          <rect x="52" y="52" width="12" height="10" rx="2.5" fill="#ffefd2" transform="rotate(-4 58 57)" />
          <rect x="68" y="56" width="10" height="8" rx="2" fill="#ffd65c" transform="rotate(10 73 60)" />
          <circle cx="48" cy="55" r="1.5" fill="#6d9a44" />
          <circle cx="64" cy="48" r="1.5" fill="#6d9a44" />
          <circle cx="82" cy="56" r="1.4" fill="#6d9a44" />
          <path d="M25 54A35 13 0 0 0 95 54" fill="none" stroke="#efe7dd" strokeWidth="2" />
        </>
      );
    case 'curry':
      return (
        <>
          {bowlBase('#a8461f')}
          <ellipse cx="45" cy="50" rx="11" ry="7" fill="#7c3114" />
          <ellipse cx="43" cy="48" rx="4" ry="2" fill="#a8532a" />
          <path d="M62 46c8-5 16-2 18 5 1 5-5 8-11 7-8-1-11-8-7-12Z" fill="#8a3a1a" />
          <path d="M79 55l9 3" stroke="#fff3dd" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="90" cy="56" r="2.4" fill="#fff3dd" />
          <path d="M54 53c3-2 6-1 7 1" fill="none" stroke="#e08a48" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="57" r="1.6" fill="#7fae57" />
          <circle cx="38" cy="54" r="1.4" fill="#7fae57" />
          <path d="M25 54A35 13 0 0 0 95 54" fill="none" stroke="#efe7dd" strokeWidth="2" />
        </>
      );
    case 'noodles':
      return (
        <>
          {bowlBase('#f1c04a')}
          <path d="M40 50q7-6 14 0t14 0 12 0M44 55q6-5 12 0t12 0 10 0M48 46q6-5 12 0t12 0" fill="none" stroke="#fbe08b" strokeWidth="3" strokeLinecap="round" />
          <circle cx="46" cy="52" r="1.8" fill="#5c9a3f" />
          <circle cx="70" cy="46" r="1.8" fill="#d9532b" />
          <circle cx="78" cy="54" r="1.7" fill="#5c9a3f" />
          <circle cx="62" cy="57" r="1.6" fill="#d9532b" />
          <path d="M72 20 98 49M81 17 100 40" stroke="#8b5a2b" strokeWidth="4" strokeLinecap="round" />
          <path d="M25 54A35 13 0 0 0 95 54" fill="none" stroke="#efe7dd" strokeWidth="2" />
        </>
      );
    case 'coffee':
      return (
        <>
          <g fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" opacity=".85">
            <path d="M47 33c3-4 .5-7 0-10" />
            <path d="M61 31c3-4 .5-7 0-10" />
            <path d="M75 33c3-4 .5-7 0-10" />
          </g>
          <ellipse cx="60" cy="88" rx="36" ry="10" fill="#fff" />
          <ellipse cx="60" cy="86" rx="23" ry="5.5" fill="#efe6dc" />
          <path d="M84 58c11 0 16 4 15 11-1 7-7 11-16 10" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M35 50h50l-4 27c-1 8-8 12-21 12s-20-4-21-12Z" fill="#fff" />
          <path d="M38 60c5 5 12 6 22 6s17-1 22-6" fill="none" stroke="#f3e9df" strokeWidth="2" opacity=".9" />
          <ellipse cx="60" cy="50" rx="25" ry="8" fill="#b97a4a" />
          <ellipse cx="60" cy="50" rx="20" ry="6" fill="#d9a674" />
          <path d="M52 50c5-4 11-4 16 0" fill="none" stroke="#f7e6d2" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case 'drink':
      return (
        <>
          <circle cx="60" cy="66" r="41" fill="#ffffff" opacity=".55" />
          <path d="M42 32h36l-6 58c-.7 4-4.6 6-12 6s-11.3-2-12-6Z" fill="#fff" opacity=".94" />
          <path d="M45 48h30l-4.5 42c-.5 2.6-4 4-10.5 4s-10-1.4-10.5-4Z" fill="#f2a13b" />
          <ellipse cx="60" cy="48" rx="15" ry="4.5" fill="#f7bd62" />
          <rect x="48" y="54" width="10" height="10" rx="2" fill="#fff" opacity=".45" transform="rotate(14 53 59)" />
          <rect x="63" y="61" width="9" height="9" rx="2" fill="#fff" opacity=".4" transform="rotate(-12 67 65.5)" />
          <path d="M69 15 58 62" stroke="#e4572e" strokeWidth="5" strokeLinecap="round" />
          <circle cx="38" cy="36" r="11" fill="#fde047" stroke="#fff" strokeWidth="3" />
          <path d="M38 25v22M27 36h22M30 28l16 16M46 28 30 44" stroke="#fef9c3" strokeWidth="1.6" />
        </>
      );
    case 'snack':
      return (
        <>
          {plateBase()}
          <path d="M64 72 76 42 92 72Z" fill="#d99a45" />
          <path d="M28 74Q46 38 64 74Z" fill="#eab45c" />
          <path d="M34 70Q46 48 58 70Z" fill="#f6cd84" />
          <circle cx="46" cy="58" r="1.5" fill="#c28434" />
          <circle cx="42" cy="66" r="1.4" fill="#c28434" />
          <circle cx="51" cy="64" r="1.4" fill="#c28434" />
          <circle cx="39" cy="88" r="9" fill="#fff" />
          <circle cx="39" cy="88" r="6" fill="#6f9a3d" />
          <circle cx="84" cy="87" r="8" fill="#fff" />
          <circle cx="84" cy="87" r="5" fill="#c8472b" />
        </>
      );
    case 'dessert':
      return (
        <>
          <path d="M28 56h64c0 17-13 29-32 31-19-2-32-14-32-31Z" fill="#fff" />
          <ellipse cx="60" cy="56" rx="32" ry="11" fill="#a05a25" />
          <circle cx="47" cy="51" r="12" fill="#7c3f17" />
          <circle cx="44" cy="47" r="4" fill="#a35b29" opacity=".8" />
          <circle cx="71" cy="53" r="11.5" fill="#8a481c" />
          <circle cx="68" cy="49" r="3.6" fill="#b56a35" opacity=".8" />
          <circle cx="59" cy="44" r="10.5" fill="#934e20" />
          <circle cx="56" cy="40.5" r="3.2" fill="#c1773f" opacity=".85" />
          <path d="M51 35l3-2M65 39l3-2M75 45l3 1" stroke="#9ccf6b" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M28 56A32 11 0 0 0 92 56" fill="none" stroke="#e6dbcf" strokeWidth="2.2" />
          <path d="M36 64c3 8 10 14 18 16" fill="none" stroke="#efe7dd" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'chocolate':
      return (
        <g transform="rotate(-18 60 62)">
          <rect x="16" y="41" width="88" height="42" rx="5" fill="#4a2a19" />
          <rect x="32" y="41" width="56" height="42" fill="#5f3722" />
          <path d="M32 55h56M32 69h56M46 41v42M60 41v42M74 41v42" stroke="#3d2114" strokeWidth="2" />
          <path d="M32 44h56" stroke="#8a5a3d" strokeWidth="2" opacity=".7" />
          <rect x="10" y="41" width="22" height="42" fill="#ece6dc" />
          <rect x="88" y="41" width="22" height="42" fill="#ece6dc" />
          <path d="M15 47l9 9M15 59l9 9M15 71l9 9M96 47l-9 9M96 59l-9 9M96 71l-9 9" stroke="#cec6b9" strokeWidth="2" />
        </g>
      );
    case 'thali':
      return (
        <>
          <circle cx="60" cy="62" r="45" fill="#efede8" />
          <circle cx="60" cy="62" r="45" fill="none" stroke="#d7d3ca" strokeWidth="2.5" />
          <circle cx="60" cy="62" r="37" fill="#fbfaf7" />
          <circle cx="45" cy="47" r="14" fill="#e2ac61" />
          <circle cx="45" cy="47" r="10.5" fill="#efc27f" />
          <circle cx="41" cy="44" r="1.6" fill="#b9792f" />
          <circle cx="49" cy="50" r="1.4" fill="#b9792f" />
          <circle cx="46" cy="42" r="1.2" fill="#b9792f" />
          <circle cx="76" cy="47" r="13" fill="#fff" stroke="#e5ddd2" strokeWidth="1.5" />
          <path d="M70 45h2M75 43h2M80 47h2M72 50h2M78 52h2M82 44h1.6" stroke="#e3d8c8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="46" cy="78" r="12" fill="#fff" stroke="#e5ddd2" strokeWidth="1.5" />
          <circle cx="46" cy="78" r="8.5" fill="#eeb13d" />
          <circle cx="43" cy="76" r="1.6" fill="#f7d27a" />
          <circle cx="76" cy="78" r="12" fill="#fff" stroke="#e5ddd2" strokeWidth="1.5" />
          <circle cx="76" cy="78" r="8.5" fill="#5b913f" />
          <circle cx="73" cy="76" r="2" fill="#8fbf62" />
          <circle cx="79" cy="80" r="1.8" fill="#f0c04a" />
          <ellipse cx="60" cy="63" rx="9" ry="7" fill="#f2cf8a" />
          <path d="M55 62q5-3 10 0" fill="none" stroke="#d9a85a" strokeWidth="1.4" />
        </>
      );
    case 'bread':
      return (
        <>
          <g transform="translate(32 4) rotate(9 60 64)">
            <path d="M24 52q0-14 16-14 16-6 32 4 4 4 4 12v32q0 8-8 8H32q-8 0-8-8Z" fill="#bf8239" />
            <path d="M29 54q0-11 13-11 14-5 25 3 5 3 5 10v28q0 5-5 5H34q-5 0-5-5Z" fill="#efd7a6" />
          </g>
          <g transform="rotate(-8 52 64)">
            <path d="M24 52q0-14 16-14 16-6 32 4 4 4 4 12v32q0 8-8 8H32q-8 0-8-8Z" fill="#c9883c" />
            <path d="M29 54q0-11 13-11 14-5 25 3 5 3 5 10v28q0 5-5 5H34q-5 0-5-5Z" fill="#f6e2b6" />
            <circle cx="42" cy="54" r="1.5" fill="#cbab74" />
            <circle cx="54" cy="62" r="1.5" fill="#cbab74" />
            <circle cx="64" cy="52" r="1.4" fill="#cbab74" />
            <circle cx="47" cy="74" r="1.4" fill="#cbab74" />
            <circle cx="61" cy="78" r="1.3" fill="#cbab74" />
          </g>
        </>
      );
    case 'chips':
      return (
        <>
          <path d="M36 32h48l8 62q1 6-5 6H33q-6 0-5-6Z" fill="#f59e0b" />
          <path d="M36 32l4-6h40l4 6Z" fill="#d97706" />
          <path d="M33 43h54M31 88h58" stroke="#d97706" strokeWidth="3" />
          <circle cx="60" cy="65" r="20" fill="#fff" opacity=".93" />
          <ellipse cx="52" cy="64" rx="11" ry="6.5" fill="#fbbf24" transform="rotate(-20 52 64)" />
          <ellipse cx="67" cy="68" rx="11" ry="6.5" fill="#f59e0b" transform="rotate(14 67 68)" />
          <ellipse cx="60" cy="57" rx="10" ry="6" fill="#fcd34d" transform="rotate(-4 60 57)" />
          <circle cx="57" cy="56" r="1.1" fill="#d97706" />
          <circle cx="62" cy="59" r="1.1" fill="#d97706" />
        </>
      );
    case 'milk':
      return (
        <>
          <path d="M43 34h34l-4 56c-.4 4-4.6 6-13 6s-12.6-2-13-6Z" fill="#fff" />
          <path d="M46 48h28l-3.2 42c-.4 2.6-3.8 4-10.8 4s-10.4-1.4-10.8-4Z" fill="#fbfdff" />
          <rect x="45" y="57" width="30" height="16" fill="#3b82f6" />
          <path d="M50 65h9M63 65h4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="60" cy="34" rx="17" ry="5" fill="#e8eef6" />
        </>
      );
    case 'banana':
      return (
        <>
          <path d="M38 40q4 44 50 40" fill="none" stroke="#e9b833" strokeWidth="13" strokeLinecap="round" />
          <path d="M34 30q10 44 58 38" fill="none" stroke="#f7cf54" strokeWidth="13" strokeLinecap="round" />
          <path d="M42 22q14 38 52 32" fill="none" stroke="#f2c345" strokeWidth="13" strokeLinecap="round" />
          <rect x="28" y="27" width="15" height="9" rx="3.5" fill="#7a5a2a" transform="rotate(14 35.5 31.5)" />
          <circle cx="88" cy="80" r="3" fill="#5c4520" />
          <circle cx="92" cy="68" r="3" fill="#5c4520" />
          <circle cx="94" cy="54" r="3" fill="#5c4520" />
        </>
      );
    case 'chikki':
      return (
        <>
          <g transform="rotate(-16 46 62)">
            <rect x="16" y="50" width="52" height="20" rx="5" fill="#cf964d" stroke="#b17a37" strokeWidth="2" />
            <circle cx="28" cy="60" r="3" fill="#f3d9a8" />
            <circle cx="42" cy="58" r="2.6" fill="#f3d9a8" />
            <circle cx="55" cy="61" r="2.8" fill="#f3d9a8" />
          </g>
          <g transform="rotate(10 74 68)">
            <rect x="44" y="58" width="56" height="20" rx="5" fill="#ddaa62" stroke="#b9884a" strokeWidth="2" />
            <circle cx="56" cy="68" r="3" fill="#f8e4bd" />
            <circle cx="72" cy="66" r="2.6" fill="#f8e4bd" />
            <circle cx="88" cy="69" r="2.8" fill="#f8e4bd" />
          </g>
          <circle cx="83" cy="38" r="8" fill="#e7bf85" stroke="#b9884a" strokeWidth="2" />
          <path d="M79 36q4-4 8 4" fill="none" stroke="#b9884a" strokeWidth="2" />
        </>
      );
    case 'eggs':
      return (
        <>
          <ellipse cx="60" cy="93" rx="35" ry="5" fill="#000" opacity=".07" />
          <ellipse cx="72" cy="59" rx="19" ry="25" fill="#f0e2cb" transform="rotate(14 72 59)" />
          <ellipse cx="48" cy="65" rx="21" ry="27" fill="#fff8ec" />
          <path d="M38 56q9-8 18-2" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="55" cy="74" r="1.2" fill="#e8d5b8" />
          <circle cx="44" cy="68" r="1" fill="#e8d5b8" />
          <circle cx="67" cy="60" r="1.2" fill="#d9c3a2" />
        </>
      );
    case 'grocery':
      return (
        <>
          <rect x="64" y="26" width="11" height="28" rx="5.5" fill="#e0a44a" transform="rotate(18 69.5 40)" />
          <path d="M63 45q3-15 15-13 0 13-15 13Z" fill="#5b913f" />
          <path d="M53 45q-6-12-16-8 2 10 16 8Z" fill="#6fa64a" />
          <path d="M40 48h40l-4 44H44Z" fill="#e3c08d" />
          <path d="M40 48l8-6h24l8 6Z" fill="#cf9f62" />
          <rect x="45" y="66" width="30" height="12" rx="2" fill="#fff" opacity=".7" />
          <path d="M51 72h18" stroke="#c9883c" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    case 'plate':
    default:
      return (
        <>
          <circle cx="60" cy="64" r="32" fill="#fff" />
          <circle cx="60" cy="64" r="23" fill="none" stroke="#e8dfd4" strokeWidth="2.5" />
          <path d="M17 36v16a4.5 4.5 0 0 0 9 0V36M21.5 36v50" fill="none" stroke="#6a7078" strokeWidth="3" strokeLinecap="round" />
          <path d="M103 36c-5 5-6 13-6 20 0 4 2 7 6 7v23" fill="none" stroke="#6a7078" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
  }
}

const TONES = [
  'from-[#ffe7cf] via-[#fff5ea] to-[#ffd5ad]',
  'from-[#e4f1df] via-[#f3faf0] to-[#d0e7c8]',
  'from-[#fde5df] via-[#fff4f1] to-[#f9cdc2]',
  'from-[#fff0c8] via-[#fffaeb] to-[#ffe1a0]',
  'from-[#e2ebfb] via-[#f3f7fe] to-[#cddbf7]',
];

function toneFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

/**
 * Local food illustration tile: a warm gradient backdrop and a flat SVG dish.
 * No network requests, so the PWA stays fully offline.
 */
export function FoodArt({
  name,
  size = 'md',
  className = '',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  className?: string;
}) {
  const dims =
    size === 'sm' ? 'h-11 w-11 rounded-[11px]' :
    size === 'lg' ? 'h-[104px] w-full rounded-[14px]' :
    size === 'hero' ? 'h-[156px] w-full rounded-[16px]' :
    'h-[76px] w-[84px] rounded-xl';
  return (
    <span
      className={`relative grid flex-none place-items-center overflow-hidden bg-linear-to-br ${toneFor(name)} ${dims} ${className}`}
      aria-hidden="true"
    >
      <i className="absolute -top-3 -right-2 h-9 w-9 rounded-full bg-white/40" />
      <i className="absolute -bottom-4 -left-1 h-12 w-12 rounded-full bg-white/25" />
      <svg viewBox="0 0 120 120" className="relative h-[88%] w-[88%] drop-shadow-[0_4px_6px_rgba(32,32,32,0.14)]" aria-hidden="true" focusable="false">
        <Dish kind={foodKind(name)} />
      </svg>
    </span>
  );
}
