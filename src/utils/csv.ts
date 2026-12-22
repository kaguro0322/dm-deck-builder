/**
 * RFC 4180 準拠の軽量CSVパーサー（引用符内の改行・カンマ・二重引用符エスケープに完全対応）
 */
export function parseCsvText(input: string): string[][] {
  // 先頭 BOM を除去
  const text = input.startsWith('\uFEFF') ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (i + 1 < text.length && text[i + 1] === '\n') {
          i++;
        }
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  // 最終行を追加（末尾が空行でない場合）
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/**
 * CSVセル値を安全にエスケープする
 */
export function escapeCsvCell(value: string): string {
  if (
    value.includes(',') ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * 2次元文字列配列をCSV文字列へ変換する（CRLF改行・任意BOM付与）
 */
export function stringifyCsvRows(
  rows: string[][],
  options: { withBom?: boolean } = {},
): string {
  const body = rows
    .map((r) => r.map((cell) => escapeCsvCell(cell ?? '')).join(','))
    .join('\r\n');
  return options.withBom ? `\uFEFF${body}` : body;
}

/**
 * ArrayBuffer を UTF-8（BOMあり/なし）または Shift-JIS として自動デコードする
 */
export function decodeCsvArrayBuffer(buffer: ArrayBuffer): {
  text: string;
  encoding: 'utf-8-bom' | 'utf-8' | 'shift-jis';
} {
  const bytes = new Uint8Array(buffer);

  // UTF-8 BOM (EF BB BF)
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    const decoder = new TextDecoder('utf-8');
    return { text: decoder.decode(bytes.subarray(3)), encoding: 'utf-8-bom' };
  }

  // 厳密 UTF-8 を試行
  try {
    const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
    return { text: utf8Decoder.decode(bytes), encoding: 'utf-8' };
  } catch {
    // 失敗したら Shift-JIS（ブラウザ標準 TextDecoder の shift_jis を利用）
    const sjisDecoder = new TextDecoder('shift_jis');
    return { text: sjisDecoder.decode(bytes), encoding: 'shift-jis' };
  }
}
