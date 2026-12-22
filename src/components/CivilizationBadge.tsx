import { CIVILIZATIONS } from '../config/appConfig';
import type { CivilizationKey } from '../types';

const CIV_INFO_MAP = new Map(CIVILIZATIONS.map((c) => [c.key, c]));

/**
 * カードの文明配列からグラデーション背景CSSを生成する
 */
export function buildCivGradient(civs: CivilizationKey[]): string {
  if (civs.length === 0) return '#64748b';
  if (civs.length === 1) {
    return CIV_INFO_MAP.get(civs[0])?.hex ?? '#64748b';
  }
  const stops = civs.map((c, idx) => {
    const hex = CIV_INFO_MAP.get(c)?.hex ?? '#64748b';
    const start = Math.round((idx / civs.length) * 100);
    const end = Math.round(((idx + 1) / civs.length) * 100);
    return `${hex} ${start}%, ${hex} ${end}%`;
  });
  return `linear-gradient(135deg, ${stops.join(', ')})`;
}

interface CivilizationDotsProps {
  civilizations: CivilizationKey[];
  size?: 'xs' | 'sm' | 'md';
}

/**
 * 文明カラーを丸ドットで並べて表示するバッジ
 */
export function CivilizationDots({
  civilizations,
  size = 'sm',
}: CivilizationDotsProps) {
  const dim =
    size === 'xs' ? 'w-2 h-2' : size === 'sm' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5';

  if (civilizations.length === 0) {
    return (
      <span
        className={`inline-block rounded-full bg-slate-400 ${dim}`}
        title="ゼロ"
      />
    );
  }

  return (
    <span className="inline-flex items-center gap-0.5">
      {civilizations.map((civ) => {
        const info = CIV_INFO_MAP.get(civ);
        return (
          <span
            key={civ}
            className={`inline-block rounded-full ring-1 ring-black/25 dark:ring-white/25 ${dim}`}
            style={{ backgroundColor: info?.hex ?? '#94a3b8' }}
            title={civ}
          />
        );
      })}
    </span>
  );
}

interface CivilizationPillsProps {
  civilizations: CivilizationKey[];
}

/**
 * 文明ラベル付きピル表示（詳細モーダル用）
 */
export function CivilizationPills({ civilizations }: CivilizationPillsProps) {
  if (civilizations.length === 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-500/20 px-2 py-0.5 text-xs font-medium text-slate-300">
        ゼロ
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {civilizations.map((civ) => {
        const info = CIV_INFO_MAP.get(civ);
        return (
          <span
            key={civ}
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold shadow-xs ${info?.bgClass ?? 'bg-slate-500'} ${info?.textClass ?? 'text-white'}`}
          >
            {civ}
          </span>
        );
      })}
    </span>
  );
}
