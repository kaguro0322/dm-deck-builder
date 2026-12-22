import { DECK_ZONES, ZONE_MAP } from '../config/appConfig';
import type {
  Card,
  DeckData,
  DeckValidationWarning,
  DeckZoneKey,
} from '../types';

/**
 * ゾーン内の合計枚数を計算する
 */
export function getZoneCardCount(
  deck: DeckData,
  zone: DeckZoneKey,
): number {
  return deck.zones[zone].reduce((sum, entry) => sum + entry.count, 0);
}

/**
 * デッキ全体の合計枚数を計算する
 */
export function getTotalDeckCount(deck: DeckData): number {
  return DECK_ZONES.reduce((sum, z) => sum + getZoneCardCount(deck, z.key), 0);
}

/**
 * 超次元ゾーンにある《13番目の計画》の採用枚数を取得する
 */
export function countPlan13InHyperSpatial(
  deck: DeckData,
  cardMap: Map<string, Card>,
): number {
  let count = 0;
  for (const entry of deck.zones.hyperSpatial) {
    const card = cardMap.get(entry.cardId);
    if (card && card.name.includes('13番目の計画')) {
      count += entry.count;
    }
  }
  return count;
}

/**
 * メインデッキの標準枚数（通常40枚、《13番目の計画》採用時は +5枚/枚）を取得する
 */
export function getExpectedMainDeckCount(
  deck: DeckData,
  cardMap: Map<string, Card>,
): number {
  return 40 + countPlan13InHyperSpatial(deck, cardMap) * 5;
}

/**
 * カードの有効な採用上限を取得する
 * - ハチ公等の「4枚より多くデッキに入れることができる」カードは Infinity（上限なし）
 * - 黒ひげ危機一発等の「1枚だけ」カードは 1
 * - 殿堂（1枚）は 1、プレミアム殿堂（0枚）は 0
 * - 上記以外はゾーン標準上限（メイン/超次元: 4、GR: 2、外部: 1）
 */
export function getEffectiveCopyLimit(card: Card, zone: DeckZoneKey): number {
  if (card.hallOfFame.includes('プレミアム殿堂')) {
    return 0;
  }
  if (card.hallOfFame.includes('殿堂（1枚）')) {
    return 1;
  }
  if (card.copyLimitOverride !== null) {
    return card.copyLimitOverride;
  }
  return ZONE_MAP[zone].defaultCopyLimit;
}

/**
 * デッキのルール・殿堂チェックを行う（すべて参考警告のみ・操作やCSV出力はブロックしない）
 */
export function validateDeck(
  deck: DeckData,
  cardMap: Map<string, Card>,
): DeckValidationWarning[] {
  const warnings: DeckValidationWarning[] = [];

  // 1. ゾーン枚数チェック
  const mainCount = getZoneCardCount(deck, 'deck');
  const expectedMain = getExpectedMainDeckCount(deck, cardMap);
  const plan13Count = countPlan13InHyperSpatial(deck, cardMap);

  if (mainCount !== expectedMain) {
    const planNote =
      plan13Count > 0 ? `（《13番目の計画》×${plan13Count} 反映）` : '';
    warnings.push({
      id: 'zone_count_deck',
      kind: 'zone_count',
      severity: 'warning',
      zone: 'deck',
      message: `メインデッキが ${mainCount} 枚です（標準: ${expectedMain} 枚${planNote}）`,
    });
  }

  const hyperCount = getZoneCardCount(deck, 'hyperSpatial');
  if (hyperCount > ZONE_MAP.hyperSpatial.defaultLimit) {
    warnings.push({
      id: 'zone_count_hyper',
      kind: 'zone_count',
      severity: 'warning',
      zone: 'hyperSpatial',
      message: `超次元ゾーンが ${hyperCount} 枚です（標準上限: ${ZONE_MAP.hyperSpatial.defaultLimit} 枚）`,
    });
  }

  const grCount = getZoneCardCount(deck, 'gr');
  if (grCount > 0 && grCount !== 12) {
    warnings.push({
      id: 'zone_count_gr',
      kind: 'zone_count',
      severity: 'warning',
      zone: 'gr',
      message: `GRゾーンが ${grCount} 枚です（標準: 0 枚または 12 枚）`,
    });
  }

  const extCount = getZoneCardCount(deck, 'external');
  if (extCount > ZONE_MAP.external.defaultLimit) {
    warnings.push({
      id: 'zone_count_external',
      kind: 'zone_count',
      severity: 'warning',
      zone: 'external',
      message: `外部ゾーンが ${extCount} 枚です（標準上限: ${ZONE_MAP.external.defaultLimit} 枚）`,
    });
  }

  // 2. 全ゾーン横断での同名カード集計・殿堂チェック・所属ゾーン不一致チェック
  const totalByCardId = new Map<string, number>();
  const comboHallCards: Card[] = [];
  const seenComboIds = new Set<string>();
  let hasZeroryu = false;

  for (const zoneConfig of DECK_ZONES) {
    const zoneKey = zoneConfig.key;
    for (const entry of deck.zones[zoneKey]) {
      totalByCardId.set(
        entry.cardId,
        (totalByCardId.get(entry.cardId) ?? 0) + entry.count,
      );

      const card = cardMap.get(entry.cardId);
      if (!card) continue;

      if (zoneKey === 'external' && card.cardType.includes('零龍')) {
        hasZeroryu = true;
      }

      // 所属ゾーン不一致チェック
      if (card.belongingZone !== zoneKey) {
        warnings.push({
          id: `mismatch_${zoneKey}_${card.id}`,
          kind: 'zone_mismatch',
          severity: 'warning',
          zone: zoneKey,
          cardId: card.id,
          message: `《${card.name}》の標準ゾーンは「${card.belongingZoneLabel}」ですが、「${zoneConfig.label}」に登録されています`,
        });
      }

      // GRゾーンの同名2枚上限チェック（殿堂対象外かつ無制限カードでない場合）
      if (
        zoneKey === 'gr' &&
        card.copyLimitOverride !== Number.POSITIVE_INFINITY &&
        !card.hallOfFame.includes('殿堂') &&
        entry.count > ZONE_MAP.gr.defaultCopyLimit
      ) {
        warnings.push({
          id: `copy_gr_${card.id}`,
          kind: 'copy_limit',
          severity: 'warning',
          zone: 'gr',
          cardId: card.id,
          message: `GRカード《${card.name}》が ${entry.count} 枚採用されています（GR標準上限: 2 枚）`,
        });
      }
    }
  }

  // 全ゾーン合算での殿堂・枚数上限チェック
  for (const [cardId, totalCount] of totalByCardId.entries()) {
    const card = cardMap.get(cardId);
    if (!card) continue;

    if (card.hallOfFame.includes('プレミアム殿堂')) {
      warnings.push({
        id: `hof_prem_${card.id}`,
        kind: 'hall_of_fame',
        severity: 'warning',
        cardId: card.id,
        message: `プレミアム殿堂（0枚）《${card.name}》が ${totalCount} 枚含まれています`,
      });
      continue;
    }

    if (card.hallOfFame.includes('殿堂（1枚）')) {
      if (totalCount > 1) {
        warnings.push({
          id: `hof_single_${card.id}`,
          kind: 'hall_of_fame',
          severity: 'warning',
          cardId: card.id,
          message: `殿堂（1枚）《${card.name}》が ${totalCount} 枚含まれています`,
        });
      }
      continue;
    }

    if (card.hallOfFame.includes('コンビ殿堂') && !seenComboIds.has(card.id)) {
      seenComboIds.add(card.id);
      comboHallCards.push(card);
    }

    // 4枚超採用可能カード（ハチ公等）は警告を出さない！
    if (card.copyLimitOverride === Number.POSITIVE_INFINITY) {
      continue;
    }

    // 1枚制限テキスト持ちカード（黒ひげ危機一発等）
    if (card.copyLimitOverride === 1 && totalCount > 1) {
      warnings.push({
        id: `copy_single_${card.id}`,
        kind: 'copy_limit',
        severity: 'warning',
        cardId: card.id,
        message: `1枚制限カード《${card.name}》が ${totalCount} 枚含まれています`,
      });
      continue;
    }

    // 通常の同名4枚上限チェック（GRは上で2枚チェック済みだが、他ゾーンと合算して5枚以上もチェック）
    if (totalCount > 4) {
      warnings.push({
        id: `copy_limit_${card.id}`,
        kind: 'copy_limit',
        severity: 'warning',
        cardId: card.id,
        message: `《${card.name}》が ${totalCount} 枚含まれています（通常上限: 4 枚）`,
      });
    }
  }

  if (comboHallCards.length >= 2) {
    warnings.push({
      id: 'hof_combo',
      kind: 'hall_of_fame',
      severity: 'warning',
      message: `コンビ殿堂のカードが同時に採用されています: ${comboHallCards.map((c) => `《${c.name}》`).join(' ＋ ')}`,
    });
  }

  // 零龍の親切インフォメーション（シミュレーター連携仕様）
  if (hasZeroryu && extCount === 1) {
    warnings.push({
      id: 'info_zeroryu',
      kind: 'info',
      severity: 'info',
      zone: 'external',
      message:
        '《零龍》は外部ゾーン1枚登録のままで、対戦シミュレーター読み込み時に残り4枚の星雲が自動セット展開されます。',
    });
  }

  return warnings;
}
