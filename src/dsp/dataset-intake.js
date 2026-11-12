/**
 * Celestial Data Ingestion: zero-dependency scientific file parser + normalizer.
 *
 * Supported inputs: CSV / TSV / TXT (delimited text) and binary FITS
 * (Primary HDU 1D/2D arrays + BINTABLE light-curve extensions).
 *
 * Pipeline: parse -> (time-order) -> cleanData() -> 2048-point Float32Array in [0, 1].
 * Pure functions only (no DOM / audio / store access).
 */

export const STANDARD_POINTS = 2048;

const FITS_BLOCK = 2880;
const FITS_CARD = 80;

const TIME_KEYWORDS = ['time', 'bjd', 'hjd', 'mjd', 'epoch', 'date'];
const VALUE_KEYWORDS = ['pdcsap_flux', 'sap_flux', 'flux', 'magnitude', 'mag', 'intensity', 'strain'];

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function median(arr) {
  const a = Float64Array.from(arr).sort(); // typed-array sort is numeric
  const n = a.length;
  if (n === 0) return 0;
  return n % 2 ? a[(n - 1) >> 1] : 0.5 * (a[n / 2 - 1] + a[n / 2]);
}

/** Linear interpolation across NaN gaps in place; edge gaps take the nearest valid value. */
function fillGaps(x) {
  const n = x.length;
  let first = -1;
  for (let i = 0; i < n; i++) {
    if (!Number.isNaN(x[i])) { first = i; break; }
  }
  if (first < 0) return false;
  for (let i = 0; i < first; i++) x[i] = x[first];

  let prev = first;
  for (let i = first + 1; i < n; i++) {
    if (Number.isNaN(x[i])) continue;
    if (i - prev > 1) {
      const a = x[prev];
      const b = x[i];
      const span = i - prev;
      for (let k = prev + 1; k < i; k++) x[k] = a + ((b - a) * (k - prev)) / span;
    }
    prev = i;
  }
  for (let i = prev + 1; i < n; i++) x[i] = x[prev];
  return true;
}

/**
 * 3-sigma clipping against a leave-one-out rolling mean and sigma
 * (the tested sample is excluded from its own statistics so a spike cannot mask itself).
 * Flagged samples become NaN (caller re-interpolates). Returns the outlier count.
 */
function sigmaClip(x, k, win) {
  const n = x.length;
  if (n < 5) return 0;
  let w = Math.min(n, Math.max(5, Math.floor(win)));
  if (w % 2 === 0) w -= 1;
  const half = (w - 1) >> 1;

  // Prefix sums on a globally-centred copy keep the variance numerically stable.
  const g = median(x);
  const p1 = new Float64Array(n + 1);
  const p2 = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const d = x[i] - g;
    p1[i + 1] = p1[i] + d;
    p2[i + 1] = p2[i] + d * d;
  }

  const flagged = [];
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(n - 1, i + half);
    const cnt = hi - lo; // window size minus the centre sample
    if (cnt < 3) continue;
    const d = x[i] - g;
    const s1 = p1[hi + 1] - p1[lo] - d;
    const s2 = p2[hi + 1] - p2[lo] - d * d;
    const mean = s1 / cnt;
    const sd = Math.sqrt(Math.max(0, s2 / cnt - mean * mean));
    // Leave-one-out local level: tracks slow trends / transits, so only isolated spikes exceed k*sigma.
    if (Math.abs(d - mean) > k * sd + 1e-12) flagged.push(i);
  }
  for (let j = 0; j < flagged.length; j++) x[flagged[j]] = NaN;
  return flagged.length;
}

/** Box-average decimation when oversampled, linear interpolation when undersampled. */
function resample(x, target) {
  const n = x.length;
  const out = new Float64Array(target);
  if (n === 1) { out.fill(x[0]); return out; }
  if (n >= target) {
    for (let j = 0; j < target; j++) {
      const i0 = Math.floor((j * n) / target);
      const i1 = Math.min(n, Math.max(i0 + 1, Math.ceil(((j + 1) * n) / target)));
      let sum = 0;
      for (let i = i0; i < i1; i++) sum += x[i];
      out[j] = sum / (i1 - i0);
    }
    return out;
  }
  for (let j = 0; j < target; j++) {
    const pos = (j * (n - 1)) / (target - 1);
    const i0 = Math.floor(pos);
    const i1 = Math.min(n - 1, i0 + 1);
    const f = pos - i0;
    out[j] = x[i0] * (1 - f) + x[i1] * f;
  }
  return out;
}

/** Drops rows with a non-finite time and orders by time when the series is not already monotonic. 
 * Fallback: if all timestamps are non-numeric (e.g., ISO date strings), preserve sequential row order. */
function orderByTime(time, values) {
  if (!time) return values;
  
  // Check if we have any finite numeric timestamps
  const idx = [];
  for (let i = 0; i < values.length; i++) {
    if (Number.isFinite(time[i])) idx.push(i);
  }
  
  // Fallback: if no numeric timestamps exist, preserve original sequential order
  if (idx.length === 0) {
    return values;
  }
  
  let sorted = true;
  for (let j = 1; j < idx.length; j++) {
    if (time[idx[j]] < time[idx[j - 1]]) { sorted = false; break; }
  }
  if (!sorted) idx.sort((a, b) => time[a] - time[b]);
  const out = new Float64Array(idx.length);
  for (let j = 0; j < idx.length; j++) out[j] = values[idx[j]];
  return out;
}

/* ------------------------------------------------------------------ */
/* Normalizer                                                          */
/* ------------------------------------------------------------------ */

/**
 * @param {ArrayLike<number>} rawValues
 * @param {{invert?:boolean, sigma?:number, window?:number, targetLength?:number,
 *          detectedFormat?:string, primaryColumn?:string|null, timeColumn?:string|null,
 *          availableColumns?:Array<{index:number,name:string,isDefault:boolean}>,
 *          selectedColumnIndex?:number}} options
 * @returns {{points:Float32Array, originalCount:number, outlierCount:number, detectedFormat:string,
 *            primaryColumn:string|null, timeColumn:string|null, dynamicRange:{min:number,max:number},
 *            availableColumns:Array<{index:number,name:string,isDefault:boolean}>, selectedColumnIndex:number}}
 */
export function cleanData(rawValues, options = {}) {
  const {
    invert = false,
    sigma = 3,
    window: win = 101,
    targetLength = STANDARD_POINTS,
    detectedFormat = 'unknown',
    primaryColumn = null,
    timeColumn = null,
    availableColumns = [],
    selectedColumnIndex = -1,
    rawRows = null,
    parseNumberToken = null,
    fitsTableMeta = null
  } = options;

  const originalCount = rawValues ? rawValues.length : 0;
  const work = new Float64Array(originalCount);
  for (let i = 0; i < originalCount; i++) {
    const v = rawValues[i];
    work[i] = typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  }

  const result = (points, outlierCount, min, max) => ({
    points,
    originalCount,
    outlierCount,
    detectedFormat,
    primaryColumn,
    timeColumn,
    availableColumns,
    selectedColumnIndex,
    dynamicRange: { min, max },
    rawRows,
    parseNumberToken,
    fitsTableMeta
  });

  if (!fillGaps(work)) {
    console.warn('DatasetIntake: Falling back to 0.5 dummy buffer; no valid numeric samples found.');
    return result(new Float32Array(targetLength).fill(0.5), 0, 0, 0);
  }

  const outlierCount = sigmaClip(work, sigma, win);
  if (outlierCount > 0) fillGaps(work);

  const resampled = resample(work, targetLength);
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < targetLength; i++) {
    if (resampled[i] < min) min = resampled[i];
    if (resampled[i] > max) max = resampled[i];
  }

  const points = new Float32Array(targetLength);
  const span = max - min;
  for (let i = 0; i < targetLength; i++) {
    let s = span > 0 ? (resampled[i] - min) / span : 0.5;
    if (invert) s = 1.0 - s;
    points[i] = Math.min(1, Math.max(0, s));
  }
  return result(points, outlierCount, min, max);
}

/* ------------------------------------------------------------------ */
/* Text parser (CSV / TSV / TXT)                                       */
/* ------------------------------------------------------------------ */

const NULL_TOKEN = /^(nan|null|na|n\/a|--|none)$/i;

function stripQuotes(s) {
  return String(s).trim().replace(/^["']|["']$/g, '');
}

function parseNumberToken(tok) {
  if (tok == null) return NaN;
  const t = stripQuotes(tok);
  if (t === '' || NULL_TOKEN.test(t)) return NaN;
  const v = Number(t);
  return Number.isFinite(v) ? v : NaN;
}

function findHeaderColumn(names, keywords) {
  for (const kw of keywords) {
    const exact = names.indexOf(kw);
    if (exact >= 0) return exact;
  }
  for (const kw of keywords) {
    const partial = names.findIndex((n) => n.includes(kw));
    if (partial >= 0) return partial;
  }
  return -1;
}

export function parseTextDataset(text, hintFormat = 'TXT') {
  const rows = [];
  for (const raw of String(text).split(/\r\n|\n|\r/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    rows.push(line);
  }
  if (rows.length === 0) throw new Error('No data rows found in text file.');

  const sample = rows.slice(0, 20).join('\n');
  let splitter = /\s+/;
  let format = hintFormat;
  if (sample.includes('\t')) { splitter = /\t/; if (format === 'TXT') format = 'TSV'; }
  else if (sample.includes(',')) { splitter = /,/; if (format === 'TXT') format = 'CSV'; }
  else if (sample.includes(';')) splitter = /;/;
  const split = (line) => line.split(splitter).map((c) => c.trim());

  // A first row containing any non-numeric, non-null cell is a header.
  let start = 0;
  let names = null;
  const firstCells = split(rows[0]);
  const hasHeader = firstCells.some((c) => {
    const bare = stripQuotes(c);
    return bare !== '' && !NULL_TOKEN.test(bare) && Number.isNaN(parseNumberToken(bare));
  });
  if (hasHeader) {
    names = firstCells.map((c) => stripQuotes(c).toLowerCase());
    start = 1;
  }

  const body = rows.slice(start).map(split);
  if (body.length === 0) throw new Error('Header found but no data rows follow.');
  const ncols = body.reduce((m, r) => Math.max(m, r.length), 0);

  let timeIdx = -1;
  let valueIdx = -1;
  if (names) {
    timeIdx = findHeaderColumn(names, TIME_KEYWORDS);
    valueIdx = findHeaderColumn(names.map((n, i) => (i === timeIdx ? '' : n)), VALUE_KEYWORDS);
    if (valueIdx < 0) {
      // Unrecognised header: first non-time column carries the value (col 0 = time if 2+ columns).
      if (timeIdx < 0 && ncols >= 2) timeIdx = 0;
      valueIdx = names.findIndex((_, i) => i !== timeIdx);
    }
  } else if (ncols >= 2) {
    timeIdx = 0;
    valueIdx = 1;
  } else {
    valueIdx = 0;
  }
  if (valueIdx < 0 || valueIdx >= ncols) throw new Error('Could not locate a value column.');

  const values = new Float64Array(body.length);
  const time = timeIdx >= 0 ? new Float64Array(body.length) : null;
  for (let i = 0; i < body.length; i++) {
    values[i] = parseNumberToken(body[i][valueIdx]);
    if (time) time[i] = parseNumberToken(body[i][timeIdx]);
  }

  const label = (i) => (names ? (names[i] || `column ${i}`) : `column ${i}`);

  // Multi-column metadata: detect all numeric columns for user selection
  const availableColumns = [];
  for (let c = 0; c < ncols; c++) {
    if (c === timeIdx) continue; // skip time column
    const colLabel = label(c);
    // Check if column contains numeric data (sample first 10 rows)
    const sampleSize = Math.min(10, body.length);
    let numericCount = 0;
    for (let r = 0; r < sampleSize; r++) {
      if (!Number.isNaN(parseNumberToken(body[r][c] || ''))) numericCount++;
    }
    if (numericCount >= sampleSize * 0.8) { // 80% numeric threshold
      availableColumns.push({ index: c, name: colLabel, isDefault: c === valueIdx });
    }
  }

  return {
    values: orderByTime(time, values),
    detectedFormat: format,
    primaryColumn: label(valueIdx),
    timeColumn: timeIdx >= 0 ? label(timeIdx) : null,
    availableColumns, // NEW: column metadata for multi-column selector
    selectedColumnIndex: valueIdx, // NEW: track which column was selected
    rawRows: body, // NEW: preserve raw data for re-parsing different columns
    header: names,
    timeIdx,
    parseNumberToken // NEW: expose parser for column switching
  };
}

/* ------------------------------------------------------------------ */
/* FITS parser (native DataView, big-endian)                           */
/* ------------------------------------------------------------------ */

function asciiSlice(bytes, off, len) {
  let s = '';
  for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[off + i]);
  return s;
}

function parseCardValue(raw) {
  const s = raw.replace(/^\s+/, '');
  if (s.startsWith("'")) {
    let out = '';
    let i = 1;
    while (i < s.length) {
      if (s[i] === "'") {
        if (s[i + 1] === "'") { out += "'"; i += 2; continue; }
        break;
      }
      out += s[i++];
    }
    return out.replace(/\s+$/, '');
  }
  const slash = s.indexOf('/');
  const v = (slash >= 0 ? s.slice(0, slash) : s).trim();
  if (v === 'T') return true;
  if (v === 'F') return false;
  const num = Number(v.replace(/[dD]/, 'E'));
  return Number.isNaN(num) ? v : num;
}

/** Reads 2880-byte header blocks (80-char cards) until END. */
function readFitsHeader(bytes, offset) {
  const header = {};
  let pos = offset;
  let ended = false;
  while (!ended) {
    if (pos + FITS_BLOCK > bytes.length) throw new Error('FITS header is truncated (no END card).');
    for (let c = 0; c < FITS_BLOCK / FITS_CARD; c++) {
      const card = asciiSlice(bytes, pos + c * FITS_CARD, FITS_CARD);
      const key = card.slice(0, 8).trim();
      if (key === 'END') { ended = true; break; }
      if (card.slice(8, 10) === '= ') header[key] = parseCardValue(card.slice(10));
    }
    pos += FITS_BLOCK;
  }
  return { header, dataStart: pos };
}

function fitsDataBytes(h) {
  const naxis = Number(h.NAXIS) || 0;
  if (naxis === 0) return 0;
  let elements = 1;
  for (let i = 1; i <= naxis; i++) elements *= Number(h[`NAXIS${i}`]) || 0;
  const gcount = Number(h.GCOUNT) || 1;
  const pcount = Number(h.PCOUNT) || 0;
  return (Math.abs(Number(h.BITPIX)) / 8) * gcount * (pcount + elements);
}

function readImageElement(view, bitpix, off) {
  switch (bitpix) {
    case 8: return view.getUint8(off);
    case 16: return view.getInt16(off, false);
    case 32: return view.getInt32(off, false);
    case 64: return Number(view.getBigInt64(off, false));
    case -32: return view.getFloat32(off, false);
    case -64: return view.getFloat64(off, false);
    default: throw new Error(`Unsupported FITS BITPIX ${bitpix}.`);
  }
}

function readPrimaryArray(view, h, dataStart) {
  const bitpix = Number(h.BITPIX);
  const bytesPer = Math.abs(bitpix) / 8;
  const n1 = Number(h.NAXIS1) || 0;
  let rows = 1;
  for (let i = 2; i <= Number(h.NAXIS); i++) rows *= Number(h[`NAXIS${i}`]) || 1;
  if (n1 === 0) throw new Error('FITS primary array is empty.');
  const bscale = h.BSCALE != null ? Number(h.BSCALE) : 1;
  const bzero = h.BZERO != null ? Number(h.BZERO) : 0;

  const out = new Float64Array(n1);
  if (rows === 1) {
    for (let x = 0; x < n1; x++) out[x] = readImageElement(view, bitpix, dataStart + x * bytesPer) * bscale + bzero;
    return out;
  }
  // 2D+ arrays are collapsed to a 1D profile along NAXIS1 by averaging the remaining axes.
  for (let x = 0; x < n1; x++) {
    let sum = 0;
    let cnt = 0;
    for (let r = 0; r < rows; r++) {
      const v = readImageElement(view, bitpix, dataStart + (r * n1 + x) * bytesPer) * bscale + bzero;
      if (Number.isFinite(v)) { sum += v; cnt++; }
    }
    out[x] = cnt ? sum / cnt : NaN;
  }
  return out;
}

const TFORM_SIZE = { L: 1, B: 1, I: 2, J: 4, K: 8, A: 1, E: 4, D: 8, C: 8, M: 16, P: 8, Q: 16 };

function parseTableFields(h) {
  const nf = Number(h.TFIELDS) || 0;
  const fields = [];
  let offset = 0;
  for (let i = 1; i <= nf; i++) {
    const tform = String(h[`TFORM${i}`] || '');
    const m = /^\s*(\d*)\s*([A-Za-z])/.exec(tform);
    if (!m) throw new Error(`Unreadable TFORM${i} "${tform}".`);
    const repeat = m[1] === '' ? 1 : parseInt(m[1], 10);
    const code = m[2].toUpperCase();
    const bytes = code === 'X' ? Math.ceil(repeat / 8) : repeat * (TFORM_SIZE[code] || 0);
    fields.push({
      name: String(h[`TTYPE${i}`] || `COL${i}`).trim().toUpperCase(),
      code,
      repeat,
      offset,
      scale: h[`TSCAL${i}`] != null ? Number(h[`TSCAL${i}`]) : 1,
      zero: h[`TZERO${i}`] != null ? Number(h[`TZERO${i}`]) : 0,
      nullVal: h[`TNULL${i}`] != null ? Number(h[`TNULL${i}`]) : null
    });
    offset += bytes;
  }
  return fields;
}

function readTableValue(view, off, f) {
  if (f.repeat < 1) return NaN;
  let v;
  switch (f.code) {
    case 'L': { const b = view.getUint8(off); v = b === 84 ? 1 : (b === 70 ? 0 : NaN); break; }
    case 'B': v = view.getUint8(off); break;
    case 'I': v = view.getInt16(off, false); break;
    case 'J': v = view.getInt32(off, false); break;
    case 'K': v = Number(view.getBigInt64(off, false)); break;
    case 'E': v = view.getFloat32(off, false); break;
    case 'D': v = view.getFloat64(off, false); break;
    default: return NaN;
  }
  if (f.nullVal !== null && v === f.nullVal) return NaN;
  return v * f.scale + f.zero;
}

function pickTableColumns(fields) {
  const names = fields.map((f) => f.name);
  let timeIdx = names.indexOf('TIME');
  if (timeIdx < 0) timeIdx = names.findIndex((n) => /(TIME|BJD|HJD|MJD)/.test(n));

  let valueIdx = -1;
  for (const key of ['PDCSAP_FLUX', 'SAP_FLUX', 'FLUX']) {
    valueIdx = names.indexOf(key);
    if (valueIdx >= 0) break;
  }
  if (valueIdx < 0) valueIdx = names.findIndex((n, i) => i !== timeIdx && n.includes('FLUX'));
  if (valueIdx < 0) valueIdx = names.findIndex((n, i) => i !== timeIdx && /(MAG|RATE|COUNTS|STRAIN|INTENSITY)/.test(n));
  return { timeIdx, valueIdx };
}

export function isFitsBuffer(buffer) {
  if (!buffer || buffer.byteLength < 30) return false;
  return asciiSlice(new Uint8Array(buffer, 0, 9), 0, 9) === 'SIMPLE  =';
}

export function parseFitsDataset(buffer) {
  if (!isFitsBuffer(buffer)) throw new Error('Not a FITS file (missing SIMPLE header).');
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let pos = 0;
  let hduIndex = 0;
  while (pos + FITS_BLOCK <= bytes.length) {
    const { header: h, dataStart } = readFitsHeader(bytes, pos);
    const dataLen = fitsDataBytes(h);
    const isTable = typeof h.XTENSION === 'string' && h.XTENSION.trim().toUpperCase() === 'BINTABLE';

    if (hduIndex === 0 && !isTable && Number(h.NAXIS) > 0) {
      if (dataStart + dataLen > bytes.length) throw new Error('FITS data block is truncated.');
      return {
        values: readPrimaryArray(view, h, dataStart),
        detectedFormat: 'FITS (Primary HDU)',
        primaryColumn: Number(h.NAXIS) > 1 ? 'array (axis-averaged)' : 'array',
        timeColumn: null,
        availableColumns: [{ index: 0, name: 'array', isDefault: true }], // Single column for Primary HDU
        selectedColumnIndex: 0
      };
    }

    if (isTable) {
      const fields = parseTableFields(h);
      const { timeIdx, valueIdx } = pickTableColumns(fields);
      if (valueIdx >= 0) {
        const rowBytes = Number(h.NAXIS1) || 0;
        const rows = Number(h.NAXIS2) || 0;
        if (dataStart + rowBytes * rows > bytes.length) throw new Error('FITS BINTABLE data is truncated.');
        const values = new Float64Array(rows);
        const time = timeIdx >= 0 ? new Float64Array(rows) : null;
        for (let r = 0; r < rows; r++) {
          const base = dataStart + r * rowBytes;
          values[r] = readTableValue(view, base + fields[valueIdx].offset, fields[valueIdx]);
          if (time) time[r] = readTableValue(view, base + fields[timeIdx].offset, fields[timeIdx]);
        }

        // Multi-column metadata: detect all numeric columns for user selection
        const availableColumns = [];
        fields.forEach((field, idx) => {
          if (idx === timeIdx) return; // skip time column
          // Include only scalar numeric fields
          if (field.repeat === 1 && ['B', 'I', 'J', 'K', 'E', 'D'].includes(field.code)) {
            availableColumns.push({ index: idx, name: field.name, isDefault: idx === valueIdx });
          }
        });

        return {
          values: orderByTime(time, values),
          detectedFormat: 'FITS (BINTABLE)',
          primaryColumn: fields[valueIdx].name,
          timeColumn: timeIdx >= 0 ? fields[timeIdx].name : null,
          availableColumns, // NEW: column metadata for multi-column selector
          selectedColumnIndex: valueIdx, // NEW: track which column was selected
          fitsTableMeta: { fields, rowBytes, rows, dataStart, timeIdx }, // NEW: preserve for re-parsing
          buffer, // NEW: preserve buffer for column switching
          view // NEW: preserve DataView for column switching
        };
      }
    }

    pos = dataStart + Math.ceil(dataLen / FITS_BLOCK) * FITS_BLOCK;
    hduIndex++;
  }
  throw new Error('No usable FITS data array or BINTABLE flux column found.');
}

/**
 * Re-extract a different column from previously parsed data.
 * @param {object} parsedData - The original parse result with metadata
 * @param {number} newColumnIndex - Column index to extract
 * @returns {Float64Array} - The new column values
 */
export function extractColumn(parsedData, newColumnIndex) {
  if (!parsedData) throw new Error('No parsed data provided.');

  // FITS BINTABLE re-extraction
  if (parsedData.fitsTableMeta) {
    const { fields, rowBytes, rows, dataStart, timeIdx } = parsedData.fitsTableMeta;
    const view = parsedData.view;
    if (!view || !fields[newColumnIndex]) throw new Error('Invalid column index or missing FITS metadata.');

    const values = new Float64Array(rows);
    const time = timeIdx >= 0 ? new Float64Array(rows) : null;
    for (let r = 0; r < rows; r++) {
      const base = dataStart + r * rowBytes;
      values[r] = readTableValue(view, base + fields[newColumnIndex].offset, fields[newColumnIndex]);
      if (time) time[r] = readTableValue(view, base + fields[timeIdx].offset, fields[timeIdx]);
    }
    return orderByTime(time, values);
  }

  // CSV/TSV re-extraction
  if (parsedData.rawRows && parsedData.parseNumberToken) {
    const { rawRows, timeIdx, parseNumberToken } = parsedData;
    const values = new Float64Array(rawRows.length);
    const time = timeIdx >= 0 ? new Float64Array(rawRows.length) : null;
    for (let i = 0; i < rawRows.length; i++) {
      values[i] = parseNumberToken(rawRows[i][newColumnIndex]);
      if (time) time[i] = parseNumberToken(rawRows[i][timeIdx]);
    }
    return orderByTime(time, values);
  }

  throw new Error('Cannot re-extract column: insufficient metadata.');
}

/* ------------------------------------------------------------------ */
/* Entry points                                                        */
/* ------------------------------------------------------------------ */

/**
 * Parses an in-memory file and returns the cleanData() diagnostic object.
 * @param {string} fileName
 * @param {ArrayBuffer} buffer
 * @param {object} options forwarded to cleanData (e.g. { invert: true })
 */
export function parseDatasetBuffer(fileName, buffer, options = {}) {
  const ext = (String(fileName).split('.').pop() || '').toLowerCase();
  let parsed;
  if (isFitsBuffer(buffer) || ext === 'fits' || ext === 'fit' || ext === 'fts') {
    parsed = parseFitsDataset(buffer);
  } else {
    const hint = ext === 'csv' ? 'CSV' : (ext === 'tsv' ? 'TSV' : 'TXT');
    parsed = parseTextDataset(new TextDecoder('utf-8').decode(buffer), hint);
  }
  return cleanData(parsed.values, {
    ...options,
    detectedFormat: parsed.detectedFormat,
    primaryColumn: parsed.primaryColumn,
    timeColumn: parsed.timeColumn,
    availableColumns: parsed.availableColumns,
    selectedColumnIndex: parsed.selectedColumnIndex,
    rawRows: parsed.rawRows,
    parseNumberToken: parsed.parseNumberToken,
    fitsTableMeta: parsed.fitsTableMeta
  });
}

/** Browser File convenience wrapper. */
export async function ingestDatasetFile(file, options = {}) {
  return parseDatasetBuffer(file.name, await file.arrayBuffer(), options);
}

/** Vault id generator; the `custom_` prefix is what the synth engine keys on. */
export function createCustomDatasetId() {
  return `custom_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Canonical length of every sanitized custom-upload table. */
export const SANITIZED_LENGTH = 1024;

/**
 * Universal data sanitizer for custom uploads.
 *  1. Drops non-numeric tokens (headers, text), null/undefined/boolean and NaN/Infinity.
 *  2. Uniformly linear-resamples to exactly `length` (default 1,024) finite values.
 *  3. Removes DC bias: bipolar data is mean-centred on 0.0; unipolar data is baseline-aligned (min -> 0.0).
 *  4. Normalises safely into [0, 1] (unipolar) or [-1, 1] (bipolar).
 * polarity: 'auto' (bipolar when the data crosses zero) | 'unipolar' | 'bipolar'. Pure; returns Float32Array.
 */
export function sanitizeDataset(input, options = {}) {
  const length = Math.max(2, Math.floor(Number(options.length)) || SANITIZED_LENGTH);
  const polarity = options.polarity || 'auto';
  const vals = [];
  const src = input || [];
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    let n = NaN;
    if (typeof v === 'number') n = v;
    else if (typeof v === 'string' && v.trim() !== '') n = Number(v.trim());
    if (Number.isFinite(n)) vals.push(n);
  }
  const out = new Float32Array(length);
  if (vals.length === 0) return out;

  let lo = Infinity;
  let hi = -Infinity;
  let sum = 0;
  for (const v of vals) { if (v < lo) lo = v; if (v > hi) hi = v; sum += v; }
  const bipolar = polarity === 'bipolar' || (polarity === 'auto' && lo < 0 && hi > 0);

  // Uniform linear resample to the canonical length.
  const last = vals.length - 1;
  for (let i = 0; i < length; i++) {
    if (last === 0) { out[i] = vals[0]; continue; }
    const pos = (i / (length - 1)) * last;
    const i0 = Math.floor(pos);
    const i1 = Math.min(last, i0 + 1);
    out[i] = vals[i0] + (vals[i1] - vals[i0]) * (pos - i0);
  }

  // DC removal + safe normalisation.
  let offset = lo;
  if (bipolar) {
    let m = 0;
    for (let i = 0; i < length; i++) m += out[i];
    offset = m / length;
  }
  let peak = 0;
  for (let i = 0; i < length; i++) {
    out[i] -= offset;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0 && Number.isFinite(peak)) {
    for (let i = 0; i < length; i++) out[i] /= peak;
  } else {
    out.fill(0);
  }
  for (let i = 0; i < length; i++) {
    if (!Number.isFinite(out[i])) out[i] = 0;
    else out[i] = bipolar ? Math.max(-1, Math.min(1, out[i])) : Math.max(0, Math.min(1, out[i]));
  }
  return out;
}
