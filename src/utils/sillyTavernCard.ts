/**
 * SillyTavern Character Card V2 (chara_card_v2) Parser, Serializer,
 * and Real Binary PNG `tEXt` (`chara`) Chunk Encoder/Decoder.
 */

export interface LorebookEntryV2 {
  id: number;
  keys: string[];
  secondary_keys?: string[];
  content: string;
  comment?: string;
  enabled: boolean;
  insertion_order: number;
  constant?: boolean;
  selective?: boolean;
  position?: 'before_char' | 'after_char';
}

export interface CharacterBookV2 {
  name?: string;
  description?: string;
  scan_depth?: number;
  token_budget?: number;
  recursive_scanning?: boolean;
  entries: LorebookEntryV2[];
}

export interface SillyTavernCardData {
  name: string;
  description: string;
  personality: string;
  scenario: string;
  first_mes: string;
  mes_example: string;
  creator_notes: string;
  system_prompt: string;
  post_history_instructions: string;
  alternate_greetings: string[];
  tags: string[];
  creator: string;
  character_version: string;
  character_book?: CharacterBookV2;
  extensions?: Record<string, unknown>;
}

export interface SillyTavernCardV2 {
  spec: 'chara_card_v2';
  spec_version: '2.0';
  data: SillyTavernCardData;
}

export function createEmptySillyTavernCard(): SillyTavernCardV2 {
  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: 'ตัวละครใหม่',
      description: '',
      personality: '',
      scenario: '',
      first_mes: '',
      mes_example: '',
      creator_notes: '',
      system_prompt: '',
      post_history_instructions: '',
      alternate_greetings: [],
      tags: [],
      creator: '',
      character_version: '1.0',
      character_book: {
        name: '',
        entries: [],
      },
      extensions: {},
    },
  };
}

export function normalizeToSillyTavernCardV2(raw: unknown): SillyTavernCardV2 {
  const base = createEmptySillyTavernCard();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const src =
    obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : obj;

  const rawBook = src.character_book as Record<string, unknown> | undefined;
  const rawEntries = Array.isArray(rawBook?.entries) ? rawBook!.entries : [];
  const entries: LorebookEntryV2[] = rawEntries
    .filter((e) => e && typeof e === 'object')
    .map((e, idx) => {
      const item = e as Record<string, unknown>;
      const keys = Array.isArray(item.keys)
        ? item.keys.map((k) => String(k).trim()).filter(Boolean)
        : typeof item.key === 'string'
        ? item.key.split(',').map((k) => k.trim()).filter(Boolean)
        : [];
      return {
        id: typeof item.id === 'number' ? item.id : idx + 1,
        keys,
        content: typeof item.content === 'string' ? item.content : '',
        comment: typeof item.comment === 'string' ? item.comment : '',
        enabled: item.enabled === undefined ? true : Boolean(item.enabled),
        insertion_order:
          typeof item.insertion_order === 'number' ? item.insertion_order : 100,
        constant: Boolean(item.constant),
        selective: Boolean(item.selective),
        position:
          item.position === 'before_char' || item.position === 'after_char'
            ? item.position
            : 'before_char',
      };
    });

  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: typeof src.name === 'string' ? src.name : base.data.name,
      description: typeof src.description === 'string' ? src.description : '',
      personality: typeof src.personality === 'string' ? src.personality : '',
      scenario: typeof src.scenario === 'string' ? src.scenario : '',
      first_mes: typeof src.first_mes === 'string' ? src.first_mes : '',
      mes_example: typeof src.mes_example === 'string' ? src.mes_example : '',
      creator_notes: typeof src.creator_notes === 'string' ? src.creator_notes : '',
      system_prompt: typeof src.system_prompt === 'string' ? src.system_prompt : '',
      post_history_instructions:
        typeof src.post_history_instructions === 'string'
          ? src.post_history_instructions
          : '',
      alternate_greetings: Array.isArray(src.alternate_greetings)
        ? src.alternate_greetings.map((g) => String(g))
        : [],
      tags: Array.isArray(src.tags)
        ? src.tags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      creator: typeof src.creator === 'string' ? src.creator : '',
      character_version:
        typeof src.character_version === 'string' && src.character_version.trim()
          ? src.character_version
          : '1.0',
      character_book: {
        name: typeof rawBook?.name === 'string' ? rawBook.name : '',
        entries,
      },
      extensions:
        src.extensions && typeof src.extensions === 'object'
          ? (src.extensions as Record<string, unknown>)
          : {},
    },
  };
}

// ============================================================
// UTF-8 Base64 Helpers (safe for Thai & Unicode)
// ============================================================

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

// ============================================================
// PNG Binary Chunk & CRC32 Implementation
// ============================================================

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function writeUint32BE(out: Uint8Array, offset: number, value: number): void {
  out[offset] = (value >>> 24) & 0xff;
  out[offset + 1] = (value >>> 16) & 0xff;
  out[offset + 2] = (value >>> 8) & 0xff;
  out[offset + 3] = value & 0xff;
}

function buildTextChunk(keyword: string, text: string): Uint8Array {
  const asciiEncoder = new TextEncoder();
  const keyBytes = asciiEncoder.encode(keyword);
  const valBytes = asciiEncoder.encode(text);
  const dataLen = keyBytes.length + 1 + valBytes.length;

  const chunk = new Uint8Array(4 + 4 + dataLen + 4);
  writeUint32BE(chunk, 0, dataLen);

  // Type "tEXt"
  chunk[4] = 0x74;
  chunk[5] = 0x45;
  chunk[6] = 0x58;
  chunk[7] = 0x74;

  chunk.set(keyBytes, 8);
  chunk[8 + keyBytes.length] = 0; // null separator
  chunk.set(valBytes, 8 + keyBytes.length + 1);

  const crc = crc32(chunk.subarray(4, 8 + dataLen));
  writeUint32BE(chunk, 8 + dataLen, crc);
  return chunk;
}

/**
 * Extracts a SillyTavern V2/V3 character card embedded inside a PNG file's `tEXt` (`chara` / `ccv3`) chunk.
 */
export function extractCardFromPngBuffer(
  buffer: ArrayBuffer
): { card: SillyTavernCardV2; rawChunkKey: string } | null {
  const bytes = new Uint8Array(buffer);
  if (!hasPngSignature(bytes)) return null;

  let offset = 8;
  let charaPayload: string | null = null;
  let ccv3Payload: string | null = null;

  while (offset + 12 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) break;

    if (type === 'tEXt') {
      const chunkData = bytes.subarray(dataStart, dataEnd);
      const nullIdx = chunkData.indexOf(0);
      if (nullIdx > 0) {
        const keyword = new TextDecoder('latin1').decode(chunkData.subarray(0, nullIdx));
        const val = new TextDecoder('latin1').decode(chunkData.subarray(nullIdx + 1));
        if (keyword === 'ccv3') ccv3Payload = val;
        else if (keyword === 'chara') charaPayload = val;
      }
    }

    offset = dataEnd + 4;
    if (type === 'IEND') break;
  }

  const chosen = ccv3Payload || charaPayload;
  if (!chosen) return null;

  try {
    const jsonStr = base64ToUtf8(chosen);
    const parsed = JSON.parse(jsonStr);
    return {
      card: normalizeToSillyTavernCardV2(parsed),
      rawChunkKey: ccv3Payload ? 'ccv3' : 'chara',
    };
  } catch {
    return null;
  }
}

/**
 * Generates a clean stylized fallback portrait PNG on Canvas if no cover image is uploaded.
 */
async function renderFallbackPortraitPngBytes(card: SillyTavernCardV2): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // Deep atmospheric indigo-gold card frame
  const grad = ctx.createLinearGradient(0, 0, 600, 900);
  grad.addColorStop(0, '#0c1326');
  grad.addColorStop(0.55, '#17223d');
  grad.addColorStop(1, '#090e1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 600, 900);

  // Subtle decorative orbital rings
  ctx.strokeStyle = 'rgba(229, 184, 105, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(300, 340, 175, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(300, 340, 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer border frame
  ctx.strokeStyle = 'rgba(229, 184, 105, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 544, 844);

  // Initial emblem
  const initial = (card.data.name.trim() || 'C').slice(0, 1).toUpperCase();
  ctx.fillStyle = 'rgba(229, 184, 105, 0.14)';
  ctx.beginPath();
  ctx.arc(300, 340, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229, 184, 105, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 74px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial, 300, 344);

  // Character Name
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 34px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
  ctx.fillText((card.data.name || 'Character').slice(0, 26), 300, 620);

  // Tags / Version subtitle
  const subtitle =
    card.data.tags.slice(0, 3).join(' · ') ||
    `SillyTavern V2 · v${card.data.character_version || '1.0'}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '400 18px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
  ctx.fillText(subtitle.slice(0, 44), 300, 668);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Failed to render portrait PNG');
  return new Uint8Array(await blob.arrayBuffer());
}

async function imageDataUrlToPngBytes(dataUrl: string): Promise<Uint8Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ไม่สามารถโหลดภาพปกได้'));
    el.src = dataUrl;
  });

  // Cap large uploaded images to max 1024px side to keep PNG cards snappy for SillyTavern
  const maxSide = 1024;
  let w = img.naturalWidth || 600;
  let h = img.naturalHeight || 900;
  if (w > maxSide || h > maxSide) {
    const scale = maxSide / Math.max(w, h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Failed to encode PNG image');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Produces a valid SillyTavern PNG Character Card with UTF-8 Base64 V2 JSON embedded
 * in a standards-compliant `tEXt` chunk (`chara`) right before `IEND`.
 */
export async function embedCardIntoPngBlob(
  coverDataUrl: string | null,
  card: SillyTavernCardV2
): Promise<Blob> {
  const pngBytes = coverDataUrl
    ? await imageDataUrlToPngBytes(coverDataUrl)
    : await renderFallbackPortraitPngBytes(card);

  if (!hasPngSignature(pngBytes)) {
    throw new Error('ข้อมูลภาพไม่ใช่ PNG ที่ถูกต้อง');
  }

  const payloadJson = JSON.stringify(card);
  const base64Payload = utf8ToBase64(payloadJson);
  const charaChunk = buildTextChunk('chara', base64Payload);

  // Rebuild PNG chunks, stripping any stale `chara` or `ccv3` `tEXt` chunk,
  // and injecting our fresh `chara` chunk immediately before `IEND`.
  const parts: Uint8Array[] = [PNG_SIGNATURE];
  let offset = 8;
  let injected = false;

  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset);
    const totalChunkLen = 12 + length;
    if (offset + totalChunkLen > pngBytes.length) break;

    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7]
    );

    const chunkSlice = pngBytes.subarray(offset, offset + totalChunkLen);

    let skipOldCardChunk = false;
    if (type === 'tEXt') {
      const dataSlice = pngBytes.subarray(offset + 8, offset + 8 + length);
      const nullIdx = dataSlice.indexOf(0);
      if (nullIdx > 0) {
        const key = new TextDecoder('latin1').decode(dataSlice.subarray(0, nullIdx));
        if (key === 'chara' || key === 'ccv3') {
          skipOldCardChunk = true;
        }
      }
    }

    if (type === 'IEND' && !injected) {
      parts.push(charaChunk);
      injected = true;
    }

    if (!skipOldCardChunk) {
      parts.push(chunkSlice);
    }

    offset += totalChunkLen;
    if (type === 'IEND') break;
  }

  if (!injected) {
    parts.push(charaChunk);
  }

  const totalBytes = parts.reduce((sum, p) => sum + p.length, 0);
  const finalBytes = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const part of parts) {
    finalBytes.set(part, cursor);
    cursor += part.length;
  }

  return new Blob([finalBytes], { type: 'image/png' });
}

export function slugifyCardFilename(name: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'character-card';
}
