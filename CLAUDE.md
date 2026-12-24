# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Structure

This is a portfolio monorepo with three main projects using Yarn workspaces:

- **`projects/resume/`** - Next.js portfolio site (deployed to kups.me)
- **`projects/infrastructure/`** - AWS CDK stack for hosting the resume site
- **`projects/send_resume/`** - AWS CDK stack with Lambda functions for email/SMS resume delivery

## Development Commands

### Resume Site (Next.js)
```bash
cd projects/resume
yarn dev                 # Start development server with Turbopack
yarn build              # Build for production
yarn check              # Run linting, formatting, and typechecking
yarn check:fix           # Auto-fix linting and formatting issues
yarn typecheck          # TypeScript type checking only
yarn test               # Run tests with Vitest
yarn test:watch         # Run tests in watch mode
yarn test:built-site    # After a build: check the files in out/
yarn test:browser       # After a build: check the site in Chrome with Playwright
```

### Infrastructure (AWS CDK)
```bash
cd projects/infrastructure
yarn cdk:deploy          # Deploy infrastructure with environment variables loaded
```

### Send Resume Service (AWS CDK + Lambda)
```bash
cd projects/send_resume
yarn test                # Run tests with Vitest
yarn test:watch          # Run tests in watch mode
yarn test:coverage       # Run tests with coverage report
yarn typecheck           # Typecheck handlers and tests
yarn cdk                 # CDK CLI commands (deploy needs CDK_DEFAULT_ACCOUNT/REGION)
```

## Architecture Overview

### Resume Site
- Next.js 15 application using React 19
- Tailwind CSS for styling with custom CSS variables for theming
- Component-based architecture in `components/` directory
- `/` and `/projects.html` are one stationary terminal that scrolling drives (`components/Terminal/`, spec in `projects/resume/DESIGN.md`, how it works in "The terminal" in the resume README). The server HTML is the plain flow: every section in one reading column, which is what no script, reduced motion, plain view and print get. The engine moves, clips and hides that markup and writes no text of its own, so every word stays in the HTML. There are two exceptions: what a visitor types at the prompt, which prints into containers of its own and is gone at the next clear, and a game's words, which the script writes while a game is up and no HTML holds
- One swipe does one thing in the terminal, momentum included: it starts a command, finishes one, or stops at the edge of the output, and what is left of it does nothing until the input goes quiet (`engine/scrollGesture.ts`). Every scroll check has to allow for this, or a steady wheel never gets past the end of a section. Zack sets the scroll distances and animation times by feel, and they are all in `components/Terminal/constants.ts`. On 2026-11-05 he called the speed "absolutely perfect", so leave those times alone unless he says otherwise
- What is printed stays printed: inside a section, going up is a plain 1:1 scroll with no command and nothing reprinted, and only going past the top of a section types one. So cards share the scroll track, and a scroll position cannot say which card has been reached: cards that fit on screen together end in one place (`engine/scrollMap.ts`)
- A visitor with a hardware keyboard can type at the prompt (`components/Terminal/shell/`, design in `docs/superpowers/specs/2026-11-06-typed-terminal-commands-design.md`). It is a closed table of prebuilt commands over the same fake filesystem, for show: nothing typed is evaluated, sent or stored, output is written with `textContent`, and an ESLint override in `projects/resume/.eslintrc.js` forbids `innerHTML` and `eval` under `components/Terminal/`. Type-anywhere: with an empty line Space and the arrows still scroll. Typed output prints after the current card and the tour's next `clear && …` removes it. Easter eggs are data in `data/terminalEasterEggs.ts`, checked by `shell/checkEasterEggs.ts`; the words are Zack's. The shell speaks as bash. Phones are out (#27). `git log` is read at build (`app/readGitLog.ts`), so the gates job checks out 20 commits
- `maze` and `stack` typed at the prompt each take the whole screen and give it back as it stood (`components/Terminal/games/`, design in `docs/superpowers/specs/2026-11-29-minigames-design.md`). While a game is up every key but Tab and a key with Ctrl, Meta or Alt is the game's, and scrolling does nothing. `createTerminalGames()` is the one list of games, made per engine. The frame is checked in jsdom and the engine's side only in the browser (`test-browser/maze.spec.ts`, `test-browser/stack.spec.ts`). No game's pull request merges until Zack has played it
- `app/prePaintScript.ts` sets the theme and turns the terminal on before the first paint. Dark for everyone unless a stored choice says otherwise. Its failsafe hands the page back to the plain flow if the script has not taken over in 6 seconds
- The terminal's theme switch is in its menu. The SMS pages and the 404 have no menu, so they keep the corner `ThemeToggle`
- Custom glow cursor effect
- Static export deployed to S3 via CloudFront
- Get-resume modal (`components/GetResume/`): a native `<dialog>` offering the PDF as a download, as a link that opens it in the browser, and by email through the send_resume API. It is mounted at the terminal's root, because `showModal` inside a hidden section shows nothing, and closing it by any route loads Projects
- The modal's QR code opens the PDF on a phone. Its drawing is the committed `qrCodeArtwork.json`, which a test redraws when run with `-u` (see "QR code" in the resume README). The section is hidden below the `sm` breakpoint (`max-sm:hidden`), because a phone cannot scan its own screen, and only a browser can check that rule
- Fonts are committed in `app/fonts/` with their licenses and loaded with `next/font/local`, so a build needs no network, and ESLint forbids `next/font/google`. Each variable file needs its weight given as a range, or bold is smeared. `→` and `←` are in neither file, so the generated `… Fallback` rule sets their width (see "Fonts" in the resume README)
- Content lives in `data/`: `identity.ts` (name forms, role, location, email, profile links, site URL) and `profile.ts` (jobs, degrees, skills, about copy). Job highlights, skills and the bio are copied from the public resume, so change the resume first. The page shows a selection, and the Qlik entry and degree descriptions exist only on the page
- No em dash or en dash in anything a visitor reads. `test/data/copy.test.ts` and `test/app/page.test.tsx` enforce it
- Project cards in `data/projects.ts` read like a launch page: what it does, then what makes it worth a look. No counts, nothing about decision records, and no defaults stated as features (a 404 page, a browser test, a green gate). See "The projects page" in the resume README
- Search engines: `app/siteMetadata.ts`, `components/StructuredData/` (schema.org `ProfilePage`), `app/robots.ts`, `app/sitemap.ts`, and the committed `app/opengraph-image.png` (source in `share-image/`)
- The mark (the Bracket cup) and the two kept on file are data in `brand/marks.ts`, and `ACTIVE_MARK` picks one. The title bar, the 404 page and `cat logo.txt` read it directly. Each mark has a full and a small cut, and the tab and the title bar show the small one, because at 16 to 26 pixels the full drawing's letters do not read. `yarn brand` makes every image of it (favicon, phone icon, share image, GitHub picture, `brand/mark.svg`), and `test/brand/generatedFiles.test.ts` fails when those were made from another mark. Letters are outlines, never live text. See "The mark" in the resume README
- Every prompt symbol (`.command-prompt`) sits inside an `aria-hidden` element, and `test/app/page.test.tsx` checks all of them. Arrows, `[EOF]` and the typed commands are hidden too. A game's key bar is the exception: its arrows name keys, so it stays readable, outside every hidden element
- Three pages serve the household assistant's Twilio SMS campaign: `/sms.html` (opt-in proof), `/privacy.html` and `/terms.html`, built from `data/householdAssistantSms.ts`. The campaign links these exact addresses, with `.html`, so renaming one breaks the registration. They are noindex and outside the sitemap. The three Twilio replies in that file are configured in Twilio word for word (see "The household assistant's pages" in the resume README). The assistant's Google OAuth consent screen links `/privacy.html` and `/terms.html` too, so the privacy policy's "Google data" section, with its Limited Use statement, stays
- No comment lines or jokes in the output. Zack, shown six drafts: "I will add them if I want them"

### Infrastructure Stack
- AWS S3 bucket for static site hosting
- CloudFront distribution with SSL certificate
- Route53 DNS records for kups.me domain
- Automatic www to root domain redirection using CloudFront Functions
- Static asset deployment from Next.js build output
- A missing path returns the 404 page with a 404 status (S3 itself answers 403)
- Every `*.pdf` response carries `X-Robots-Tag: noindex`; `robots.txt` must not block PDFs, or crawlers never see the header

### Send Resume Service
- HTTP API → intake Lambda (Zod validation + DynamoDB rate limiting) → 202/400/429
- AWS Step Functions delivering the email asynchronously, with retries
- SES domain identity for `kups.me` with DKIM, a `mail.kups.me` MAIL FROM domain, and DMARC
- Private S3 bucket holding the PDF that gets attached to the email
- SMS delivery is deferred; `functions/send_sms.ts` is kept but not wired up

## Testing

- Resume project: Uses Vitest with jsdom and Testing Library; suites in `test/` mirror `app/`, `components/` and `data/`
- Resume project, after `yarn build`: `test-built-site/` (Vitest) reads the files in `out/`, and `test-browser/` (Playwright, in the installed Chrome, no browser download) checks what jsdom cannot see: every line readable whole at every scroll position, a real scrollbar included, the commands, typing at the prompt, the resume route, rotation, the plain flow, sideways scroll, focus in the modal, and the QR code's breakpoint. `getResumeWindow.ts` goes through plain view, because the terminal has no button. Every request to another host is aborted, so no browser check can send an email. See "Checks that need a build" in the resume README
- Send Resume project: Uses Vitest with coverage reporting via @vitest/coverage-v8
- Test files located in `test/` directories, mirroring the source layout (`functions/` in send_resume; `app/`, `components/` and `data/` in resume)
- Run individual tests: `yarn test test/intake/rate_limit.test.ts`

## Continuous Integration

- `.github/workflows/gates.yml` holds the checks: payload scan, then lint, format, typecheck, tests and build for the site, the checks of the built site and the browser checks, then typecheck and tests for the infrastructure. `deploy.yml` calls it and its deploy job `needs` it, so a red gate means no deploy. `pull-request.yml` calls the same file on every pull request that is not a draft. `send-resume.yml` checks send_resume when a pull request changes it
- No branch rule is set on this repository, so nothing blocks a merge. The `needs` in `deploy.yml` is the only gate that blocks. How the pipeline works, and the rules for changing it, are in `docs/pipeline.md`
- The payload scan (`.github/scripts/scan-for-payload.sh`) is the first step of every job that installs. It reads the commit, not the working tree, and exits non-zero with UNKNOWN when it cannot run
- The deploy job ships the `out/` folder the gates job built, runs only on `main`, and ends with `.github/scripts/check-live-site.sh`. Its keys are secrets of the `production` environment, which no other job names
- Every action is pinned to a commit SHA with the version in a comment. The deploy workflow's concurrency group is per branch (`deploy-<ref>`) and never cancels a run in progress
- CI runs `yarn lint`, `yarn format` and `yarn typecheck` as separate steps. Together they are `yarn check`, so a new part of `yarn check` needs its own step in `gates.yml`
- A new gate is unproven until it has been seen red: break what it protects on a branch, open a pull request, and read the failing step
- `.githooks/pre-push` runs the payload scan, then the static checks and tests of each project a push changes. It is on only in a clone where `git config core.hooksPath .githooks` was run, and that setting turns off any hook in `.git/hooks`. It reads the working tree, so the pushed commit must be the one checked out, and it scans the working tree as well as the commit. It has no file extension, so name it explicitly to `shellcheck`

## Code Conventions

- TypeScript throughout all projects
- Use Yarn as package manager (v4.9.2)
- ESLint and Prettier for code formatting
- Functional components in React
- AWS CDK constructs follow standard naming patterns
- Lambda handlers use AWS Lambda types from @types/aws-lambda

## Environment Variables

Infrastructure deployment requires:
- `CERTIFICATE_ARN` - SSL certificate ARN for CloudFront distribution

The resume site build requires:
- `NEXT_PUBLIC_RESUME_REQUEST_API_URL` - the send_resume `ResumeRequestApiUrl` stack output. It is set locally in `projects/resume/.env.local` and in CI by the `RESUME_REQUEST_API_URL` repository variable. The build fails if it is missing or malformed.

Load environment variables in infrastructure project using:
```bash
set -a && source .env && set +a
```