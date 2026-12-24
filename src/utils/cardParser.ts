import { COPY_LIMIT_RULES, ZONE_MAP } from '../config/appConfig';
import {
  CARD_COLUMN_ALIASES,
  KNOWN_STANDARD_HEADERS,
  MASTER_SHEET_HEADERS,
} from '../config/cardSchema';
import type {
  Card,
  CardFaceInfo,
  CardFaceSize,
  DeckZoneKey,
  MasterOptions,
  ZoneLabel,
} from '../types';
import { parseCsvText } from './csv';
import {
  formatPowerDisplay,
  normalizeCardCode,
  normalizeCompactText,
  normalizeSearchText,
  parseCivilizations,
  parseCostValues,
  parsePowerValue,
  splitSlashList,
} from './normalize';

/**
 * カード種別または明示的な所属ゾーン列から所属ゾーンを推定する
 * （対戦シミュレーター cardLoader.ts の normalizeBelongingZone と同等仕様）
 */
export function resolveBelongingZone(
  rawBelongingZone: string,
  cardType: string,
): { key: DeckZoneKey; label: ZoneLabel } {
  const trimmed = rawBelongingZone.trim();
  if (trimmed === '超次元ゾーン') {
    return { key: 'hyperSpatial', label: '超次元ゾーン' };
  }
  if (trimmed === 'GRゾーン') {
    return { key: 'gr', label: 'GRゾーン' };
  }
  if (trimmed === '外部ゾーン') {
    return { key: 'external', label: '外部ゾーン' };
  }
  if (trimmed === 'メインデッキ') {
    return { key: 'deck', label: 'メインデッキ' };
  }

  // カード種別からのフォールバック判定
  if (cardType.includes('GR')) {
    return { key: 'gr', label: 'GRゾーン' };
  }
  if (
    cardType.includes('サイキック') ||
    cardType.includes('ドラグハート') ||
    cardType.includes('デュエルメイト')
  ) {
    return { key: 'hyperSpatial', label: '超次元ゾーン' };
  }
  if (cardType.includes('最終禁断') || cardType.includes('零龍')) {
    return { key: 'external', label: '外部ゾーン' };
  }
  return { key: 'deck', label: 'メインデッキ' };
}

/**
 * カード効果テキストおよび手動設定から採用上限の例外（ハチ公等の4枚超カード・1枚制限カード）を判定する
 */
export function detectCopyLimitOverride(
  cardId: string,
  effect: string,
): number | null {
  const manual = COPY_LIMIT_RULES.manualLimitOverrides[cardId];
  if (typeof manual === 'number') {
    return manual;
  }

  for (const pattern of COPY_LIMIT_RULES.unlimitedPatterns) {
    if (pattern.test(effect)) {
      return Number.POSITIVE_INFINITY;
    }
  }

  for (const pattern of COPY_LIMIT_RULES.singleOnlyPatterns) {
    if (pattern.test(effect)) {
      return 1;
    }
  }

  return null;
}

/**
 * ヘッダー行から各標準フィールドの列インデックスを解決する
 */
function buildHeaderIndexMap(headers: string[]) {
  const findIndex = (aliases: readonly string[]): number => {
    for (const alias of aliases) {
      const idx = headers.indexOf(alias);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  return {
    name: findIndex(CARD_COLUMN_ALIASES.name),
    cardType: findIndex(CARD_COLUMN_ALIASES.cardType),
    civilization: findIndex(CARD_COLUMN_ALIASES.civilization),
    cost: findIndex(CARD_COLUMN_ALIASES.cost),
    race: findIndex(CARD_COLUMN_ALIASES.race),
    power: findIndex(CARD_COLUMN_ALIASES.power),
    effect: findIndex(CARD_COLUMN_ALIASES.effect),
    keywords: findIndex(CARD_COLUMN_ALIASES.keywords),
    setName: findIndex(CARD_COLUMN_ALIASES.setName),
    rarity: findIndex(CARD_COLUMN_ALIASES.rarity),
    hallOfFame: findIndex(CARD_COLUMN_ALIASES.hallOfFame),
    id: findIndex(CARD_COLUMN_ALIASES.id),
    imageUrl: findIndex(CARD_COLUMN_ALIASES.imageUrl),
    yomi: findIndex(CARD_COLUMN_ALIASES.yomi),
    face2ImageUrl: findIndex(CARD_COLUMN_ALIASES.face2ImageUrl),
    face3ImageUrl: findIndex(CARD_COLUMN_ALIASES.face3ImageUrl),
    face4ImageUrl: findIndex(CARD_COLUMN_ALIASES.face4ImageUrl),
    faceSize: findIndex(CARD_COLUMN_ALIASES.faceSize),
    face2Power: findIndex(CARD_COLUMN_ALIASES.face2Power),
    face3Power: findIndex(CARD_COLUMN_ALIASES.face3Power),
    face4Power: findIndex(CARD_COLUMN_ALIASES.face4Power),
    belongingZone: findIndex(CARD_COLUMN_ALIASES.belongingZone),
  };
}

/**
 * 面サイズ文字列（例: "normal/wide/tall"）を配列へ分解する
 */
function parseFaceSizes(raw: string): CardFaceSize[] {
  if (!raw) return [];
  return raw
    .split('/')
    .map((s) => s.trim().toLowerCase())
    .map((s): CardFaceSize => {
      if (s === 'wide') return 'wide';
      if (s === 'tall') return 'tall';
      return 'normal';
    });
}

/**
 * カードの2〜4面画像・合体後画像・ハイパーモードパワー等を統合した CardFaceInfo[] を構築する
 */
function buildCardFacesInfo(params: {
  name: string;
  cardType: string;
  race: string;
  effect: string;
  imageUrl: string;
  powerRaw: string;
  face2ImageUrl: string;
  face3ImageUrl: string;
  face4ImageUrl: string;
  faceSizeRaw: string;
  face2Power: string;
  face3Power: string;
  face4Power: string;
}): {
  faces: CardFaceInfo[];
  hasMultiFaceImages: boolean;
  hasMultiFacePower: boolean;
  allPowerNumerics: number[];
} {
  const {
    name,
    cardType,
    race,
    effect,
    imageUrl,
    powerRaw,
    face2ImageUrl,
    face3ImageUrl,
    face4ImageUrl,
    faceSizeRaw,
    face2Power,
    face3Power,
    face4Power,
  } = params;

  const faceSizes = parseFaceSizes(faceSizeRaw);
  const nameParts = name
    .split(' / ')
    .map((s) => s.trim())
    .filter(Boolean);

  const extraImages = [face2ImageUrl, face3ImageUrl, face4ImageUrl];
  const extraPowers = [face2Power, face3Power, face4Power];

  // 第2〜4面で有効な画像またはパワーが何面目まで存在するか判定
  let maxExtraIndex = -1;
  for (let i = 0; i < 3; i++) {
    if (extraImages[i] || extraPowers[i]) {
      maxExtraIndex = i;
    }
  }

  const hasMultiFaceImages = extraImages.some(Boolean);
  const hasMultiFacePower = extraPowers.some(Boolean);

  // ハイパーモード持ち判定（第2面画像なし・第2面パワーあり・単一カード名）
  const isHyperModeCard =
    !hasMultiFaceImages &&
    Boolean(face2Power) &&
    (race.includes('超化獣') ||
      effect.includes('ハイパーモード') ||
      effect.includes('ハイパー化') ||
      effect.includes('Zラッシュ') ||
      nameParts.length === 1);

  const p1Formatted = formatPowerDisplay(powerRaw);
  const p1Numeric = parsePowerValue(powerRaw);

  const faces: CardFaceInfo[] = [];

  if (maxExtraIndex === -1) {
    // 通常の単面カード
    faces.push({
      index: 0,
      label: '第1面',
      name,
      imageUrl,
      hasDistinctImage: Boolean(imageUrl),
      powerRaw: p1Formatted,
      powerNumeric: p1Numeric,
      faceSize: faceSizes[0] ?? 'normal',
    });
  } else if (isHyperModeCard) {
    // ハイパーモード等の状態変化カード（画像は1枚だがパワーが変化）
    faces.push({
      index: 0,
      label: '通常',
      name,
      imageUrl,
      hasDistinctImage: Boolean(imageUrl),
      powerRaw: p1Formatted,
      powerNumeric: p1Numeric,
      faceSize: faceSizes[0] ?? 'normal',
      isHyperMode: false,
    });
    const p2Formatted = formatPowerDisplay(face2Power);
    faces.push({
      index: 1,
      label: 'ハイパーモード',
      name: `${name}（ハイパーモード）`,
      imageUrl,
      hasDistinctImage: false,
      powerRaw: p2Formatted,
      powerNumeric: parsePowerValue(face2Power),
      faceSize: faceSizes[1] ?? faceSizes[0] ?? 'normal',
      isHyperMode: true,
    });
  } else {
    // 2〜4面カード（サイキック・ドラグハート・合体クリーチャー・禁断・零龍等）
    const totalFaces = maxExtraIndex + 2;

    const isCombinedType =
      cardType.includes('キング・セル') ||
      cardType.includes('ディメンジョン呪文') ||
      cardType.includes('サイキック・スーパー・クリーチャー');
    const isZeroryu = cardType.includes('零龍');
    const isKindan = cardType.includes('禁断');

    const getFaceLabel = (idx: number): string => {
      if (idx === 0) {
        if (cardType.includes('キング・セル')) return 'セル面';
        if (isZeroryu) return '儀（表面）';
        if (isKindan) return '解放前';
        return '第1面';
      }
      if (idx === 1 && totalFaces === 2) {
        if (isCombinedType) return '合体後';
        if (isZeroryu) return '卍誕後';
        if (isKindan) return '禁断解放後';
      }
      return `第${idx + 1}面`;
    };

    for (let idx = 0; idx < totalFaces; idx++) {
      const faceImg = idx === 0 ? imageUrl : extraImages[idx - 1] || '';
      const facePowRaw = idx === 0 ? powerRaw : extraPowers[idx - 1] || '';
      const formattedPow = formatPowerDisplay(facePowRaw);
      const faceName =
        nameParts[idx] ??
        (idx === 0 ? name : `${name}（${getFaceLabel(idx)}）`);

      // 画像もパワーも空の途中面はスキップしない（3D龍解の第2面フォートレスはパワー空でも画像あり）
      // ただし末尾に画像もパワーもない面は作らない
      if (idx > 0 && !faceImg && !facePowRaw) continue;

      faces.push({
        index: idx,
        label: getFaceLabel(idx),
        name: faceName,
        imageUrl: faceImg || imageUrl,
        hasDistinctImage: idx === 0 ? Boolean(imageUrl) : Boolean(faceImg),
        powerRaw: formattedPow,
        powerNumeric: parsePowerValue(facePowRaw),
        faceSize: faceSizes[idx] ?? 'normal',
      });
    }
  }

  const allPowerNumerics = Array.from(
    new Set(
      faces
        .map((f) => f.powerNumeric)
        .filter((n): n is number => n !== null),
    ),
  );

  return {
    faces,
    hasMultiFaceImages,
    hasMultiFacePower,
    allPowerNumerics,
  };
}

/**
 * 「全カードリスト」CSV文字列を Card[] とメタ情報へ変換する
 */
export function parseAllCardsCsv(csvText: string): {
  cards: Card[];
  headers: string[];
  extraHeaders: string[];
} {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) {
    throw new Error('全カードリストCSVにデータが含まれていません。');
  }

  const headers = rows[0].map((h) => h.trim());
  const idxMap = buildHeaderIndexMap(headers);

  if (idxMap.id === -1 || idxMap.name === -1) {
    throw new Error(
      '全カードリストCSVに必須列（「識別コード」「カード名」）が見つかりません。',
    );
  }

  // 将来スプレッドシートに追加された未知列を自動検出
  const extraColumnEntries: { index: number; header: string }[] = [];
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    if (h && !KNOWN_STANDARD_HEADERS.has(h)) {
      extraColumnEntries.push({ index: i, header: h });
    }
  }

  const getCell = (row: string[], idx: number): string =>
    idx >= 0 ? (row[idx] ?? '').trim() : '';

  const cards: Card[] = [];
  const seenIds = new Set<string>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.every((c) => !c || !c.trim())) continue;

    const rawId = getCell(row, idxMap.id);
    const name = getCell(row, idxMap.name);
    if (!rawId || !name) continue;

    const id = normalizeCardCode(rawId);
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const cardType = getCell(row, idxMap.cardType);
    const civilization = getCell(row, idxMap.civilization);
    const civilizations = parseCivilizations(civilization);
    const costRaw = getCell(row, idxMap.cost);
    const { costs, primaryCost } = parseCostValues(costRaw);
    const race = getCell(row, idxMap.race);
    const races = splitSlashList(race);
    const powerRaw = getCell(row, idxMap.power);
    const powerNumeric = parsePowerValue(powerRaw);
    const effect = getCell(row, idxMap.effect);
    const keywordsRaw = getCell(row, idxMap.keywords);
    const keywords = splitSlashList(keywordsRaw);
    const setName = getCell(row, idxMap.setName);
    const rarity = getCell(row, idxMap.rarity);
    const hallOfFame = getCell(row, idxMap.hallOfFame) || '通常';
    const imageUrl = getCell(row, idxMap.imageUrl);
    const yomi = getCell(row, idxMap.yomi);
    const face2ImageUrl = getCell(row, idxMap.face2ImageUrl);
    const face3ImageUrl = getCell(row, idxMap.face3ImageUrl);
    const face4ImageUrl = getCell(row, idxMap.face4ImageUrl);
    const faceSizeRaw = getCell(row, idxMap.faceSize);
    const face2Power = getCell(row, idxMap.face2Power);
    const face3Power = getCell(row, idxMap.face3Power);
    const face4Power = getCell(row, idxMap.face4Power);
    const belongingZoneRaw = getCell(row, idxMap.belongingZone);
    const belonging = resolveBelongingZone(belongingZoneRaw, cardType);

    const { faces, hasMultiFaceImages, hasMultiFacePower, allPowerNumerics } =
      buildCardFacesInfo({
        name,
        cardType,
        race,
        effect,
        imageUrl,
        powerRaw,
        face2ImageUrl,
        face3ImageUrl,
        face4ImageUrl,
        faceSizeRaw,
        face2Power,
        face3Power,
        face4Power,
      });

    // 未知列の抽出
    const extraFields: Record<string, string> = {};
    let extraJoined = '';
    for (const col of extraColumnEntries) {
      const val = (row[col.index] ?? '').trim();
      if (val) {
        extraFields[col.header] = val;
        extraJoined += ` ${val}`;
      }
    }

    const copyLimitOverride = detectCopyLimitOverride(id, effect);

    cards.push({
      id,
      name,
      yomi,
      cardType,
      civilization,
      civilizations,
      isMulticolor: civilization.includes('/'),
      costRaw,
      costs,
      primaryCost,
      race,
      races,
      powerRaw: formatPowerDisplay(powerRaw),
      powerNumeric,
      allPowerNumerics,
      effect,
      keywordsRaw,
      keywords,
      setName,
      rarity,
      hallOfFame,
      imageUrl,
      faces,
      hasMultiFaceImages,
      hasMultiFacePower,
      belongingZone: belonging.key,
      belongingZoneLabel: ZONE_MAP[belonging.key].label,
      copyLimitOverride,
      extraFields,
      _search: {
        nameNorm: normalizeSearchText(name),
        nameCompact: normalizeCompactText(name),
        yomiNorm: normalizeSearchText(yomi),
        yomiCompact: normalizeCompactText(yomi),
        idLower: id.toLowerCase(),
        effectNorm: normalizeSearchText(`${effect} ${keywordsRaw}`),
        keywordsNorm: normalizeSearchText(keywordsRaw),
        raceNorm: normalizeSearchText(race),
        extraNorm: normalizeSearchText(extraJoined),
        orderIndex: cards.length,
      },
    });
  }

  return {
    cards,
    headers,
    extraHeaders: extraColumnEntries.map((e) => e.header),
  };
}

/**
 * 頻度順またはマスタリスト順を尊重しつつフィルタ候補一覧を生成する
 */
export function buildMasterOptions(
  cards: Card[],
  masterCsvText?: string | null,
): MasterOptions {
  // 全カードデータから頻度集計してベースを作成
  const countBy = (extractor: (c: Card) => string[]) => {
    const map = new Map<string, number>();
    for (const card of cards) {
      for (const val of extractor(card)) {
        if (!val) continue;
        map.set(val, (map.get(val) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
      .map(([k]) => k);
  };

  const derived: MasterOptions = {
    civilizations: countBy((c) => (c.civilization ? [c.civilization] : [])),
    cardTypes: countBy((c) => (c.cardType ? [c.cardType] : [])),
    rarities: countBy((c) => (c.rarity ? [c.rarity] : [])),
    hallOfFames: countBy((c) => (c.hallOfFame ? [c.hallOfFame] : [])),
    keywords: countBy((c) => c.keywords),
    races: countBy((c) => c.races),
    // 収録弾は最新弾が先頭に来るように逆順ユニーク抽出
    setNames: (() => {
      const seen = new Set<string>();
      const list: string[] = [];
      for (let i = cards.length - 1; i >= 0; i--) {
        const s = cards[i].setName;
        if (s && !seen.has(s)) {
          seen.add(s);
          list.push(s);
        }
      }
      return list;
    })(),
  };

  if (!masterCsvText) {
    return derived;
  }

  // マスタリストシートがあれば、シート上の並び順を優先しつつ全カード由来の新規項目も末尾へ補完
  try {
    const rows = parseCsvText(masterCsvText);
    if (rows.length < 2) return derived;
    const headers = rows[0].map((h) => h.trim());

    const readCol = (headerName: string): string[] => {
      const idx = headers.indexOf(headerName);
      if (idx === -1) return [];
      const result: string[] = [];
      const seen = new Set<string>();
      for (let i = 1; i < rows.length; i++) {
        const val = (rows[i][idx] ?? '').trim();
        if (val && !seen.has(val)) {
          seen.add(val);
          result.push(val);
        }
      }
      return result;
    };

    const mergeWithDerived = (preferred: string[], fallback: string[]) => {
      if (preferred.length === 0) return fallback;
      const seen = new Set(preferred);
      const merged = [...preferred];
      for (const item of fallback) {
        if (!seen.has(item)) {
          seen.add(item);
          merged.push(item);
        }
      }
      return merged;
    };

    return {
      civilizations: mergeWithDerived(
        readCol(MASTER_SHEET_HEADERS.civilizations),
        derived.civilizations,
      ),
      cardTypes: mergeWithDerived(
        readCol(MASTER_SHEET_HEADERS.cardTypes),
        derived.cardTypes,
      ),
      rarities: mergeWithDerived(
        readCol(MASTER_SHEET_HEADERS.rarities),
        derived.rarities,
      ),
      hallOfFames: mergeWithDerived(
        readCol(MASTER_SHEET_HEADERS.hallOfFames),
        derived.hallOfFames,
      ),
      keywords: mergeWithDerived(
        readCol(MASTER_SHEET_HEADERS.keywords),
        derived.keywords,
      ),
      races: mergeWithDerived(readCol(MASTER_SHEET_HEADERS.races), derived.races),
      setNames: derived.setNames,
    };
  } catch {
    return derived;
  }
}
