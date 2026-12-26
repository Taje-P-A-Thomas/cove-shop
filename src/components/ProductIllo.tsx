import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Product } from '../lib/data';

/**
 * Original product pictures, drawn in code for each item (no stock photos, nothing downloaded),
 * on the product's own colours. Each is a few hundred bytes, so the shop stays fast.
 */
export function ProductIllo({ p, tint }: { p: Product; tint?: string }) {
  const [c1, c2] = p.gradient;
  const gid = `pg-${p.id}`;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 160 120"
      preserveAspectRatio="xMidYMid slice"
      accessibilityLabel={`Picture of the ${p.name}`}
    >
      <Defs>
        <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c1} />
          <Stop offset="1" stopColor={c2} />
        </LinearGradient>
      </Defs>
      <Rect width="160" height="120" fill={`url(#${gid})`} />
      <Circle cx="128" cy="14" r="46" fill="#fff" opacity={0.12} />
      <Ellipse cx="80" cy="104" rx="44" ry="6" fill="#000" opacity={0.16} />
      <G>{art(p.id, c2, tint)}</G>
    </Svg>
  );
}

const W = '#FFFFFF';
const INK = '#1B2420';

function art(id: string, deep: string, t?: string) {
  switch (id) {
    case 'linen-shirt':
      return (
        <G>
          <Path
            d="M58 22 L70 16 Q80 24 90 16 L102 22 L118 40 L106 50 L100 44 L100 100 L60 100 L60 44 L54 50 L42 40 Z"
            fill={t ?? '#F8FAF5'}
          />
          <Path d="M70 16 L80 30 L90 16" stroke={deep} strokeWidth={2} fill="none" />
          {[40, 54, 68, 82].map((y) => (
            <Circle key={y} cx="80" cy={y} r="1.8" fill={deep} />
          ))}
          <Line x1="80" y1="30" x2="80" y2="100" stroke={deep} strokeOpacity={0.35} strokeWidth={1} />
        </G>
      );
    case 'sun-dress':
      return (
        <G>
          <Path
            d="M70 16 L74 16 L76 34 L84 34 L86 16 L90 16 L92 38 Q96 44 94 48 L116 100 L44 100 L66 48 Q64 44 68 38 Z"
            fill={t ?? '#FFF1F2'}
          />
          {[
            [66, 70],
            [92, 64],
            [80, 86],
            [104, 90],
            [58, 92],
          ].map(([x, y]) => (
            <G key={`${x}${y}`}>
              <Circle cx={x} cy={y} r="5" fill={t ? '#FFF1F2' : '#E11D48'} />
              <Circle cx={x} cy={y} r="1.6" fill="#FDE047" />
            </G>
          ))}
          <Rect x="66" y="44" width="28" height="4" rx="2" fill="#BE123C" />
        </G>
      );
    case 'track-jacket':
      return (
        <G>
          <Path
            d="M56 22 L72 16 L88 16 L104 22 L120 44 L110 54 L104 48 L104 100 L56 100 L56 48 L50 54 L40 44 Z"
            fill={t ?? '#166534'}
          />
          <Path d="M56 48 L56 100 M104 48 L104 100" stroke="#FACC15" strokeWidth={4} />
          <Path d="M40 44 L56 22 M120 44 L104 22" stroke="#DC2626" strokeWidth={3} />
          <Line x1="80" y1="18" x2="80" y2="100" stroke="#FACC15" strokeWidth={2} />
          <Path d="M72 16 L80 26 L88 16" stroke="#FACC15" strokeWidth={3} fill="none" />
        </G>
      );
    case 'runner':
      return (
        <G>
          <Path
            d="M34 84 Q34 66 50 62 L72 52 Q80 48 86 56 L96 66 Q120 70 128 80 Q132 90 120 92 L40 92 Q34 92 34 84 Z"
            fill={W}
          />
          <Path d="M34 86 L130 86 L128 94 L38 94 Z" fill="#1E3A8A" />
          <Path
            d="M60 60 L70 76 M70 56 L80 72 M80 54 L88 68"
            stroke={t ?? '#1D4ED8'}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Path d="M96 66 Q104 76 124 80" stroke="#60A5FA" strokeWidth={3} fill="none" />
        </G>
      );
    case 'slides':
      return (
        <G>
          <Ellipse cx="62" cy="80" rx="18" ry="24" fill="#EDE9FE" />
          <Ellipse cx="100" cy="76" rx="18" ry="24" fill="#EDE9FE" />
          <Path d="M46 70 Q62 54 78 70 L78 80 Q62 70 46 80 Z" fill={t ?? '#6D28D9'} />
          <Path d="M84 66 Q100 50 116 66 L116 76 Q100 66 84 76 Z" fill={t ?? '#6D28D9'} />
        </G>
      );
    case 'shades':
      return (
        <G>
          <Path d="M36 50 L124 50 L122 56 L38 56 Z" fill={t ?? INK} />
          <Path d="M40 52 Q40 78 58 78 Q74 78 76 56 Z" fill={INK} />
          <Path d="M84 56 Q86 78 102 78 Q120 78 120 52 Z" fill={INK} />
          <Path d="M48 58 L60 58 M92 58 L104 58" stroke="#FDE68A" strokeWidth={2} strokeLinecap="round" opacity={0.8} />
          <Path d="M36 50 L26 46 M124 50 L134 46" stroke={t ?? INK} strokeWidth={3} strokeLinecap="round" />
        </G>
      );
    case 'tote':
      return (
        <G>
          <Path d="M60 44 Q60 22 80 22 Q100 22 100 44" stroke="#7C2D12" strokeWidth={5} fill="none" />
          <Path d="M46 44 L114 44 L106 100 L54 100 Z" fill="#FED7AA" />
          {[54, 66, 78, 90].map((y) => (
            <Line key={y} x1="48" y1={y} x2="112" y2={y} stroke="#C2410C" strokeOpacity={0.45} strokeWidth={2} />
          ))}
          {[60, 72, 84, 96].map((x) => (
            <Line key={x} x1={x} y1="44" x2={x - 2} y2="100" stroke="#C2410C" strokeOpacity={0.3} strokeWidth={2} />
          ))}
        </G>
      );
    case 'watch':
      return (
        <G>
          <Rect x="70" y="12" width="20" height="96" rx="6" fill={t ?? '#14532D'} />
          <Circle cx="80" cy="60" r="24" fill="#E5E7EB" />
          <Circle cx="80" cy="60" r="19" fill="#FFFFFF" />
          <Line x1="80" y1="60" x2="80" y2="46" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
          <Line x1="80" y1="60" x2="90" y2="64" stroke={INK} strokeWidth={2} strokeLinecap="round" />
          {[0, 90, 180, 270].map((a) => (
            <Circle
              key={a}
              cx={80 + 15 * Math.sin((a * Math.PI) / 180)}
              cy={60 - 15 * Math.cos((a * Math.PI) / 180)}
              r="1.6"
              fill="#047857"
            />
          ))}
          <Rect x="103" y="57" width="5" height="6" rx="1" fill="#D1D5DB" />
        </G>
      );
    case 'cocoa-butter':
      return (
        <G>
          <Rect x="50" y="56" width="60" height="44" rx="10" fill="#FEF3C7" />
          <Rect x="46" y="44" width="68" height="16" rx="6" fill="#78350F" />
          <Rect x="60" y="68" width="40" height="18" rx="4" fill="#B45309" opacity={0.85} />
          <Path d="M70 77 Q80 70 90 77" stroke="#FEF3C7" strokeWidth={2} fill="none" />
        </G>
      );
    case 'sunscreen':
      return (
        <G>
          <Path d="M64 28 L96 28 L100 100 L60 100 Z" fill={W} />
          <Rect x="70" y="16" width="20" height="14" rx="3" fill="#EA580C" />
          <Circle cx="80" cy="58" r="10" fill="#FACC15" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <Line
              key={a}
              x1={80 + 13 * Math.cos((a * Math.PI) / 180)}
              y1={58 + 13 * Math.sin((a * Math.PI) / 180)}
              x2={80 + 17 * Math.cos((a * Math.PI) / 180)}
              y2={58 + 17 * Math.sin((a * Math.PI) / 180)}
              stroke="#F97316"
              strokeWidth={2}
              strokeLinecap="round"
            />
          ))}
          <Rect x="68" y="80" width="24" height="8" rx="2" fill="#F97316" />
        </G>
      );
    case 'candle':
      return (
        <G>
          <Rect x="56" y="48" width="48" height="52" rx="8" fill="#ECFEFF" />
          <Rect x="56" y="64" width="48" height="16" fill="#0E7490" opacity={0.8} />
          <Line x1="80" y1="48" x2="80" y2="40" stroke={INK} strokeWidth={2} />
          <Path d="M80 22 Q72 32 76 38 Q80 42 84 38 Q88 32 80 22 Z" fill="#F59E0B" />
          <Path d="M80 28 Q77 34 79 37 Q81 38 82 35 Q83 32 80 28 Z" fill="#FEF3C7" />
        </G>
      );
    case 'hammock':
      return (
        <G>
          <Line x1="22" y1="20" x2="22" y2="104" stroke="#78350F" strokeWidth={5} />
          <Line x1="138" y1="20" x2="138" y2="104" stroke="#78350F" strokeWidth={5} />
          <Path d="M22 34 Q80 100 138 34" stroke={W} strokeWidth={3} fill="none" />
          <Path d="M34 44 Q80 96 126 44 L126 50 Q80 104 34 50 Z" fill={t ?? '#FFFBEB'} />
          {[50, 66, 82, 98, 114].map((x) => (
            <Line key={x} x1={x} y1="52" x2={x} y2="78" stroke="#15803D" strokeOpacity={0.4} strokeWidth={2} />
          ))}
        </G>
      );
    case 'mug':
      return (
        <G>
          <Rect x="34" y="50" width="40" height="44" rx="6" fill="#F5F3FF" />
          <Path d="M74 60 Q88 60 88 72 Q88 84 74 84" stroke="#F5F3FF" strokeWidth={5} fill="none" />
          <Rect x="88" y="44" width="40" height="50" rx="6" fill="#DDD6FE" />
          <Path d="M128 56 Q142 56 142 68 Q142 80 128 80" stroke="#DDD6FE" strokeWidth={5} fill="none" />
          <Path
            d="M48 40 Q44 32 50 26 M58 40 Q54 32 60 26"
            stroke={W}
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
            opacity={0.8}
          />
          <Path d="M42 66 L50 58 L58 66 L66 58" stroke="#6B21A8" strokeWidth={2} fill="none" />
          <Path d="M96 66 L104 58 L112 66 L120 58" stroke="#6B21A8" strokeWidth={2} fill="none" />
        </G>
      );
    case 'speaker':
      return (
        <G>
          <Rect x="44" y="34" width="72" height="66" rx="14" fill={t ?? '#1F2937'} />
          <Circle cx="80" cy="70" r="20" fill="#374151" />
          <Circle cx="80" cy="70" r="12" fill="#111827" />
          <Circle cx="80" cy="70" r="4" fill="#DC2626" />
          <Circle cx="60" cy="44" r="3" fill="#FCA5A5" />
          <Rect x="70" y="40" width="34" height="6" rx="3" fill="#4B5563" />
          <Path
            d="M124 54 Q132 66 124 80 M130 48 Q142 66 130 86"
            stroke={W}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            opacity={0.85}
          />
        </G>
      );
    case 'earbuds':
      return (
        <G>
          <Rect x="50" y="62" width="60" height="38" rx="18" fill={t ?? '#F8FAFC'} />
          <Line x1="52" y1="74" x2="108" y2="74" stroke="#CBD5E1" strokeWidth={2} />
          <Circle cx="80" cy="88" r="2.4" fill="#22C55E" />
          <Path d="M60 28 Q72 22 76 34 Q78 44 70 48 L68 62 L62 62 L62 46 Q54 40 60 28 Z" fill={t ?? '#F8FAFC'} />
          <Path d="M100 28 Q88 22 84 34 Q82 44 90 48 L92 62 L98 62 L98 46 Q106 40 100 28 Z" fill={t ?? '#F8FAFC'} />
          <Circle cx="68" cy="34" r="4" fill="#334155" />
          <Circle cx="92" cy="34" r="4" fill="#334155" />
        </G>
      );
    case 'powerbank':
    default:
      return (
        <G>
          <Rect x="52" y="22" width="56" height="82" rx="12" fill="#1F2937" />
          <Rect x="58" y="28" width="44" height="70" rx="8" fill="#111827" />
          <Path d="M84 40 L70 64 L80 64 L76 84 L92 58 L82 58 Z" fill="#4ADE80" />
          {[0, 1, 2, 3].map((i) => (
            <Rect key={i} x={64 + i * 9} y={90} width={6} height={3} rx={1.5} fill={i < 3 ? '#4ADE80' : '#374151'} />
          ))}
          <Rect x="74" y="18" width="12" height="5" rx="2" fill="#9CA3AF" />
        </G>
      );
  }
}
