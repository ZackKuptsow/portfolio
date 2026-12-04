import type { KeyBar, KeyBarPair, KeyBarRoom } from './types'

/** What stands between two pairs of a bar. */
const PAIR_GAP = '   '
/** What stands between a pair's keys and its word. */
const KEYS_TO_WORD_GAP = ' '

function pairText(pair: KeyBarPair): string {
  return pair.keys === '' ? pair.word : `${pair.keys}${KEYS_TO_WORD_GAP}${pair.word}`
}

/** A pair's keys, or its word where it has no keys, so `paused` stays `paused`. */
function pairKeys(pair: KeyBarPair): string {
  return pair.keys === '' ? pair.word : pair.keys
}

/** The bar as decision 6 writes it: each pair as `keys word`, three spaces apart. */
export function keyBarText(bar: KeyBar): string {
  return bar.map(pairText).join(PAIR_GAP)
}

/** Each pair's keys alone, three spaces apart, in their order; a pair with no keys keeps its word. */
export function keyBarKeysText(bar: KeyBar): string {
  return bar.map(pairKeys).join(PAIR_GAP)
}

/**
 * Whole pieces joined by the pair gap. A piece joins the row while the row stays within
 * `columns`, otherwise it starts the next row and the gap before it is dropped, so no row starts
 * or ends with spaces and no piece is ever broken.
 */
function wrapPieces(pieces: readonly string[], columns: number): readonly string[] {
  return pieces.reduce<readonly string[]>((rows, piece) => {
    const lastRow = rows.at(-1)
    const joined = `${lastRow}${PAIR_GAP}${piece}`
    if (lastRow !== undefined && joined.length <= columns) {
      return [...rows.slice(0, -1), joined]
    }
    return [...rows, piece]
  }, [])
}

/** No more rows than the room keeps, and none wider than its columns. */
function rowsFitRoom(rows: readonly string[], room: KeyBarRoom): boolean {
  return rows.length <= room.rows && rows.every((row) => row.length <= room.columns)
}

/**
 * The bar laid out into the rows the prompt keeps (decisions 1 and 12): whole pairs, wrapped
 * between pairs, where those fit the room; otherwise each pair's keys alone, wrapped the same way.
 * The keys-only rows are handed over as they are even when they do not fit, since a key is never
 * dropped. The count is in characters, an arrow as one.
 */
export function keyBarRows(bar: KeyBar, room: KeyBarRoom): readonly string[] {
  const pairRows = wrapPieces(bar.map(pairText), room.columns)
  return rowsFitRoom(pairRows, room) ? pairRows : wrapPieces(bar.map(pairKeys), room.columns)
}
