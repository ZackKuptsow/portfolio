import { SHAPE_NAMES } from '@/components/Terminal/games/stack/stackPlay'
import type { ShapeName } from '@/components/Terminal/games/stack/stackPlay'

/** A random source that picks these shapes in turn, over and over. */
export function picking(...names: readonly ShapeName[]): () => number {
  let calls = 0
  return () => {
    const name = names[calls % names.length]
    calls += 1
    return (SHAPE_NAMES.indexOf(name) + 0.5) / SHAPE_NAMES.length
  }
}
