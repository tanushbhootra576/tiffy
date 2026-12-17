import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

/**
 * Local dish glyphs for the mobile app. Same visual language as the web
 * FoodArt tile (flat shapes on a warm tile) without any emoji or network
 * requests. Dishes are matched to a glyph by keyword.
 */
type Kind = 'dosa' | 'roll' | 'bowl' | 'coffee' | 'drink' | 'snack' | 'dessert' | 'chips' | 'grocery';

function kindOf(name: string): Kind {
  const n = name.toLowerCase();
  if (/dosa|uttapam|idli|paratha|poha|upma/.test(n)) return 'dosa';
  if (/roll|wrap|kathi|shawarma|sandwich|toast|bread/.test(n)) return 'roll';
  if (/chips|crisp|salted|nachos|chikki|peanut|noodle|munch/.test(n)) return 'chips';
  if (/jamun|dessert|sweet|gulab|chocolate|bar\b|candy/.test(n)) return 'dessert';
  if (/coffee|latte/.test(n)) return 'coffee';
  if (/lemonade|tea|drink|juice|coconut|water|soda|lassi|milk/.test(n)) return 'drink';
  if (/samosa|vada|pakora|snack/.test(n)) return 'snack';
  if (/bowl|rice|pulao|rajma|curd|biryani|paneer|makhani|curry|chicken|combo|tiffin|thali/.test(n)) return 'bowl';
  return 'grocery';
}

const TONES: Array<[string, string]> = [
  ['#FFE7CF', '#FFD5AD'],
  ['#E4F1DF', '#D0E7C8'],
  ['#FDE5DF', '#F9CDC2'],
  ['#FFF0C8', '#FFE1A0'],
  ['#E2EBFB', '#CDDBF7'],
];

function toneFor(seed: string): [string, string] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

function Glyph({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'dosa':
      return (
        <G>
          <Circle cx="60" cy="66" r="41" fill="#fff" />
          <Circle cx="60" cy="66" r="33" fill="none" stroke="#eadfd2" strokeWidth="3" />
          <Path d="M31 71 71 33 93 64Z" fill="#d4923f" />
          <Path d="M35 69 70 37 89 62Z" fill="#efb55f" />
          <Path d="M70 37 66 62 89 62Z" fill="#f7c97c" />
          <Circle cx="40" cy="86" r="9" fill="#fff" />
          <Circle cx="40" cy="86" r="6" fill="#6f9a3d" />
          <Circle cx="57" cy="55" r="2" fill="#c8842f" />
          <Circle cx="75" cy="56" r="2" fill="#b5711f" />
        </G>
      );
    case 'roll':
      return (
        <G>
          <Circle cx="60" cy="66" r="41" fill="#fff" />
          <Circle cx="60" cy="66" r="33" fill="none" stroke="#eadfd2" strokeWidth="3" />
          <G transform="rotate(-34 60 64)">
            <Rect x="24" y="47" width="62" height="33" rx="16" fill="#e2a955" />
            <Ellipse cx="86" cy="63" rx="10" ry="16" fill="#f8e7c4" />
            <Circle cx="85" cy="57" r="3.4" fill="#5c9a3f" />
            <Circle cx="88" cy="65" r="3.2" fill="#d9532b" />
            <Circle cx="84" cy="71" r="2.8" fill="#f0b93c" />
          </G>
        </G>
      );
    case 'bowl':
      return (
        <G>
          <Ellipse cx="60" cy="54" rx="34" ry="12" fill="#e9782a" />
          <Path d="M25 54A35 13 0 0 0 95 54C95 73 82 86 60 89 38 86 25 73 25 54Z" fill="#fff" />
          <Rect x="38" y="43" width="14" height="11" rx="3" fill="#fff4df" />
          <Rect x="56" y="42" width="14" height="11" rx="3" fill="#ffefd2" />
          <Rect x="72" y="45" width="12" height="10" rx="3" fill="#fff4df" />
          <Circle cx="48" cy="57" r="2" fill="#6d9a44" />
          <Circle cx="65" cy="56" r="2" fill="#6d9a44" />
          <Rect x="50" y="87" width="20" height="6" rx="3" fill="#efe8de" />
        </G>
      );
    case 'coffee':
      return (
        <G>
          <Path d="M84 58c11 0 16 4 15 11-1 7-7 11-16 10" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
          <Path d="M35 50h50l-4 27c-1 8-8 12-21 12s-20-4-21-12Z" fill="#fff" />
          <Ellipse cx="60" cy="50" rx="25" ry="8" fill="#b97a4a" />
          <Ellipse cx="60" cy="50" rx="20" ry="6" fill="#d9a674" />
          <Path d="M47 33c4-5 1-9 0-13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <Path d="M63 31c4-5 1-9 0-13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </G>
      );
    case 'drink':
      return (
        <G>
          <Path d="M42 32h36l-6 58c-.7 4-4.6 6-12 6s-11.3-2-12-6Z" fill="#fff" />
          <Path d="M45 48h30l-4.5 42c-.5 2.6-4 4-10.5 4s-10-1.4-10.5-4Z" fill="#f2a13b" />
          <Ellipse cx="60" cy="48" rx="15" ry="5" fill="#f7bd62" />
          <Path d="M69 15 58 62" stroke="#e4572e" strokeWidth="5" strokeLinecap="round" />
          <Circle cx="38" cy="36" r="11" fill="#fde047" />
        </G>
      );
    case 'snack':
      return (
        <G>
          <Circle cx="60" cy="66" r="41" fill="#fff" />
          <Path d="M28 74Q46 38 64 74Z" fill="#eab45c" />
          <Path d="M34 70Q46 48 58 70Z" fill="#f6cd84" />
          <Path d="M64 72 76 42 92 72Z" fill="#d99a45" />
        </G>
      );
    case 'dessert':
      return (
        <G>
          <Path d="M28 56h64c0 17-13 29-32 31-19-2-32-14-32-31Z" fill="#fff" />
          <Ellipse cx="60" cy="56" rx="32" ry="11" fill="#a05a25" />
          <Circle cx="47" cy="51" r="12" fill="#7c3f17" />
          <Circle cx="71" cy="53" r="11" fill="#8a481c" />
          <Circle cx="59" cy="44" r="10" fill="#934e20" />
          <Path d="M51 35l3-2M65 39l3-2" stroke="#9ccf6b" strokeWidth="3" strokeLinecap="round" />
        </G>
      );
    case 'chips':
      return (
        <G>
          <Path d="M36 32h48l8 62q1 6-5 6H33q-6 0-5-6Z" fill="#f59e0b" />
          <Path d="M36 32l4-6h40l4 6Z" fill="#d97706" />
          <Circle cx="60" cy="65" r="20" fill="#fff" />
          <Ellipse cx="52" cy="64" rx="11" ry="7" fill="#fbbf24" />
          <Ellipse cx="67" cy="68" rx="11" ry="7" fill="#f59e0b" />
          <Ellipse cx="60" cy="57" rx="10" ry="6" fill="#fcd34d" />
        </G>
      );
    case 'grocery':
    default:
      return (
        <G>
          <Path d="M63 45q3-15 15-13 0 13-15 13Z" fill="#5b913f" />
          <Path d="M53 45q-6-12-16-8 2 10 16 8Z" fill="#6fa64a" />
          <Path d="M40 48h40l-4 44H44Z" fill="#e3c08d" />
          <Path d="M40 48l8-6h24l8 6Z" fill="#cf9f62" />
          <Rect x="45" y="66" width="30" height="12" rx="2" fill="#fff" opacity=".7" />
        </G>
      );
  }
}

export function FoodArt({ name, size = 46 }: { name: string; size?: number }) {
  const [from, to] = toneFor(name);
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x="0" y="0" width="120" height="120" rx="28" fill={from} />
      <Circle cx="104" cy="18" r="26" fill="#fff" opacity=".28" />
      <Circle cx="14" cy="108" r="30" fill={to} opacity=".7" />
      <Glyph kind={kindOf(name)} />
    </Svg>
  );
}
