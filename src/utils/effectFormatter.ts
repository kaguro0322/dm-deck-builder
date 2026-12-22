/**
 * デュエル・マスターズ カード効果テキストの構造化フォーマッター
 *
 * マスターCSVの「カード効果」は改行なし・半角スペース連結で格納されているため、
 * 括弧（注釈）・カギ括弧・カード名《》・コストアイコン[]の内部を壊さずに、
 * 面区切り（/ [面名]）・能力ブロック区切り・選択肢（▶/►）を正確に分割する。
 */

/** 能力1行の種別 */
export interface FormattedEffectLine {
  kind: 'ability' | 'choice';
  text: string;
}

/** 複数面カード（ツインパクト・サイキック・ハイパーモード等）の1面セクション */
export interface FormattedEffectSection {
  label: string | null;
  lines: FormattedEffectLine[];
}

/** 注釈（リマインダーテキスト）の色分け表示用セグメント */
export interface ReminderTextSegment {
  text: string;
  isReminder: boolean;
}

/**
 * 単独で1つの能力ブロックを構成するキーワード末尾パターン
 * （句点「。」も注釈括弧も付かない単独キーワードの直後で改行する）
 */
const STANDALONE_ABILITY_END_RE =
  /(?:ブレイカー|ブロッカー|スピードアタッカー|マッハファイター|スレイヤー|ジャストダイバー|ガードマン|S・トリガー(?:・プラス)?|シールド・トリガー(?:・プラス)?|G・ストライク|S・バック|EXライフ|チャージャー|サイレントスキル|サバイバー|ウェーブストライカー|シンパシー|ステルス|メタモーフ|ターボラッシュ|アクセル|G・ゼロ|ニンジャ・ストライク\s*\d+|アタック・チャンス|サバキZ|鬼タイム|キズナ(?:プラス)?|シビルカウント\s*\d+|パワーアタッカー\s*[+＋]\d+|マナ進化|墓地進化|手札進化|デッキ進化|シールド進化|超無限進化|NEO進化|G-NEO進化|スター進化|S-MAX進化|エターナル・Ω|ウルトラ・セイバー|セイバー|タップイン|シールド・セイバー|ギャラクシールド\s*\d+|ムゲンクライム\s*\d+|フシギバース\s*\d+|キリフダッシュ\s*\d+|鬼エンド|バズレンダ\s*\d+|ビビッドロー\s*\d+|マジボンバー\s*\d+|アビスラッシュ|メクレイド\s*\d+|ヨビニオン|ハイパーエナジー|ハイパー化|Zラッシュ|ナイトラッシュ|D・D・D|DDD)$/;

/**
 * 1面分の効果テキストを能力ブロック・選択肢単位に分割する
 */
export function splitSingleFaceEffectLines(raw: string): FormattedEffectLine[] {
  if (!raw) return [];
  const s = raw.replace(/\r\n/g, '\n').trim();
  if (!s) return [];

  const lines: FormattedEffectLine[] = [];
  let buf = '';
  let dParen = 0;
  let dAngle = 0;
  let dQuote = 0;
  let dBracket = 0;

  const flush = () => {
    const trimmed = buf.trim();
    if (!trimmed) {
      buf = '';
      return;
    }
    const isChoice = /^[▶►]/.test(trimmed);
    lines.push({
      kind: isChoice ? 'choice' : 'ability',
      text: trimmed,
    });
    buf = '';
  };

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\n') {
      flush();
      dParen = 0;
      dAngle = 0;
      dQuote = 0;
      dBracket = 0;
      continue;
    }

    // 括弧外で選択肢マーク ▶ / ► が出現したら新しい選択肢行を開始
    if (
      (ch === '▶' || ch === '►') &&
      dParen === 0 &&
      dAngle === 0 &&
      dQuote === 0 &&
      dBracket === 0
    ) {
      flush();
      buf += ch;
      continue;
    }

    if (ch === '(' || ch === '（') dParen++;
    else if (ch === ')' || ch === '）') dParen = Math.max(0, dParen - 1);
    else if (ch === '《') dAngle++;
    else if (ch === '》') dAngle = Math.max(0, dAngle - 1);
    else if (ch === '「') dQuote++;
    else if (ch === '」') dQuote = Math.max(0, dQuote - 1);
    else if (ch === '[') dBracket++;
    else if (ch === ']') dBracket = Math.max(0, dBracket - 1);

    if (
      ch === ' ' &&
      dParen === 0 &&
      dAngle === 0 &&
      dQuote === 0 &&
      dBracket === 0
    ) {
      const trimmedBuf = buf.trimEnd();
      const prev = trimmedBuf[trimmedBuf.length - 1] || '';
      const next = s[i + 1] || '';

      // 改行を禁止する直後文字（注釈開始・コストアイコン・+数値・助詞・句読点など）
      const blockedNext = /^[\(（\[+＋、。をがのにへとでも]/.test(next);
      const shouldBreak =
        !blockedNext &&
        (prev === '。' ||
          prev === ')' ||
          prev === '）' ||
          prev === ']' ||
          STANDALONE_ABILITY_END_RE.test(trimmedBuf));

      if (shouldBreak) {
        flush();
        continue;
      }
    }

    buf += ch;
  }

  flush();
  return lines;
}

/**
 * カード効果全文を複数面セクション＋能力行へ構造化する
 */
export function parseCardEffectSections(
  rawEffect: string,
): FormattedEffectSection[] {
  if (!rawEffect || !rawEffect.trim()) return [];

  const rawSegments = rawEffect.split(/ \/ (?=\[)/);
  const labelCounts = new Map<string, number>();

  const preliminary = rawSegments.map((seg) => {
    const trimmed = seg.trim();
    const match = trimmed.match(/^\[([^\]]+)\]\s*(.*)$/s);
    if (match) {
      const rawLabel = match[1].trim();
      const body = match[2].trim();
      labelCounts.set(rawLabel, (labelCounts.get(rawLabel) ?? 0) + 1);
      return { rawLabel, body };
    }
    return { rawLabel: null as string | null, body: trimmed };
  });

  const seenCounts = new Map<string, number>();
  return preliminary
    .map(({ rawLabel, body }) => {
      let displayLabel = rawLabel;
      if (rawLabel && (labelCounts.get(rawLabel) ?? 0) >= 2) {
        const idx = (seenCounts.get(rawLabel) ?? 0) + 1;
        seenCounts.set(rawLabel, idx);
        // ハイパーモード等で同名ラベルが2回並ぶ場合は第1面・第2面を明示
        displayLabel =
          idx === 1
            ? `${rawLabel}（通常）`
            : `${rawLabel}（ハイパーモード / 第${idx}面）`;
      }
      return {
        label: displayLabel,
        lines: splitSingleFaceEffectLines(body),
      };
    })
    .filter((sec) => sec.lines.length > 0 || Boolean(sec.label));
}

/**
 * 1行の能力テキストから、注釈括弧（リマインダーテキスト）を分離する。
 * 「W(ダブル)・ブレイカー」のような短い読み仮名括弧は通常テキストとして扱う。
 */
export function splitReminderSegments(line: string): ReminderTextSegment[] {
  if (!line) return [];
  const segments: ReminderTextSegment[] = [];
  let normalBuf = '';
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    if (ch === '(' || ch === '（') {
      const closeCh = ch === '(' ? ')' : '）';
      let depth = 1;
      let j = i + 1;
      while (j < line.length && depth > 0) {
        if (line[j] === '(' || line[j] === '（') depth++;
        else if (line[j] === ')' || line[j] === '）') depth--;
        j++;
      }
      if (depth === 0) {
        const parenChunk = line.slice(i, j);
        const innerLen = parenChunk.length - 2;
        // 8文字以上、または句読点を含む括弧をリマインダーテキストとみなす
        const isReminder =
          innerLen >= 8 || /[。、]/.test(parenChunk) || parenChunk.endsWith(closeCh) && innerLen >= 7;
        if (isReminder) {
          if (normalBuf) {
            segments.push({ text: normalBuf, isReminder: false });
            normalBuf = '';
          }
          segments.push({ text: parenChunk, isReminder: true });
          i = j;
          continue;
        }
      }
    }
    normalBuf += ch;
    i++;
  }

  if (normalBuf) {
    segments.push({ text: normalBuf, isReminder: false });
  }
  return segments;
}

/**
 * プレーンテキスト（改行整形済み）へ変換する（コピーや簡易プレビュー用）
 */
export function formatCardEffectPlainText(rawEffect: string): string {
  const sections = parseCardEffectSections(rawEffect);
  if (sections.length === 0) return '';
  return sections
    .map((sec) => {
      const header = sec.label ? `【${sec.label}】\n` : '';
      const body = sec.lines
        .map((l) => (l.kind === 'choice' ? `  ${l.text}` : `■ ${l.text}`))
        .join('\n');
      return `${header}${body}`;
    })
    .join('\n\n');
}
