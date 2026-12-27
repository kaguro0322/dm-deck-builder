import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseAllCardsCsv } from '../src/utils/cardParser';
import {
  buildRulebookDatabase,
  getAutoRuleHintsForCard,
  getRulingCountForCard,
  getRulingsForCard,
  searchComprehensiveRules,
  searchFaqs,
} from '../src/utils/rulebookParser';
import { normalizeCompactText } from '../src/utils/normalize';
import {
  formatCardEffectPlainText,
  parseCardEffectSections,
  splitReminderSegments,
} from '../src/utils/effectFormatter';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DECK_BUILDER_DIR = path.resolve(__dirname, '..');
const PUBLIC_RULEBOOK_DIR = path.join(DECK_BUILDER_DIR, 'public', 'rulebook');
const MASTER_CSV_PATH = path.resolve(
  DECK_BUILDER_DIR,
  '..',
  'data',
  '全カードリスト_全カードリスト.csv',
);

/**
 * 裁定データベースの読み込み・カード突合・類似例検索・自動ルールヒントの自動検証
 */
function runRulingVerification() {
  const rb = buildRulebookDatabase({
    comprehensiveRulesCsv: fs.readFileSync(
      path.join(PUBLIC_RULEBOOK_DIR, 'comprehensive_rules.csv'),
      'utf8',
    ),
    timingCsv: fs.readFileSync(
      path.join(PUBLIC_RULEBOOK_DIR, 'timing_and_resolution.csv'),
      'utf8',
    ),
    faqRulingsCsv: fs.readFileSync(
      path.join(PUBLIC_RULEBOOK_DIR, 'faq_rulings.csv'),
      'utf8',
    ),
    cardToFaqIndexCsv: fs.readFileSync(
      path.join(PUBLIC_RULEBOOK_DIR, 'card_to_faq_index.csv'),
      'utf8',
    ),
    rulesMetaJson: JSON.parse(
      fs.readFileSync(path.join(PUBLIC_RULEBOOK_DIR, 'rules_meta.json'), 'utf8'),
    ),
    faqMetaJson: JSON.parse(
      fs.readFileSync(path.join(PUBLIC_RULEBOOK_DIR, 'faq_meta.json'), 'utf8'),
    ),
  });

  // 1. 基本件数チェック（全件アーカイブ 4,180件対応）
  assert.ok(rb.rules.length >= 780, `総合ルール条文数が十分であること (${rb.rules.length})`);
  assert.ok(rb.faqs.length >= 4000, `公式FAQ全件アーカイブ(>=4000件)が収録されていること (${rb.faqs.length})`);
  const historicalCount = rb.faqs.filter((f) => Number(f.qaId) < 42076).length;
  assert.ok(
    historicalCount >= 2300,
    `QA #42076未満の過去分FAQが十分に収録されていること (${historicalCount})`,
  );
  assert.ok(rb.faqMap.has('31529'), '最古級過去FAQ #31529 が収録されていること');
  assert.ok(rb.faqMap.has('31970'), '過去FAQ #31970 が収録されていること');
  assert.ok(rb.timings.length >= 15, `タイミング早見表が十分であること (${rb.timings.length})`);
  console.log(
    `[1] RulebookDB構築 OK: 総合ルール ${rb.rules.length}条 / FAQ ${rb.faqs.length}件 (過去分<42076: ${historicalCount}件) / タイミング ${rb.timings.length}件`,
  );

  // 2. 全カードリストとの突合検証（先頭c除去の4桁ID正規化が正しく機能するか）
  const parsedCards = parseAllCardsCsv(fs.readFileSync(MASTER_CSV_PATH, 'utf8'));
  const cardMap = new Map(parsedCards.cards.map((c) => [c.id, c]));

  // 《アーテル・ゴルギーニ》(c2676 -> id: "2676") および 《天災 デドダム》(c1bee -> id: "1bee") でFAQが引けること
  const artel = cardMap.get('2676');
  assert.ok(artel, '《アーテル・ゴルギーニ》がマスターCSVに存在すること');
  const artelRulings = getRulingsForCard(rb, artel);
  assert.ok(artelRulings.length > 0, '《アーテル・ゴルギーニ》の公式FAQがヒットすること');
  assert.equal(
    getRulingCountForCard(rb, artel),
    artelRulings.length,
    '一覧バッジ件数と詳細モーダル件数が一致すること（アーテル）',
  );
  const dedam = cardMap.get('1bee');
  assert.ok(dedam, '《天災 デドダム》がマスターCSVに存在すること');
  const dedamRulings = getRulingsForCard(rb, dedam);
  assert.ok(dedamRulings.length >= 40, `《天災 デドダム》の過去分含むFAQが40件以上ヒットすること (${dedamRulings.length})`);
  assert.equal(
    getRulingCountForCard(rb, dedam),
    dedamRulings.length,
    '一覧バッジ件数と詳細モーダル件数が一致すること（デドダム）',
  );
  console.log(
    `[2] 該当カード突合 OK: 《${artel.name}》 -> ${artelRulings.length} 件 / 《${dedam.name}》 -> ${dedamRulings.length} 件`,
  );

  // 類似例カード（《終末縫合王 ザ=キラー・キーナリー》 c261e -> id: "261e"）が role='similar' で引けること
  const keynary = cardMap.get('261e');
  assert.ok(keynary, '《終末縫合王 ザ=キラー・キーナリー》が存在すること');
  const keynaryRulings = getRulingsForCard(rb, keynary);
  assert.ok(
    keynaryRulings.some((m) => m.roles.includes('similar')),
    '類似例カードが role="similar" として逆引きできること',
  );
  console.log(`[3] 類似例カード突合 OK: 《${keynary.name}》 -> ${keynaryRulings.length} 件`);

  // 3. 効果テキストからの自動ルールヒント検証（置換効果・遅延効果など）
  const artelHints = getAutoRuleHintsForCard(rb, artel);
  assert.ok(
    artelHints.some((h) => h.id === 'replacement' && h.rules.length > 0),
    '「かわりに」を含むカードに置換効果[609]ヒントと公式条文が自動付与されること',
  );
  console.log(
    `[4] 自動ルールヒント生成 OK: 《${artel.name}》 -> ${artelHints.map((h) => h.label).join(' / ')}`,
  );

  // 4. FAQ検索（フリーワード・カテゴリ・QA番号・現在デッキ限定フィルタ）
  const replFaqs = searchFaqs(rb, { query: 'かわりに', category: '置換効果(かわりに)' });
  assert.ok(replFaqs.length > 0, '「かわりに」＋置換効果カテゴリでFAQがヒットすること');
  const oldQaSearch = searchFaqs(rb, { query: '#31970', category: '' });
  assert.ok(
    oldQaSearch.length > 0 && oldQaSearch[0].qaId === '31970',
    '過去QA番号 #31970 が先頭にヒットすること',
  );

  const deckOnlyFaqs = searchFaqs(rb, {
    query: '',
    category: '',
    onlyCurrentDeck: true,
    deckCardIds: new Set([artel.id]),
    deckCardNamesCompact: new Set([normalizeCompactText(artel.name)]),
  });
  assert.ok(deckOnlyFaqs.length > 0, '現在デッキ限定フィルタで採用カードのFAQがヒットすること');
  console.log(
    `[5] FAQ検索・デッキ限定フィルタ OK (置換: ${replFaqs.length}件 / デッキ限定: ${deckOnlyFaqs.length}件)`,
  );

  // 5. 総合ゲームルール検索（条文番号優先＆キーワード）
  const rule609 = searchComprehensiveRules(rb, { query: '609', chapterNum: '', tag: '' });
  assert.ok(rule609.length > 0 && rule609[0].ruleId.startsWith('609'), '条文番号609検索で609節が先頭に来ること');
  const ruleDelay = searchComprehensiveRules(rb, {
    query: '保留状態',
    chapterNum: '4',
    tag: '',
  });
  assert.ok(ruleDelay.some((r) => r.sectionId === '409'), '4章の「保留状態」検索で409節がヒットすること');
  console.log(
    `[6] 総合ルール検索 OK (609検索: ${rule609.length}条 / 保留状態: ${ruleDelay.length}条)`,
  );

  // 6. カード効果フォーマッター検証（改行・選択肢・複数面・注釈分離）
  const artelSecs = parseCardEffectSections(artel.effect);
  assert.equal(artelSecs.length, 1);
  assert.equal(
    artelSecs[0].lines.length,
    7,
    `《アーテル・ゴルギーニ》が7ブロックに分割されること (実際: ${artelSecs[0].lines.length})`,
  );
  assert.equal(
    artelSecs[0].lines.filter((l) => l.kind === 'choice').length,
    3,
    '▶選択肢が3件として識別されること',
  );
  const remSegs = splitReminderSegments(
    'EXライフ（このクリーチャーを出す時、シールド化する。）',
  );
  assert.equal(remSegs.length, 2);
  assert.equal(remSegs[1].isReminder, true);
  assert.equal(splitReminderSegments('W(ダブル)・ブレイカー')[0].isReminder, false);
  assert.ok(formatCardEffectPlainText(artel.effect).includes('\n  ▶'));
  console.log('[7] カード効果フォーマッター（能力改行・▶選択肢・注釈分離） OK');

  console.log('\n✅ すべての裁定検索・詳細モーダル連動テストに合格しました！');
}

runRulingVerification();
