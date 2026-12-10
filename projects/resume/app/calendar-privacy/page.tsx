import Link from 'next/link'

import ProgramSection from '@/components/SmsProgram/ProgramSection'
import ThemeToggle from '@/components/ThemeToggle'
import {
  CALENDAR_ASSISTANT_NAME,
  CALENDAR_PRIVACY_LAST_UPDATED,
  CALENDAR_PRIVACY_PATH,
} from '@/data/calendarAssistant'
import { GOOGLE_USER_DATA_POLICY_URL } from '@/data/householdAssistantSms'
import { CONTACT_EMAIL, PERSON_NAME } from '@/data/identity'

import type { Metadata } from 'next'

/** Google's consent screen asks for a privacy policy link, and the page says so first. */
const PAGE_TITLE = 'Privacy Policy'

/** A 44 by 44 target around the words. */
const FOOTER_LINK_CLASS_NAME =
  'inline-flex min-h-11 min-w-11 items-center text-muted-foreground hover:text-primary'

/**
 * Canonical to itself, so the root layout's canonical does not claim it for the home page, and
 * out of search results: the page exists for the consent screen, and a search for the name
 * should find the portfolio.
 */
export const metadata: Metadata = {
  alternates: { canonical: CALENDAR_PRIVACY_PATH },
  description: `What ${CALENDAR_ASSISTANT_NAME} reads from Google Calendar, what it changes, and where it is kept.`,
  robots: { follow: true, index: false },
  title: `${PAGE_TITLE} | ${CALENDAR_ASSISTANT_NAME}`,
}

/**
 * The privacy policy the calendar assistant's Google consent screen links. Plain reading text
 * in the household assistant pages' frame, without their links: it is a different app.
 */
export default function CalendarPrivacyPolicyPage() {
  return (
    <div className="custom-gradient flex min-h-screen flex-col font-sans">
      <ThemeToggle />
      {/* A long word breaks at a large text size, rather than run off the screen. */}
      <main className="w-full max-w-3xl mx-auto flex-1 px-8 py-20 sm:px-12 [overflow-wrap:anywhere]">
        <div aria-hidden="true" className="font-mono text-sm text-muted-foreground mb-2">
          <span className="command-prompt">$</span> cat ./calendar-assistant
        </div>
        <p className="font-mono text-sm text-primary mb-4">{CALENDAR_ASSISTANT_NAME}</p>
        <h1 className="text-foreground font-mono text-2xl sm:text-3xl font-bold mb-2">
          {PAGE_TITLE}
        </h1>
        <p className="text-sm text-muted-foreground mb-10">
          Last updated {CALENDAR_PRIVACY_LAST_UPDATED}
        </p>
        <div className="space-y-10 text-foreground leading-relaxed">
          <ProgramSection title="What this covers">
            <p>
              This policy covers {CALENDAR_ASSISTANT_NAME}, software that {PERSON_NAME} runs on his
              own computer to keep the study schedule in his Google Calendar up to date. He is its
              only user. It does not cover the rest of kups.me.
            </p>
          </ProgramSection>

          <ProgramSection title="What it reads">
            <ul className="list-disc pl-6 space-y-2">
              <li>
                The busy and free times of the signed-in account&apos;s calendar, so that a study
                block is never placed over something already booked. Free and busy times carry no
                event&apos;s title or details.
              </li>
              <li>
                The events of a calendar, when he asks about his day or when the assistant checks
                the events it placed.
              </li>
            </ul>
          </ProgramSection>

          <ProgramSection title="What it changes">
            <p>
              It creates, moves and deletes events in the calendar it made for the study schedule.
              It adds or changes an event in another calendar only when he asks it to.
            </p>
          </ProgramSection>

          <ProgramSection title="Where it is kept">
            <p>
              The token Google issues for this access is kept in a file on that computer that only
              his own user account can read, and is used for nothing else. The assistant keeps the
              busy times it read, as start and end times only, so that it can plan when Google
              cannot be reached. Apart from the events it made itself, it keeps no copy of an
              event&apos;s title or details.
            </p>
          </ProgramSection>

          <ProgramSection title="Google data">
            <p>
              The assistant runs on Anthropic&apos;s Claude models, so an event it reads while
              answering him passes through Anthropic to produce that answer. Google data is never
              sold, used for advertising or used to train AI models, and is shared only as far as
              answering him requires.
            </p>
            <p>
              The assistant&apos;s use and transfer of information received from Google APIs adheres
              to the <a href={GOOGLE_USER_DATA_POLICY_URL}>Google API Services User Data Policy</a>,
              including the Limited Use requirements. The permission can be withdrawn at any time
              from the Google Account&apos;s &quot;Third-party apps &amp; services&quot; page.
            </p>
          </ProgramSection>

          <ProgramSection title="Contact and changes">
            <p>
              Questions go to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. A change to
              this policy is posted on this page with a new date.
            </p>
          </ProgramSection>
        </div>
      </main>

      <footer className="border-t border-border/30 bg-card/30 px-8 py-8 sm:px-12">
        <nav aria-label="Site">
          <ul className="flex font-mono text-sm">
            <li>
              <Link className={FOOTER_LINK_CLASS_NAME} href="/">
                kups.me
              </Link>
            </li>
          </ul>
        </nav>
      </footer>
    </div>
  )
}
