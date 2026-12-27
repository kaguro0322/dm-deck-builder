import type { Card } from '../types';
import type {
  AutoRuleHint,
  CardFaqIndexEntry,
  CardFaqRole,
  CardRulingMatch,
  ComprehensiveRule,
  FaqRuling,
  FaqSearchOptions,
  RuleSearchOptions,
  RulebookDatabase,
  RulebookMeta,
  TimingResolutionRow,
} from '../types/ruling';
import { parseCsvText } from './csv';
import {
  normalizeCardCode,
  normalizeCompactText,
  normalizeSearchText,
} from './normalize';

/**
 * パイプ区切り文字列を重複なしの文字列配列へ分割する
 */
function splitPipe(raw: string | undefined): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

/**
 * CSVテキストをヘッダー名ベースのオブジェクト配列へ変換する
 */
function csvToObjects(csvText: string): Record<string, string>[] {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const result: Record<string, string>[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => !cell || !cell.trim())) continue;
    const obj: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j] ?? '';
    }
    result.push(obj);
  }
  return result;
}

/**
 * タカラトミー公式Q&Aサイトで指定語句を検索する直接URLを生成する
 */
export function buildOfficialQaSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) return 'https://dm.takaratomy.co.jp/rule/qa/';
  return `https://dm.takaratomy.co.jp/rule/qa/?qa_w=${encodeURIComponent(trimmed)}`;
}

/**
 * 4つの公式CSV＋メタJSONから RulebookDatabase を構築する
 */
export function buildRulebookDatabase(inputs: {
  comprehensiveRulesCsv: string;
  timingCsv: string;
  faqRulingsCsv: string;
  cardToFaqIndexCsv: string;
  rulesMetaJson?: Partial<{
    version: string;
    updatedDate: string;
    totalRules: number;
  }>;
  faqMetaJson?: Partial<{
    lastSyncedAt: string;
    totalFaqs: number;
    similarCardLinks: number;
  }>;
}): RulebookDatabase {
  // 1. 総合ゲームルール
  const ruleObjs = csvToObjects(inputs.comprehensiveRulesCsv);
  const rules: ComprehensiveRule[] = [];
  const ruleMap = new Map<string, ComprehensiveRule>();
  const sectionRulesMap = new Map<string, ComprehensiveRule[]>();
  const chapterMap = new Map<string, string>();
  const tagSet = new Set<string>();

  for (const obj of ruleObjs) {
    const ruleId = (obj.rule_id || '').trim();
    if (!ruleId) continue;
    const chapterNum = (obj.chapter_num || '').trim();
    const chapterTitle = (obj.chapter_title || '').trim();
    const sectionId = (obj.section_id || '').trim();
    const sectionTitle = (obj.section_title || '').trim();
    const text = (obj.text || '').trim();
    const tags = splitPipe(obj.tags);
    const pageNum = Number.parseInt(obj.page_num || '0', 10) || 0;

    if (chapterNum && chapterTitle && !chapterMap.has(chapterNum)) {
      chapterMap.set(chapterNum, chapterTitle);
    }
    for (const t of tags) tagSet.add(t);

    const rec: ComprehensiveRule = {
      ruleId,
      chapterNum,
      chapterTitle,
      sectionId,
      sectionTitle,
      text,
      tags,
      pageNum,
      officialVersion: (obj.official_version || '').trim(),
      sourceUrl: (obj.source_url || '').trim(),
      _search: {
        ruleIdLower: ruleId.toLowerCase(),
        textNorm: normalizeSearchText(`${ruleId} ${sectionId} ${sectionTitle} ${text} ${tags.join(' ')}`),
        textCompact: normalizeCompactText(`${ruleId}${sectionTitle}${text}`),
        sectionNorm: normalizeSearchText(`${sectionId} ${sectionTitle}`),
      },
    };
    rules.push(rec);
    ruleMap.set(ruleId, rec);
    const secList = sectionRulesMap.get(sectionId) ?? [];
    secList.push(rec);
    sectionRulesMap.set(sectionId, secList);
  }

  // 2. 処理タイミング・優先順位早見表
  const timingObjs = csvToObjects(inputs.timingCsv);
  const timings: TimingResolutionRow[] = timingObjs
    .map((obj) => ({
      phaseId: (obj.phase_id || '').trim(),
      stepOrder: Number.parseInt(obj.step_order || '0', 10) || 0,
      phaseName: (obj.phase_name || '').trim(),
      substepName: (obj.substep_name || '').trim(),
      category: (obj.category || '').trim(),
      officialRules: splitPipe(obj.official_rules),
      autoActionOrTrigger: (obj.auto_action_or_trigger || '').trim(),
      declarationWindow: (obj.declaration_window || '').trim(),
      resolutionOrder: (obj.resolution_order || '').trim(),
      expiryCleanup: (obj.expiry_cleanup || '').trim(),
      simulatorHook: (obj.simulator_hook || '').trim(),
    }))
    .filter((t) => Boolean(t.phaseId))
    .sort((a, b) => a.stepOrder - b.stepOrder);

  // 3. 公式FAQ
  const faqObjs = csvToObjects(inputs.faqRulingsCsv);
  const faqs: FaqRuling[] = [];
  const faqMap = new Map<string, FaqRuling>();
  const faqCategoryCounts = new Map<string, number>();

  for (const obj of faqObjs) {
    const qaId = (obj.qa_id || '').trim();
    if (!qaId) continue;
    const ruleCategories = splitPipe(obj.rule_categories);
    for (const c of ruleCategories) {
      faqCategoryCounts.set(c, (faqCategoryCounts.get(c) ?? 0) + 1);
    }

    const targetCards = splitPipe(obj.target_cards);
    const similarCards = splitPipe(obj.similar_cards);
    const referencedCards = splitPipe(obj.referenced_cards);
    const allCardNames = Array.from(
      new Set([...targetCards, ...similarCards, ...referencedCards]),
    );
    const matchedCardIds = Array.from(
      new Set(
        splitPipe(obj.matched_master_card_ids)
          .map((id) => normalizeCardCode(id))
          .filter(Boolean),
      ),
    );
    const question = (obj.question || '').trim();
    const answer = (obj.answer || '').trim();
    const localNotes = (obj.local_notes || '').trim();

    const searchBlob = [
      qaId,
      question,
      answer,
      allCardNames.join(' '),
      ruleCategories.join(' '),
      obj.related_rule_ids || '',
      localNotes,
    ].join(' ');

    const faq: FaqRuling = {
      qaId,
      updatedDate: (obj.updated_date || '').trim(),
      publishedTime: (obj.published_time || '').trim(),
      modifiedTime: (obj.modified_time || '').trim(),
      ruleCategories,
      relatedRuleIds: splitPipe(obj.related_rule_ids),
      question,
      answer,
      targetCards,
      similarCards,
      referencedCards,
      officialCardIds: splitPipe(obj.official_card_ids),
      matchedCardIds,
      relatedQaIds: splitPipe(obj.related_qa_ids),
      sourceUrl: (obj.source_url || '').trim(),
      lastCheckedAt: (obj.last_checked_at || '').trim(),
      localNotes,
      _search: {
        allTextNorm: normalizeSearchText(searchBlob),
        allTextCompact: normalizeCompactText(searchBlob),
        cardsCompact: allCardNames.map((n) => normalizeCompactText(n)).filter(Boolean),
      },
    };
    faqs.push(faq);
    faqMap.set(qaId, faq);
  }

  // 4. カード→FAQ逆引き索引
  const idxObjs = csvToObjects(inputs.cardToFaqIndexCsv);
  const cardIndexEntries: CardFaqIndexEntry[] = [];
  const byCardId = new Map<string, CardFaqIndexEntry[]>();
  const byCardNameCompact = new Map<string, CardFaqIndexEntry[]>();

  for (const obj of idxObjs) {
    const qaId = (obj.qa_id || '').trim();
    const cardName = (obj.card_name || '').trim();
    const rawRole = (obj.role || 'target').trim();
    const role: CardFaqRole =
      rawRole === 'similar' || rawRole === 'referenced' ? rawRole : 'target';
    if (!qaId || !cardName || !faqMap.has(qaId)) continue;

    const masterCardIds = Array.from(
      new Set(
        splitPipe(obj.master_card_id)
          .map((id) => normalizeCardCode(id))
          .filter(Boolean),
      ),
    );
    const entry: CardFaqIndexEntry = {
      cardName,
      masterCardIds,
      role,
      qaId,
      updatedDate: (obj.updated_date || '').trim(),
      ruleCategories: splitPipe(obj.rule_categories),
      questionSummary: (obj.question_summary || '').trim(),
      sourceUrl: (obj.source_url || '').trim(),
    };
    cardIndexEntries.push(entry);

    for (const cid of masterCardIds) {
      const list = byCardId.get(cid) ?? [];
      list.push(entry);
      byCardId.set(cid, list);
    }

    const compactName = normalizeCompactText(cardName);
    if (compactName) {
      const list = byCardNameCompact.get(compactName) ?? [];
      list.push(entry);
      byCardNameCompact.set(compactName, list);
    }
  }

  const faqCategories = Array.from(faqCategoryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const ruleChapters = Array.from(chapterMap.entries())
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([num, title]) => ({ num, title }));

  const meta: RulebookMeta = {
    rulesVersion:
      inputs.rulesMetaJson?.version || rules[0]?.officialVersion || 'Ver.1.55',
    rulesUpdatedDate: inputs.rulesMetaJson?.updatedDate || '',
    totalRules: rules.length,
    totalFaqs: faqs.length,
    faqLastSyncedAt: inputs.faqMetaJson?.lastSyncedAt || '',
    similarCardLinks:
      inputs.faqMetaJson?.similarCardLinks ??
      cardIndexEntries.filter((e) => e.role === 'similar').length,
  };

  return {
    rules,
    ruleMap,
    sectionRulesMap,
    timings,
    faqs,
    faqMap,
    cardIndexEntries,
    byCardId,
    byCardNameCompact,
    faqCategories,
    ruleChapters,
    ruleTags: Array.from(tagSet),
    meta,
  };
}

/**
 * カードのIDおよびカード名（ツインパクト各面含む）から、
 * 該当・類似・参照する公式FAQ裁定一覧を取得する。
 */
export function getRulingsForCard(
  db: RulebookDatabase | null,
  card: Card | null,
): CardRulingMatch[] {
  if (!db || !card) return [];

  const acc = new Map<
    string,
    { faq: FaqRuling; roles: Set<CardFaqRole>; names: Set<string> }
  >();

  const collect = (entries: CardFaqIndexEntry[] | undefined) => {
    if (!entries) return;
    for (const e of entries) {
      const faq = db.faqMap.get(e.qaId);
      if (!faq) continue;
      let bucket = acc.get(e.qaId);
      if (!bucket) {
        bucket = { faq, roles: new Set(), names: new Set() };
        acc.set(e.qaId, bucket);
      }
      bucket.roles.add(e.role);
      bucket.names.add(e.cardName);
    }
  };

  // 1. 正規化済み識別コードによる完全一致
  collect(db.byCardId.get(normalizeCardCode(card.id)));

  // 2. カード名（およびツインパクトの "/" 分割各面名）によるコンパクト一致
  const nameVariants = [card.name];
  if (card.name.includes(' / ')) {
    for (const face of card.name.split(' / ')) {
      if (face.trim()) nameVariants.push(face.trim());
    }
  }
  for (const variant of nameVariants) {
    const compact = normalizeCompactText(variant);
    if (compact) collect(db.byCardNameCompact.get(compact));
  }

  const rolePriority: Record<CardFaqRole, number> = {
    target: 0,
    similar: 1,
    referenced: 2,
  };

  const results: CardRulingMatch[] = Array.from(acc.values()).map((item) => {
    const roles = Array.from(item.roles).sort(
      (a, b) => rolePriority[a] - rolePriority[b],
    );
    return {
      faq: item.faq,
      roles,
      matchedCardNames: Array.from(item.names),
    };
  });

  // 該当裁定 → 類似例 → 参照 の順、同順位ならQA ID降順（新しい順）
  results.sort((a, b) => {
    const pa = rolePriority[a.roles[0] ?? 'referenced'];
    const pb = rolePriority[b.roles[0] ?? 'referenced'];
    if (pa !== pb) return pa - pb;
    return Number(b.faq.qaId) - Number(a.faq.qaId);
  });

  return results;
}

/**
 * カードに紐付く公式FAQ件数を高速に取得する（一覧バッジ表示用）
 * getRulingsForCard と同じ識別コード＋カード名（ツインパクト各面含む）の和集合でカウントする。
 */
export function getRulingCountForCard(
  db: RulebookDatabase | null,
  card: Card,
): number {
  if (!db) return 0;
  const qaIds = new Set<string>();
  const addAll = (entries: CardFaqIndexEntry[] | undefined) => {
    if (!entries) return;
    for (const e of entries) {
      if (db.faqMap.has(e.qaId)) qaIds.add(e.qaId);
    }
  };
  addAll(db.byCardId.get(normalizeCardCode(card.id)));
  const fullCompact = normalizeCompactText(card.name);
  if (fullCompact) addAll(db.byCardNameCompact.get(fullCompact));
  if (card.name.includes(' / ')) {
    for (const face of card.name.split(' / ')) {
      const fc = normalizeCompactText(face);
      if (fc) addAll(db.byCardNameCompact.get(fc));
    }
  }
  return qaIds.size;
}

/**
 * ルール番号または節番号の配列から、対応する公式条文レコードを抽出する
 */
export function resolveRuleRefs(
  db: RulebookDatabase,
  refs: string[],
  maxPerSection = 4,
): ComprehensiveRule[] {
  const out: ComprehensiveRule[] = [];
  const seen = new Set<string>();
  for (const raw of refs) {
    const clean = raw.replace(/-[a-z]$/, '').trim();
    const direct = db.ruleMap.get(clean);
    if (direct && !seen.has(direct.ruleId)) {
      seen.add(direct.ruleId);
      out.push(direct);
      continue;
    }
    const secList = db.sectionRulesMap.get(clean);
    if (secList) {
      for (const r of secList.slice(0, maxPerSection)) {
        if (!seen.has(r.ruleId)) {
          seen.add(r.ruleId);
          out.push(r);
        }
      }
    }
  }
  return out;
}

/**
 * カードの効果テキスト・キーワード・カード種別を解析し、
 * 「かわりに」「後で」「宣言タイミング」「S・トリガー」等の該当公式総合ルールヒントを自動生成する。
 */
export function getAutoRuleHintsForCard(
  db: RulebookDatabase | null,
  card: Card | null,
): AutoRuleHint[] {
  if (!db || !card) return [];

  const text = `${card.cardType}\n${card.keywordsRaw}\n${card.effect}`;
  const hints: Omit<AutoRuleHint, 'rules'>[] = [];

  if (/かわりに/.test(text)) {
    hints.push({
      id: 'replacement',
      label: '置換効果（「かわりに」）',
      summary:
        'イベント発生の瞬間に内容を書き換えます。1イベントにつき1回限り（連鎖不可）[609.3]、元イベント不発生のため元条件の誘発は起きません[609.4]。競合時は呪文自身の移動置換[609.8a]→ターン・プレイヤー優先[609.8]。',
      ruleIds: ['609.1a', '609.3', '609.4', '609.8', '609.8a'],
      tone: 'amber',
    });
  }

  if (
    /ターンの終わりに|次の自分のターンのはじめ|次の相手のターンの終わり|バトルの後|スレイヤー|その後/.test(
      text,
    )
  ) {
    hints.push({
      id: 'delayed',
      label: '遅延・継続効果（「後で」「その後」「ターン終了時」）',
      summary:
        '「その後」は原則直前の成否に依存せず可能な限り実行[101.3]。「バトルの後」(スレイヤー等)は「バトル中」効果消滅後[701.13c-d]、「ターンの終わりに」は[511.1]で誘発し「ターン中」効果はその直後に消滅[511.2]。',
      ruleIds: ['101.3', '110.3b', '500.3', '511.1', '511.2', '607.2', '701.13d'],
      tone: 'sky',
    });
  }

  if (/S・トリガー|シールド・トリガー|S・バック|G・ストライク|サバキZ/.test(text)) {
    hints.push({
      id: 'shield_trigger',
      label: 'S・トリガー／G・ストライク／S・バック／サバキZ',
      summary:
        '同時ブレイク時に手札へ加わる際に見せて同時宣言[509.5a-d]。解決は通常待機より最優先(TP→非TP)[101.4a-b]。解決中の追加ブレイクで発生したトリガー系は既存待機より先に解決[101.4g]。',
      ruleIds: ['101.4a', '101.4b', '101.4g', '112.3a', '509.5a', '509.5e'],
      tone: 'rose',
    });
  }

  if (
    /革命チェンジ|侵略|ニンジャ・ストライク|アタック・チャンス|無月の門|鬼タイム/.test(
      text,
    )
  ) {
    hints.push({
      id: 'declaration_required',
      label: '使用宣言が必要な誘発型能力（攻撃・ブロック時）',
      summary:
        '非公開ゾーン誘発能力はカードを見せて使用宣言して初めて誘発[603.2e-f]（公開ゾーンから使う場合も宣言必須）。攻撃時はTP一括宣言→TP解決→非TP宣言→非TP解決の順[506.3b-e]。',
      ruleIds: ['603.2e', '603.2f', '506.3b', '506.3d', '112.3c'],
      tone: 'indigo',
    });
  }

  if (/G-NEO|NEO進化|EXライフ|スター進化|進化/.test(text)) {
    hints.push({
      id: 'evolution_exlife',
      label: '進化・G-NEO・EXライフ・再構築',
      summary:
        '進化表出カード離脱時の下カード再構築は状況起因処理[703.4h]。G-NEO進化・EXライフの耐性は置換効果[609]のため、既に別置換されたイベントには連鎖不可[609.3]。',
      ruleIds: ['703.4h', '803.1', '609.3', '609.4'],
      tone: 'emerald',
    });
  }

  if (/コストを.*少なく|コストを支払わずに|コストを支払うかわりに|G・G・G|フシギバース/.test(text)) {
    hints.push({
      id: 'execution_cost',
      label: 'カードの実行宣言・コスト増減・保留状態',
      summary:
        '実行条件の変更やコスト増減の適用は宣言時に決定し、カードは保留状態へ移行[601.1a-b]。先に文明を支払い[601.1d]、次にコスト決定・支払い[601.1e-f]。墓地から唱えた呪文のチャージャー等置換は例外的に適用[409.2b]。',
      ruleIds: ['601.1a', '601.1b', '601.1d', '601.1e', '409.2a', '409.2b'],
      tone: 'purple',
    });
  }

  if (/能力.*無視|無視する/.test(text)) {
    hints.push({
      id: 'ignore_ability',
      label: '能力を無視する継続的効果',
      summary:
        '自己無視時は無視された状態で進行[608.4]。能力無視効果同士が相互ループする場合は、先にバトルゾーンへ置かれていたカード（または先解決の呪文効果）が優先[608.5]。',
      ruleIds: ['608.3c', '608.4', '608.5'],
      tone: 'purple',
    });
  }

  if (/深淵|封印/.test(text)) {
    hints.push({
      id: 'abyss_seal',
      label: '深淵ゾーン・封印ルール',
      summary:
        '深淵ゾーンに置かれたカードはサイキック・ドラグハート・GR含めゲーム中他ゾーンへ移動しない[410.4]。同文明コマンド登場時の封印解除は状況起因処理[703.4j]。',
      ruleIds: ['410.4', '703.4j', '701.23'],
      tone: 'indigo',
    });
  }

  return hints.map((h) => ({
    ...h,
    rules: resolveRuleRefs(db, h.ruleIds, 2),
  }));
}

/**
 * 公式FAQを検索・絞り込みする
 */
export function searchFaqs(
  db: RulebookDatabase | null,
  options: FaqSearchOptions,
): FaqRuling[] {
  if (!db) return [];

  const rawQuery = options.query.trim();
  const qaNumMatch = rawQuery.match(/^#?(\d{4,6})$/);
  const exactQaId = qaNumMatch ? qaNumMatch[1] : null;
  const normalizedQuery = rawQuery.replace(/#(\d{4,6})/g, '$1');

  const tokens = normalizeSearchText(normalizedQuery)
    .split(/\s+/)
    .filter(Boolean);
  const compactTokens = tokens.map((t) => normalizeCompactText(t)).filter(Boolean);

  const filtered = db.faqs.filter((faq) => {
    if (options.category && !faq.ruleCategories.includes(options.category)) {
      return false;
    }

    if (options.onlyCurrentDeck) {
      const hasIdHit =
        options.deckCardIds &&
        faq.matchedCardIds.some((id) => options.deckCardIds!.has(id));
      const hasNameHit =
        options.deckCardNamesCompact &&
        faq._search.cardsCompact.some((cn) =>
          options.deckCardNamesCompact!.has(cn),
        );
      if (!hasIdHit && !hasNameHit) return false;
    }

    if (tokens.length > 0) {
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        const ct = compactTokens[i];
        const hit =
          faq._search.allTextNorm.includes(t) ||
          (ct ? faq._search.allTextCompact.includes(ct) : false);
        if (!hit) return false;
      }
    }

    return true;
  });

  if (exactQaId) {
    filtered.sort((a, b) => {
      const aExact = a.qaId === exactQaId ? 0 : 1;
      const bExact = b.qaId === exactQaId ? 0 : 1;
      return aExact - bExact;
    });
  }

  return filtered;
}

/**
 * 公式総合ゲームルール（全788条）を検索・絞り込みする
 */
export function searchComprehensiveRules(
  db: RulebookDatabase | null,
  options: RuleSearchOptions,
): ComprehensiveRule[] {
  if (!db) return [];

  const rawQuery = options.query.trim();
  const tokens = normalizeSearchText(rawQuery).split(/\s+/).filter(Boolean);
  const compactTokens = tokens.map((t) => normalizeCompactText(t)).filter(Boolean);
  const isRuleNumQuery = /^\d{3}(?:\.\d+[a-z]?)?$/i.test(rawQuery);

  const filtered = db.rules.filter((rule) => {
    if (options.chapterNum && rule.chapterNum !== options.chapterNum) {
      return false;
    }
    if (options.tag && !rule.tags.includes(options.tag)) {
      return false;
    }
    if (tokens.length > 0) {
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        const ct = compactTokens[i];
        const hit =
          rule._search.ruleIdLower.startsWith(t) ||
          rule._search.textNorm.includes(t) ||
          (ct ? rule._search.textCompact.includes(ct) : false);
        if (!hit) return false;
      }
    }
    return true;
  });

  // 条文番号直接入力時は完全一致・前方一致を先頭へ
  if (isRuleNumQuery) {
    const qLower = rawQuery.toLowerCase();
    filtered.sort((a, b) => {
      const aExact = a._search.ruleIdLower === qLower ? 0 : a._search.ruleIdLower.startsWith(qLower) ? 1 : 2;
      const bExact = b._search.ruleIdLower === qLower ? 0 : b._search.ruleIdLower.startsWith(qLower) ? 1 : 2;
      return aExact - bExact;
    });
  }

  return filtered;
}
