import { PERSON_NAME } from '@/data/identity'

/**
 * The calendar assistant: software Zack runs on his own computer, for himself alone, that keeps
 * the study schedule in his Google Calendar up to date. Its Google OAuth consent screen links
 * the privacy policy built from this file, and Google asks for that link before an app leaves
 * testing, whose sign-in lapses every seven days.
 */

/** What the page calls the app. The consent screen's app name is set to the same words. */
export const CALENDAR_ASSISTANT_NAME = `${PERSON_NAME}'s calendar assistant`

/**
 * Where the policy is served. The export writes `calendar-privacy.html`, and CloudFront serves
 * files as named, so the consent screen links the address with `.html`.
 */
export const CALENDAR_PRIVACY_PATH = '/calendar-privacy.html'

/** Shown at the top of the page. The policy says a change is posted with a new date. */
export const CALENDAR_PRIVACY_LAST_UPDATED = 'December 10, 2026'
