import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import CalendarPrivacyPolicyPage from '@/app/calendar-privacy/page'
import { CALENDAR_ASSISTANT_NAME } from '@/data/calendarAssistant'
import {
  GOOGLE_USER_DATA_POLICY_URL,
  SMS_PAGE_PATHS,
  SMS_PROGRAM_NAME,
} from '@/data/householdAssistantSms'
import { CONTACT_EMAIL } from '@/data/identity'

// No em or en dash in anything a visitor reads. See "Content" in the README.
const EM_OR_EN_DASH = /[–—]/

/** All text on the page, as a reviewer reads it. */
function pageText(): string {
  return document.body.textContent ?? ''
}

function linkTargets(): string[] {
  return screen.getAllByRole('link').map((link) => link.getAttribute('href') ?? '')
}

describe('the calendar assistant privacy policy', () => {
  it('has one main heading, titled as the consent screen links it', () => {
    render(<CalendarPrivacyPolicyPage />)

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Privacy Policy')
  })

  // The consent screen's app name is set to these words, so a reader can match the two.
  it('names the app it covers', () => {
    render(<CalendarPrivacyPolicyPage />)

    expect(pageText()).toContain(CALENDAR_ASSISTANT_NAME)
  })

  // A different app: nothing here may read as the household assistant's policy or point to it.
  it('neither names the household assistant nor links its pages', () => {
    render(<CalendarPrivacyPolicyPage />)
    const householdPagePaths: string[] = Object.values(SMS_PAGE_PATHS)

    expect(pageText()).not.toContain(SMS_PROGRAM_NAME)
    expect(linkTargets().filter((target) => householdPagePaths.includes(target))).toEqual([])
  })

  // Google's user data policy asks the policy to say how Google data is used and kept, and to
  // carry the Limited Use statement.
  it('says what is done with Google data, with the Limited Use statement', () => {
    render(<CalendarPrivacyPolicyPage />)

    expect(screen.getByRole('heading', { level: 2, name: 'Google data' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Where it is kept' })).toBeTruthy()
    expect(pageText()).toContain('including the Limited Use requirements')
    expect(pageText()).toContain('never sold, used for advertising or used to train AI models')
    expect(linkTargets()).toContain(GOOGLE_USER_DATA_POLICY_URL)
  })

  it('says how to withdraw the permission and whom to ask', () => {
    render(<CalendarPrivacyPolicyPage />)

    expect(pageText()).toContain('"Third-party apps & services"')
    expect(linkTargets()).toContain(`mailto:${CONTACT_EMAIL}`)
  })

  it('has no em or en dashes', () => {
    render(<CalendarPrivacyPolicyPage />)

    expect(pageText().match(EM_OR_EN_DASH)).toBeNull()
  })
})
