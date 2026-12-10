import { describe, expect, it } from 'vitest'

import { CALENDAR_PRIVACY_PATH } from '@/data/calendarAssistant'
import { SITE_URL } from '@/data/identity'

import { listBuiltPaths, readBuiltFile } from './builtSite'

const PAGE_TITLE = 'Privacy Policy'

function parseBuiltPage(): Document {
  return new DOMParser().parseFromString(readBuiltFile(CALENDAR_PRIVACY_PATH.slice(1)), 'text/html')
}

describe('the calendar assistant privacy policy, as built', () => {
  // The consent screen links this exact address, and CloudFront serves a file only by its name.
  it(`is a file at ${CALENDAR_PRIVACY_PATH}`, () => {
    expect(listBuiltPaths()).toContain(CALENDAR_PRIVACY_PATH)
  })

  it('is titled with its own name first', () => {
    expect(parseBuiltPage().title.startsWith(`${PAGE_TITLE} | `)).toBe(true)
  })

  it('names itself as canonical and asks to stay out of search results', () => {
    const page = parseBuiltPage()
    const canonicalLinks = [...page.querySelectorAll('link[rel="canonical"]')].map((link) =>
      link.getAttribute('href'),
    )
    const robotsContents = [...page.querySelectorAll('meta[name="robots"]')].map((tag) =>
      tag.getAttribute('content'),
    )

    expect(canonicalLinks).toEqual([`${SITE_URL}${CALENDAR_PRIVACY_PATH}`])
    expect(robotsContents).toEqual(['noindex, follow'])
  })
})
