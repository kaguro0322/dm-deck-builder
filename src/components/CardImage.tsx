import { useEffect, useState } from 'react';
import type { Card } from '../types';
import { buildCivGradient, CivilizationDots } from './CivilizationBadge';

interface CardImageProps {
  card: Card;
  /** 第1面のカスタム画像URL（任意） */
  customImageUrl?: string;
  /** 表示する面のインデックス（0始まり。省略時は第1面） */
  faceIndex?: number;
  /** 画像のフィット方式（一覧サムネイルは cover、詳細表示は contain 推奨） */
  fit?: 'cover' | 'contain';
  className?: string;
  eager?: boolean;
  compactFallback?: boolean;
}

/**
 * カード画像表示コンポーネント
 * - 複数面（第1〜4面・合体後）の画像切替に対応
 * - referrerPolicy="no-referrer" で公式・外部画像サーバーからの読み込み安定性を確保
 * - 読み込み失敗・URL空欄時は文明グラデーションのフォールバックカードUIを自動表示
 */
export function CardImage({
  card,
  customImageUrl,
  faceIndex = 0,
  fit = 'cover',
  className = '',
  eager = false,
  compactFallback = false,
}: CardImageProps) {
  const face = card.faces[faceIndex] ?? card.faces[0];
  const src =
    faceIndex === 0 && customImageUrl?.trim()
      ? customImageUrl.trim()
      : face?.imageUrl || card.imageUrl;
  const displayName = face?.name || card.name;
  const displayPower = face?.powerRaw || card.powerRaw;

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden rounded-lg border border-white/20 p-2 text-white shadow-inner ${className}`}
        style={{ background: buildCivGradient(card.civilizations) }}
      >
        <div className="absolute inset-0 bg-slate-950/55" />
        <div className="relative z-10 flex items-center justify-between gap-1">
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-bold">
            {card.costRaw || '-'}
          </span>
          <CivilizationDots civilizations={card.civilizations} size="xs" />
        </div>
        <div
          className={`relative z-10 font-bold leading-tight text-white drop-shadow ${
            compactFallback ? 'line-clamp-2 text-[10px]' : 'line-clamp-3 text-xs'
          }`}
        >
          {displayName}
        </div>
        {!compactFallback && (
          <div className="relative z-10 flex items-center justify-between text-[10px] text-slate-200/90">
            <span className="truncate">{card.cardType}</span>
            {displayPower && <span className="font-mono">{displayPower}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={displayName}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`block select-none ${fit === 'contain' ? 'object-contain' : 'object-cover'} ${className}`}
    />
  );
}
