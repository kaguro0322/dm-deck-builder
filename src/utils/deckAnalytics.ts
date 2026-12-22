import { CIVILIZATIONS } from '../config/appConfig';
import type { Card, CivilizationKey, DeckData } from '../types';

export type ManaCurveMode = 'primary' | 'all_faces';

export interface ManaCurveBucket {
  label: string;
  costKey: number;
  total: number;
  byCiv: Record<CivilizationKey | '多色', number>;
}

export interface DeckAnalytics {
  mainCount: number;
  civCounts: Record<CivilizationKey, number>;
  multicolorCount: number;
  monoCount: number;
  manaCurve: ManaCurveBucket[];
  maxManaBucketTotal: number;
  averageCost: number | null;
  typeBreakdown: { label: string; count: number }[];
  shieldTriggerCount: number;
  guardStrikeCount: number;
}

const BUCKET_KEYS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/**
 * メインデッキの文明バランス・コスト別文明別マナカーブ・種別・受け札枚数を集計する
 */
export function computeDeckAnalytics(
  deck: DeckData,
  cardMap: Map<string, Card>,
  manaCurveMode: ManaCurveMode = 'primary',
): DeckAnalytics {
  const civCounts: Record<CivilizationKey, number> = {
    光: 0,
    水: 0,
    闇: 0,
    火: 0,
    自然: 0,
    ゼロ: 0,
  };
  let mainCount = 0;
  let multicolorCount = 0;
  let monoCount = 0;
  let costSum = 0;
  let costCount = 0;
  let shieldTriggerCount = 0;
  let guardStrikeCount = 0;

  const bucketMap = new Map<number, ManaCurveBucket>();
  for (const k of BUCKET_KEYS) {
    bucketMap.set(k, {
      label: k === 10 ? '10+' : String(k),
      costKey: k,
      total: 0,
      byCiv: {
        光: 0,
        水: 0,
        闇: 0,
        火: 0,
        自然: 0,
        ゼロ: 0,
        多色: 0,
      },
    });
  }

  const typeCounts = new Map<string, number>();

  for (const entry of deck.zones.deck) {
    const card = cardMap.get(entry.cardId);
    if (!card) continue;

    mainCount += entry.count;

    // 文明別枚数（多色カードは含まれる各文明すべてに加算：現行スプシ準拠）
    for (const civ of CIVILIZATIONS) {
      if (card.civilizations.includes(civ.key)) {
        civCounts[civ.key] += entry.count;
      }
    }
    if (card.isMulticolor) {
      multicolorCount += entry.count;
    } else {
      monoCount += entry.count;
    }

    // コスト別・文明別マナカーブ（多色は「多色」シリーズ、単色は該当文明へ計上：現行スプシ準拠）
    const seriesKey: CivilizationKey | '多色' = card.isMulticolor
      ? '多色'
      : (card.civilizations[0] ?? 'ゼロ');

    const targetCosts =
      manaCurveMode === 'all_faces'
        ? Array.from(new Set(card.costs))
        : card.primaryCost !== null
          ? [card.primaryCost]
          : [];

    for (const rawCost of targetCosts) {
      const clamped = rawCost <= 0 ? 0 : rawCost >= 10 ? 10 : rawCost;
      const bucket = bucketMap.get(clamped);
      if (bucket) {
        bucket.total += entry.count;
        bucket.byCiv[seriesKey] += entry.count;
      }
    }

    if (card.primaryCost !== null) {
      costSum += card.primaryCost * entry.count;
      costCount += entry.count;
    }

    // 種別グルーピング（分かりやすく大分類＋詳細）
    const simpleType = simplifyCardType(card.cardType);
    typeCounts.set(simpleType, (typeCounts.get(simpleType) ?? 0) + entry.count);

    // 受け札（S・トリガー / G・ストライク）集計
    if (
      card.keywords.some((k) => k.includes('S・トリガー')) ||
      card.effect.includes('S・トリガー') ||
      card.effect.includes('S(シールド)・トリガー')
    ) {
      shieldTriggerCount += entry.count;
    }
    if (
      card.keywords.some((k) => k.includes('G・ストライク')) ||
      card.effect.includes('G・ストライク')
    ) {
      guardStrikeCount += entry.count;
    }
  }

  const manaCurve = BUCKET_KEYS.map((k) => bucketMap.get(k)!);
  // 0コストが0枚ならグラフを見やすくするため 1〜10+ を優先表示（0コスト採用時は0も表示）
  const visibleCurve =
    manaCurve[0].total > 0 ? manaCurve : manaCurve.slice(1);
  const maxManaBucketTotal = Math.max(
    1,
    ...visibleCurve.map((b) => b.total),
  );

  const typeBreakdown = Array.from(typeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count }));

  return {
    mainCount,
    civCounts,
    multicolorCount,
    monoCount,
    manaCurve: visibleCurve,
    maxManaBucketTotal,
    averageCost: costCount > 0 ? Math.round((costSum / costCount) * 100) / 100 : null,
    typeBreakdown,
    shieldTriggerCount,
    guardStrikeCount,
  };
}

function simplifyCardType(rawType: string): string {
  if (rawType === 'ツインパクト') return 'ツインパクト';
  if (rawType.includes('タマシード')) return 'タマシード';
  if (rawType.includes('フィールド')) return 'フィールド';
  if (rawType.includes('呪文') && !rawType.includes('クリーチャー')) return '呪文';
  if (rawType.includes('クリーチャー')) return 'クリーチャー';
  if (rawType.includes('クロスギア')) return 'クロスギア';
  if (rawType.includes('城')) return '城';
  if (rawType.includes('オーラ')) return 'オーラ';
  return rawType || 'その他';
}
