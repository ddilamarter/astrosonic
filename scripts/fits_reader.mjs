/**
 * Minimal zero-dependency FITS reader.
 * Parses header cards (2880-byte blocks, 80-character cards) and extracts scalar numeric columns from
 * BINTABLE extensions. FITS data is big-endian. Supports scalar L, B, I, J, K, E, D columns; TSCAL/TZERO applied.
 * Vector (repeat > 1) and character columns are skipped but their bytes are still counted for row layout.
 */

const BLOCK = 2880;
const CARD = 80;
const TFORM_BYTES = { L: 1, B: 1, I: 2, J: 4, K: 8, E: 4, D: 8 };
const TFORM_READ = {
  L: (b, o) => (b[o] === 84 ? 1 : 0),
  B: (b, o) => b.readUInt8(o),
  I: (b, o) => b.readInt16BE(o),
  J: (b, o) => b.readInt32BE(o),
  K: (b, o) => Number(b.readBigInt64BE(o)),
  E: (b, o) => b.readFloatBE(o),
  D: (b, o) => b.readDoubleBE(o),
};

function parseCardValue(raw) {
  const s = raw.trimStart();
  if (s.startsWith("'")) {
    const end = s.indexOf("'", 1);
    return s.slice(1, end === -1 ? s.length : end).trimEnd();
  }
  const v = s.split('/')[0].trim();
  if (v === 'T') return true;
  if (v === 'F') return false;
  const n = Number(v);
  return Number.isFinite(n) ? n : v;
}

/** Reads consecutive header blocks starting at `offset` until END. Returns the header map and the data start offset. */
export function readFitsHeader(buf, offset) {
  const header = {};
  let pos = offset;
  for (;;) {
    if (pos + BLOCK > buf.length) throw new Error('FITS header block is truncated');
    let ended = false;
    for (let c = pos; c < pos + BLOCK; c += CARD) {
      const card = buf.toString('latin1', c, c + CARD);
      if (card.slice(0, 3) === 'END' && card.slice(3).trim() === '') {
        ended = true;
        break;
      }
      if (card[8] === '=') header[card.slice(0, 8).trim()] = parseCardValue(card.slice(10));
    }
    pos += BLOCK;
    if (ended) return { header, dataStart: pos };
  }
}

/** Unpadded data size in bytes for a header (primary or extension). */
function dataBytes(h) {
  if (!h.NAXIS) return 0;
  let n = h.BITPIX ? Math.abs(h.BITPIX) / 8 : 1;
  for (let i = 1; i <= h.NAXIS; i++) n *= h[`NAXIS${i}`];
  return (n + (h.PCOUNT || 0)) * (h.GCOUNT ?? 1);
}

function parseBinTable(buf, h, dataStart) {
  const nrows = h.NAXIS2;
  const rowBytes = h.NAXIS1;
  if (dataStart + nrows * rowBytes > buf.length) throw new Error('BINTABLE data extends past end of file');
  const cols = [];
  let off = 0;
  for (let i = 1; i <= h.TFIELDS; i++) {
    const tform = String(h[`TFORM${i}`] ?? '').trim();
    const m = /^(\d*)([LBIJKEDA])/.exec(tform);
    if (!m) throw new Error(`unsupported TFORM${i}=${tform}`);
    const repeat = m[1] === '' ? 1 : Number(m[1]);
    const code = m[2];
    const width = code === 'A' ? repeat : TFORM_BYTES[code] * repeat;
    const name = h[`TTYPE${i}`];
    if (code !== 'A' && repeat === 1 && name) {
      cols.push({ name, code, off, scale: h[`TSCAL${i}`] ?? 1, zero: h[`TZERO${i}`] ?? 0 });
    }
    off += width;
  }
  if (off !== rowBytes) throw new Error(`column widths sum to ${off}, NAXIS1 is ${rowBytes}`);
  const columns = {};
  for (const c of cols) columns[c.name] = new Float64Array(nrows);
  for (let r = 0; r < nrows; r++) {
    const base = dataStart + r * rowBytes;
    for (const c of cols) columns[c.name][r] = TFORM_READ[c.code](buf, base + c.off) * c.scale + c.zero;
  }
  return { header: h, nrows, columns };
}

/** Returns the first BINTABLE extension (or the one named by `extName`) as { header, nrows, columns }. */
export function readFitsBinTable(buf, extName) {
  let pos = 0;
  while (pos < buf.length) {
    const { header, dataStart } = readFitsHeader(buf, pos);
    if (header.XTENSION === 'BINTABLE' && (extName === undefined || header.EXTNAME === extName)) {
      return parseBinTable(buf, header, dataStart);
    }
    pos = dataStart + Math.ceil(dataBytes(header) / BLOCK) * BLOCK;
  }
  throw new Error(`BINTABLE${extName ? ` ${extName}` : ''} not found`);
}
