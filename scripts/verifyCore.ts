import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parseAllCardsCsv, buildMasterOptions } from '../src/utils/cardParser';
import { createEmptyFilter, searchCards } from '../src/utils/cardSearch';
import { validateDeck } from '../src/utils/deckRules';
import { exportDeckToCsv, parseDeckCsvText } from '../src/utils/deckCsv';
import { computeDeckAnalytics } from '../src/utils/deckAnalytics';
import { createNewEmptyDeck } from '../src/hooks/useDeckEditor';

/**
 * 実データ（全11,956件）および対戦シミュレーターサンプルCSVを用いたコアロジック自動検証
 */
function runVerification() {
  const scratchCsv =
    'C:\\Users\\GENZ-\\.gemini\\antigravity\\brain\\1445dd53-8fc2-4a68-b7f6-2626d307af50\\scratch\\all_cards_v2.csv';
  const csvText = fs.readFileSync(scratchCsv, 'utf8');

  // 1. 全カードパース検証
  const t0 = performance.now();
  const parsed = parseAllCardsCsv(csvText);
  const t1 = performance.now();
  console.log(
    `[1] 全カードパース完了: ${parsed.cards.length} 件 (${(t1 - t0).toFixed(1)} ms)`,
  );
  assert.equal(parsed.cards.length, 11956, '全カード件数が一致すること');

  const cardMap = new Map(parsed.cards.map((c) => [c.id, c]));
  const options = buildMasterOptions(parsed.cards);
  assert.ok(options.keywords.length > 50, 'キーワード候補が生成されていること');
  assert.ok(options.setNames.length > 50, '収録弾候補が生成されていること');

  // 1.5 複数面画像・合体後画像・ハイパーモードパワー・内部メタ列除外の検証
  assert.equal(
    parsed.extraHeaders.length,
    0,
    `内部管理メタ列が extraHeaders へ混入しないこと（実際: ${JSON.stringify(parsed.extraHeaders)}）`,
  );

  // 3D龍解ドラグハート（バトライ刃/バトライ閣/バトライ武神）
  const batorai = cardMap.get('11e4');
  assert.ok(batorai, 'バトライ刃が存在すること');
  assert.equal(batorai.hasMultiFaceImages, true);
  assert.equal(batorai.faces.length, 3);
  assert.equal(batorai.faces[1].faceSize, 'wide');
  assert.equal(batorai.faces[2].faceSize, 'tall');
  assert.equal(batorai.faces[2].powerRaw, '12,000');

  // 合体クリーチャー（王の覇気 / 新世界王 ヴォルゼオス・バラモルド）
  const volzeos = cardMap.get('22d1');
  assert.ok(volzeos, '王の覇気 / ヴォルゼオス・バラモルドが存在すること');
  assert.equal(volzeos.hasMultiFaceImages, true);
  assert.equal(volzeos.faces.length, 2);
  assert.equal(volzeos.faces[1].label, '合体後');
  assert.ok(volzeos.faces[1].imageUrl.startsWith('https://'));

  // ハイパーモード（光喜神官 ジョナス: 通常 6,000 / ハイパー 9,000）
  const jonas = cardMap.get('279e');
  assert.ok(jonas, '光喜神官 ジョナスが存在すること');
  assert.equal(jonas.hasMultiFaceImages, false);
  assert.equal(jonas.hasMultiFacePower, true);
  assert.equal(jonas.faces.length, 2);
  assert.equal(jonas.faces[0].powerRaw, '6,000');
  assert.equal(jonas.faces[1].label, 'ハイパーモード');
  assert.equal(jonas.faces[1].powerRaw, '9,000');

  // ハイパーモード時のパワー（9,000）でパワー範囲検索にヒットすること
  const fHyperPower = createEmptyFilter();
  fHyperPower.minPower = '9000';
  fHyperPower.maxPower = '9000';
  const hyperPowerHits = searchCards(parsed.cards, fHyperPower);
  assert.ok(
    hyperPowerHits.some((c) => c.id === '279e'),
    'ハイパーモード時パワー9,000でジョナスが検索ヒットすること',
  );
  console.log(
    '[1.5] 複数面画像(3D龍解)・合体後画像(ヴォルゼオス)・ハイパーモードパワー＆検索 OK',
  );

  // 2. 拡張カラム（未知列）自動保持テスト
  const extendedCsv =
    'カード名,カード種別,文明,コスト,種族,パワー,カード効果,検索用キーワード効果,収録弾,レアリティ,殿堂区分,識別コード,画像URL,よみ,将来追加項目A,所持枚数\n' +
    'テストカード,クリーチャー,火,3,ドラゴン,5000,テスト効果,SA,DM-99,SR,通常,ffff,https://example.com/a.jpg,てすとかーど,特別タグX,4\n';
  const extParsed = parseAllCardsCsv(extendedCsv);
  assert.deepEqual(extParsed.extraHeaders, ['将来追加項目A', '所持枚数']);
  assert.equal(extParsed.cards[0].extraFields['将来追加項目A'], '特別タグX');
  assert.equal(extParsed.cards[0].extraFields['所持枚数'], '4');
  console.log('[2] 未知カラム自動保持 (extraFields) OK');

  // 3. 高速検索・表記ゆれ・ツインパクトコスト・パワー∞テスト
  const f1 = createEmptyFilter();
  f1.query = 'まるる';
  const s0 = performance.now();
  const maruruHits = searchCards(parsed.cards, f1);
  const s1 = performance.now();
  assert.ok(
    maruruHits.some((c) => c.name === 'ヨビニオン・マルル'),
    'ひらがな「まるる」でヨビニオン・マルルがヒットすること',
  );
  console.log(
    `[3] 検索テスト「まるる」: ${maruruHits.length} 件 (${(s1 - s0).toFixed(2)} ms)`,
  );

  // 記号ゆれ（PP-「P」）
  const fPpp = createEmptyFilter();
  fPpp.query = 'ppp';
  const pppHits = searchCards(parsed.cards, fPpp);
  assert.ok(
    pppHits.some((c) => c.id === '2ad9'),
    '「ppp」で PP-「P」 がヒットすること',
  );

  // ツインパクトコスト検索（4 / 7 のカードがコスト7検索でもヒットすること）
  const fTwin = createEmptyFilter();
  fTwin.minCost = '7';
  fTwin.maxCost = '7';
  const twinHits = searchCards(parsed.cards, fTwin);
  assert.ok(
    twinHits.some((c) => c.id === '2e51'),
    'コスト 4 / 7 のツインパクトがコスト7検索でヒットすること',
  );
  console.log('[4] 表記ゆれ・ツインパクト両面コスト検索 OK');

  // 4. ルール警告テスト（ハチ公例外・通常4枚超・黒ひげ1枚制限・13番目の計画）
  const deck = createNewEmptyDeck('ハチ公テスト');
  // ハチ公（1ebf）を12枚採用 + 他28枚で合計40枚
  deck.zones.deck.push({ cardId: '1ebf', count: 12 });
  deck.zones.deck.push({ cardId: '28d9', count: 4 });
  deck.zones.deck.push({ cardId: '2ea3', count: 4 });
  deck.zones.deck.push({ cardId: '2a8a', count: 4 });
  deck.zones.deck.push({ cardId: '2886', count: 4 });
  deck.zones.deck.push({ cardId: '2ad9', count: 4 });
  deck.zones.deck.push({ cardId: '221a', count: 4 });
  deck.zones.deck.push({ cardId: '2eaf', count: 4 });
  deck.trumpCardId = '1ebf';

  const hachikoWarnings = validateDeck(deck, cardMap).filter(
    (w) => w.severity === 'warning',
  );
  assert.equal(
    hachikoWarnings.length,
    0,
    `ハチ公12枚採用で警告が0件であること（実際: ${JSON.stringify(hachikoWarnings)}）`,
  );
  console.log('[5] 《特攻の忠剣ハチ公》12枚採用で警告なし OK');

  // 通常カード5枚で警告が出ること
  const deckOver = createNewEmptyDeck('超過テスト');
  deckOver.zones.deck.push({ cardId: '28d9', count: 5 });
  const overWarnings = validateDeck(deckOver, cardMap);
  assert.ok(
    overWarnings.some((w) => w.kind === 'copy_limit' && w.cardId === '28d9'),
    '通常カード5枚で上限警告が出ること',
  );

  // 黒ひげ危機一発（1d68）2枚で警告が出ること
  const deckSingle = createNewEmptyDeck('1枚制限テスト');
  deckSingle.zones.deck.push({ cardId: '1d68', count: 2 });
  assert.ok(
    validateDeck(deckSingle, cardMap).some(
      (w) => w.kind === 'copy_limit' && w.cardId === '1d68',
    ),
    '1枚制限カード2枚で警告が出ること',
  );

  // 13番目の計画（22e9）を超次元に1枚入れたらメイン45枚で枚数警告なし
  const deckPlan13 = createNewEmptyDeck('13番目の計画テスト');
  deckPlan13.zones.deck.push({ cardId: '1ebf', count: 45 });
  deckPlan13.zones.hyperSpatial.push({ cardId: '22e9', count: 1 });
  const planWarnings = validateDeck(deckPlan13, cardMap).filter(
    (w) => w.kind === 'zone_count',
  );
  assert.equal(
    planWarnings.length,
    0,
    '《13番目の計画》1枚時はメイン45枚で枚数警告なしであること',
  );
  console.log('[6] 枚数上限・1枚制限・《13番目の計画》ルール検証 OK');

  // 5. CSV出力＆インポート往復検証 + 対戦シミュレーターサンプルCSVインポート検証
  deck.zones.deck[1].customImageUrl = 'https://example.com/custom-maruru.jpg';
  const exportedCsv = exportDeckToCsv(deck, cardMap, { withBom: true });
  const reimported = parseDeckCsvText(exportedCsv, cardMap);
  assert.equal(reimported.ok, true);
  assert.equal(reimported.importedCount, 40);
  assert.equal(reimported.trumpCardId, '1ebf');
  assert.equal(
    reimported.zones.deck.find((e) => e.cardId === '28d9')?.customImageUrl,
    'https://example.com/custom-maruru.jpg',
  );

  // シミュレーターの既存サンプルCSVを読み込み検証
  const simSamples = [
    'c:\\DM\\samples\\test_decks\\07_4cドラグナー.csv',
    'c:\\DM\\samples\\test_decks\\08_黒単零龍GR.csv',
    'c:\\DM\\samples\\test_decks\\アナカラーマルル.csv',
  ];
  for (const samplePath of simSamples) {
    const sampleText = fs.readFileSync(samplePath, 'utf8');
    const res = parseDeckCsvText(sampleText, cardMap);
    assert.equal(res.ok, true, `${path.basename(samplePath)} が正常読込できること`);
    assert.equal(
      res.skippedErrors.length,
      0,
      `${path.basename(samplePath)} でスキップ行が0件であること`,
    );
    console.log(
      `[7] シミュレーター既存CSV読込 OK: ${path.basename(samplePath)} (${res.importedCount}枚)`,
    );
  }

  // CSVインポート時の不正ゾーン自動補正テスト（GRカードをメインデッキ指定で読んでもGRゾーンへ補正されること）
  const wrongZoneCsv = 'ゾーン,識別コード\nメインデッキ,1aed\n超次元ゾーン,28d9\n';
  const fixedImport = parseDeckCsvText(wrongZoneCsv, cardMap);
  assert.equal(fixedImport.zones.gr.length, 1, 'GRカードがGRゾーンへ自動補正されること');
  assert.equal(fixedImport.zones.deck.length, 1, 'メインカードがメインデッキへ自動補正されること');
  assert.equal(fixedImport.zones.hyperSpatial.length, 0, '超次元にメインカードが入らないこと');
  console.log('[7.5] 不正ゾーンCSV自動補正 OK');

  // 6. 分析集計検証
  const analytics = computeDeckAnalytics(deck, cardMap, 'primary');
  assert.equal(analytics.mainCount, 40);
  assert.ok(analytics.averageCost !== null && analytics.averageCost > 0);
  console.log(
    `[8] デッキ分析 OK (平均コスト: ${analytics.averageCost}, ST: ${analytics.shieldTriggerCount}, GS: ${analytics.guardStrikeCount})`,
  );

  console.log('\n✅ すべてのコア検証テストに合格しました！');
}

runVerification();
