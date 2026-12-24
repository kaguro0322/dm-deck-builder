import type { Card, CardSearchFilter } from '../types';
import {
  normalizeCardCode,
  normalizeCompactText,
  normalizeSearchText,
} from './normalize';

/**
 * 初期（全未指定）の検索条件を生成する
 */
export function createEmptyFilter(): CardSearchFilter {
  return {
    query: '',
    effectQuery: '',
    keywords: [],
    raceQuery: '',
    cardTypes: [],
    rarities: [],
    hallOfFame: '',
    setName: '',
    minCost: '',
    maxCost: '',
    minPower: '',
    maxPower: '',
    includeCivs: [],
    civMatchMode: 'or',
    multicolorMode: 'all',
    excludeCivs: [],
    sortKey: 'code_desc',
  };
}

/**
 * アクティブな絞り込み条件の個数をカウントする（UIバッジ表示用）
 */
export function countActiveFilters(filter: CardSearchFilter): number {
  let count = 0;
  if (filter.query.trim()) count++;
  if (filter.effectQuery.trim()) count++;
  if (filter.keywords.length > 0) count++;
  if (filter.raceQuery.trim()) count++;
  if (filter.cardTypes.length > 0) count++;
  if (filter.rarities.length > 0) count++;
  if (filter.hallOfFame) count++;
  if (filter.setName) count++;
  if (filter.minCost !== '' || filter.maxCost !== '') count++;
  if (filter.minPower !== '' || filter.maxPower !== '') count++;
  if (filter.includeCivs.length > 0) count++;
  if (filter.multicolorMode !== 'all') count++;
  if (filter.excludeCivs.length > 0) count++;
  return count;
}

/**
 * 高速カード検索・ソートエンジン（11,956件超に対して数msで応答）
 */
export function searchCards(cards: Card[], filter: CardSearchFilter): Card[] {
  const queryTokens = filter.query
    .trim()
    .split(/[\s\u3000]+/)
    .filter(Boolean)
    .map((t) => ({
      norm: normalizeSearchText(t),
      compact: normalizeCompactText(t),
      code: normalizeCardCode(t),
    }));

  const effectTokens = filter.effectQuery
    .trim()
    .split(/[\s\u3000]+/)
    .filter(Boolean)
    .map((t) => normalizeSearchText(t));

  const raceTokens = filter.raceQuery
    .trim()
    .split(/[\s\u3000]+/)
    .filter(Boolean)
    .map((t) => normalizeSearchText(t));

  const keywordTokens = filter.keywords.map((k) => normalizeSearchText(k));
  const cardTypeSet =
    filter.cardTypes.length > 0 ? new Set(filter.cardTypes) : null;
  const raritySet =
    filter.rarities.length > 0 ? new Set(filter.rarities) : null;

  const minCost =
    filter.minCost.trim() !== '' ? Number(filter.minCost.trim()) : null;
  const maxCost =
    filter.maxCost.trim() !== '' ? Number(filter.maxCost.trim()) : null;
  const hasCostFilter =
    (minCost !== null && !Number.isNaN(minCost)) ||
    (maxCost !== null && !Number.isNaN(maxCost));

  const minPower =
    filter.minPower.trim() !== '' ? Number(filter.minPower.trim()) : null;
  const maxPower =
    filter.maxPower.trim() !== '' ? Number(filter.maxPower.trim()) : null;
  const hasPowerFilter =
    (minPower !== null && !Number.isNaN(minPower)) ||
    (maxPower !== null && !Number.isNaN(maxPower));

  const includeCivs = filter.includeCivs;
  const excludeCivs = filter.excludeCivs;

  const result: Card[] = [];

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const s = card._search;

    // 1. フリーワード（カード名 / よみ / 識別コード / 未知拡張フィールド）
    if (queryTokens.length > 0) {
      let matched = true;
      for (const tok of queryTokens) {
        const hit =
          s.nameNorm.includes(tok.norm) ||
          (tok.compact !== '' && s.nameCompact.includes(tok.compact)) ||
          s.yomiNorm.includes(tok.norm) ||
          (tok.compact !== '' && s.yomiCompact.includes(tok.compact)) ||
          s.idLower === tok.code ||
          (tok.code.length >= 3 && s.idLower.includes(tok.code)) ||
          (s.extraNorm !== '' && s.extraNorm.includes(tok.norm));
        if (!hit) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;
    }

    // 2. 効果テキスト（カード効果 + 検索用キーワード効果）
    if (effectTokens.length > 0) {
      let matched = true;
      for (const tok of effectTokens) {
        if (!s.effectNorm.includes(tok)) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;
    }

    // 3. 検索用キーワード（複数選択時はすべて含む AND）
    if (keywordTokens.length > 0) {
      let matched = true;
      for (const kw of keywordTokens) {
        if (!s.keywordsNorm.includes(kw)) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;
    }

    // 4. 種族（部分一致）
    if (raceTokens.length > 0) {
      let matched = true;
      for (const tok of raceTokens) {
        if (!s.raceNorm.includes(tok)) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;
    }

    // 5. カード種別 / レアリティ / 殿堂区分 / 収録弾
    if (cardTypeSet && !cardTypeSet.has(card.cardType)) continue;
    if (raritySet && !raritySet.has(card.rarity)) continue;
    if (filter.hallOfFame && card.hallOfFame !== filter.hallOfFame) continue;
    if (filter.setName && card.setName !== filter.setName) continue;

    // 6. コスト範囲（ツインパクト等の複数コストは上面・下面どちらか範囲内ならヒット）
    if (hasCostFilter) {
      if (card.costs.length === 0) continue;
      const inRange = card.costs.some((c) => {
        if (minCost !== null && !Number.isNaN(minCost) && c < minCost) {
          return false;
        }
        if (maxCost !== null && !Number.isNaN(maxCost) && c > maxCost) {
          return false;
        }
        return true;
      });
      if (!inRange) continue;
    }

    // 7. パワー範囲（第1面〜第4面・ハイパーモードのいずれかが範囲内ならヒット。∞・マイナス値対応）
    if (hasPowerFilter) {
      if (card.allPowerNumerics.length === 0) continue;
      const powerInRange = card.allPowerNumerics.some((p) => {
        if (minPower !== null && !Number.isNaN(minPower) && p < minPower) {
          return false;
        }
        if (maxPower !== null && !Number.isNaN(maxPower) && p > maxPower) {
          return false;
        }
        return true;
      });
      if (!powerInRange) continue;
    }

    // 8. 多色モード
    if (filter.multicolorMode === 'multi' && !card.isMulticolor) continue;
    if (filter.multicolorMode === 'mono' && card.isMulticolor) continue;

    // 9. 文明（含む）
    if (includeCivs.length > 0) {
      if (filter.civMatchMode === 'or') {
        const hit = includeCivs.some((c) => card.civilizations.includes(c));
        if (!hit) continue;
      } else if (filter.civMatchMode === 'and') {
        const hit = includeCivs.every((c) => card.civilizations.includes(c));
        if (!hit) continue;
      } else {
        // exact: 選択した文明と完全一致
        if (card.civilizations.length !== includeCivs.length) continue;
        const hit = includeCivs.every((c) => card.civilizations.includes(c));
        if (!hit) continue;
      }
    }

    // 10. 文明（除外：指定文明を1つでも含む多色カードも除外）
    if (excludeCivs.length > 0) {
      const hasExcluded = excludeCivs.some((c) =>
        card.civilizations.includes(c),
      );
      if (hasExcluded) continue;
    }

    result.push(card);
  }

  // ソート処理
  switch (filter.sortKey) {
    case 'code_asc':
      result.sort((a, b) => a._search.orderIndex - b._search.orderIndex);
      break;
    case 'code_desc':
      result.sort((a, b) => b._search.orderIndex - a._search.orderIndex);
      break;
    case 'cost_asc':
      result.sort((a, b) => {
        const ac = a.primaryCost ?? Number.POSITIVE_INFINITY;
        const bc = b.primaryCost ?? Number.POSITIVE_INFINITY;
        if (ac !== bc) return ac - bc;
        return a._search.orderIndex - b._search.orderIndex;
      });
      break;
    case 'cost_desc':
      result.sort((a, b) => {
        const ac = a.primaryCost ?? Number.NEGATIVE_INFINITY;
        const bc = b.primaryCost ?? Number.NEGATIVE_INFINITY;
        if (ac !== bc) return bc - ac;
        return b._search.orderIndex - a._search.orderIndex;
      });
      break;
    case 'power_desc':
      result.sort((a, b) => {
        const ap = a.powerNumeric ?? Number.NEGATIVE_INFINITY;
        const bp = b.powerNumeric ?? Number.NEGATIVE_INFINITY;
        if (ap !== bp) return bp - ap;
        return b._search.orderIndex - a._search.orderIndex;
      });
      break;
    case 'power_asc':
      result.sort((a, b) => {
        const ap = a.powerNumeric ?? Number.POSITIVE_INFINITY;
        const bp = b.powerNumeric ?? Number.POSITIVE_INFINITY;
        if (ap !== bp) return ap - bp;
        return a._search.orderIndex - b._search.orderIndex;
      });
      break;
    case 'yomi_asc':
      result.sort((a, b) =>
        (a.yomi || a.name).localeCompare(b.yomi || b.name, 'ja'),
      );
      break;
  }

  return result;
}
