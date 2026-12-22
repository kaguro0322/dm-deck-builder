import { useMemo } from 'react';
import {
  parseCardEffectSections,
  splitReminderSegments,
} from '../utils/effectFormatter';

interface FormattedCardEffectProps {
  effect: string;
  emptyText?: string;
  compact?: boolean;
  className?: string;
}

/**
 * デュエル・マスターズのカード効果を読みやすく構造化表示するコンポーネント。
 * - 複数面カード（ツインパクト・サイキック・ハイパーモード等）を面見出しで分離
 * - 能力ブロックごとに改行＆段落余白を付与
 * - 選択肢（▶ / ►）をインデント付きで強調表示
 * - 注釈（リマインダーテキスト）を落ち着いた色で区別表示
 */
export function FormattedCardEffect({
  effect,
  emptyText = '（効果テキストなし）',
  compact = false,
  className = '',
}: FormattedCardEffectProps) {
  const sections = useMemo(() => parseCardEffectSections(effect), [effect]);

  if (sections.length === 0) {
    return (
      <p className={`text-xs text-slate-500 dark:text-slate-400 ${className}`}>
        {emptyText}
      </p>
    );
  }

  return (
    <div
      className={`${compact ? 'space-y-1.5 text-[11px]' : 'space-y-2.5 text-xs'} leading-relaxed text-slate-800 dark:text-slate-200 ${className}`}
    >
      {sections.map((section, secIdx) => (
        <div
          key={`${section.label ?? 'face'}-${secIdx}`}
          className={
            sections.length > 1 && secIdx > 0
              ? 'border-t border-slate-200 pt-2.5 dark:border-slate-800'
              : ''
          }
        >
          {section.label && (
            <div className="mb-1.5 inline-flex items-center rounded-md bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-500/25 dark:text-indigo-300">
              {section.label}
            </div>
          )}

          <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
            {section.lines.map((line, lineIdx) => {
              if (line.kind === 'choice') {
                const body = line.text.replace(/^[▶►]\s*/, '');
                const segments = splitReminderSegments(body);
                return (
                  <div
                    key={lineIdx}
                    className="ml-2 flex items-start gap-1.5 rounded-md border-l-2 border-indigo-400/70 bg-indigo-500/5 py-1 pr-2 pl-2 dark:border-indigo-500/60 dark:bg-indigo-500/10"
                  >
                    <span className="mt-0.5 shrink-0 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                      ▶
                    </span>
                    <span className="min-w-0 flex-1 break-words">
                      {segments.map((seg, segIdx) =>
                        seg.isReminder ? (
                          <span
                            key={segIdx}
                            className="text-[11px] text-slate-500 dark:text-slate-400"
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={segIdx}>{seg.text}</span>
                        ),
                      )}
                    </span>
                  </div>
                );
              }

              const segments = splitReminderSegments(line.text);
              return (
                <div key={lineIdx} className="flex items-start gap-1.5">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-xs bg-indigo-500/75 dark:bg-indigo-400/80"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 break-words">
                    {segments.map((seg, segIdx) =>
                      seg.isReminder ? (
                        <span
                          key={segIdx}
                          className="text-[11px] text-slate-500 dark:text-slate-400"
                        >
                          {seg.text}
                        </span>
                      ) : (
                        <span key={segIdx}>{seg.text}</span>
                      ),
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
