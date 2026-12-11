import { readFileSync } from 'node:fs'
import path from 'node:path'

/** The games' one stylesheet, which every `terminal-game-*` rule is in. */
export const GAMES_STYLESHEET_PATH = path.resolve(
  __dirname,
  '../../../../components/Terminal/games/terminal-games.css',
)

type CssRule = { declarations: ReadonlyMap<string, string>; selectors: readonly string[] }

function cssRules(css: string): readonly CssRule[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  return Array.from(
    withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ([, selectorText, body]) => ({
      declarations: new Map(
        body
          .split(';')
          .map((declaration) => declaration.trim())
          .filter((declaration) => declaration !== '')
          .map((declaration) => {
            const colon = declaration.indexOf(':')
            return [
              declaration.slice(0, colon).trim(),
              declaration
                .slice(colon + 1)
                .trim()
                .replace(/\s+/g, ' '),
            ] as const
          }),
      ),
      selectors: selectorText.split(',').map((selector) => selector.trim()),
    }),
  )
}

/**
 * Every declaration of every rule in the games' stylesheet whose selector list names `selector`
 * exactly, later ones last.
 */
export function declarationsFor(selector: string): ReadonlyMap<string, string> {
  const rules = cssRules(readFileSync(GAMES_STYLESHEET_PATH, 'utf8'))
  return new Map(
    rules
      .filter((rule) => rule.selectors.includes(selector))
      .flatMap((rule) => Array.from(rule.declarations)),
  )
}
