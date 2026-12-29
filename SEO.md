# Figures search and lead reporting

## First run

From a clean development checkout with Git and Node 22 or 24, run

```sh
npm ci
npm run seo:test
npm run seo:preview
```

Open `.seo/Figures-SEO-Preview.html` locally. This preview ignores credentials, never spends API credits and reads the checked-in titles, dates, categories and links. If a Next build is present it also inspects the pre-rendered pages listed in the local sitemap. Rebuild with `npm run build -- --webpack` before checking changed pages. Dynamic routes need a deployed crawl.

For a current public-site audit run `npm run seo:run`. With no keys this checks the public sitemap at tryfigures.com and same-origin HTML. If the site has moved, check its preferred host before running. The report is in `.seo/Figures-SEO.html`. A local report is readable unless you supply a password. Keep both the report and credentials outside public folders.

## Automatic blog publishing

The production **Generate Blog Post** workflow runs at 07:00 UTC on Monday, Wednesday and Friday on the default branch. It uses the existing Actions secret `OPENAI_API_KEY`. The optional `FAL_KEY` produces a hero photo, with a local stock image as fallback. No dashboard password is required to publish. The generator refuses to publish from a preview branch and skips a repeat run on the same day. The manual catch-up switch can fill multiple missing dates, with a separate billable generation for each.

An article must pass source, number, link and duplicate checks before publication. The required GOV.UK source text must contain the figures referenced in each paragraph. A match cannot establish that the rule applies to the example. Monitor Actions failures and review the published guidance. A failed check leaves the topic available for the next run. If the provider rejects the model, check project access and the default in `scripts/seo/editorial.mjs`. Changes to the blog catalogue on main should be brought into any long-running redesign branch before merging.

## Optional private reporting

The separate **Figures SEO** workflow is read-only. Set `SEO_REPORTS=1` as a repository variable to enable daily private reports after configuring the password below. Manual reports are also available on main. Article drafts in this workflow are only generated on an explicit manual request. Disable **Generate Blog Post** first if switching to a manual review process.

1. In GitHub Actions secrets, set **SEO_REPORT_PASSWORD** to a unique randomly generated password with at least 24 characters. Store a copy in your password manager. This password is only required for private reports.
2. Add only the connections you want from the table below. For local execution, supply them as process environment variables. The runner does not load the website’s environment files.
3. After code review and merge, select **Actions → Figures SEO → Run workflow** from main. Leave both paid switches off for the first run. Open the run summary. Download and unzip the artifact, then open the HTML locally and enter the report password. Only open files from your trusted workflow. Never type this password into a public page.
4. Check that your GitHub notification preferences include failed Actions runs. The workflow raises a failure for unavailable connections, incomplete provider data, severe website findings and unsuccessful drafts. It uploads a protected report when available, even on failure. Inspect the Connections tab for the cause. Check the run history if a schedule stops entirely.

**Schedule in UTC**

When enabled, the daily 06:17 UTC report checks the site, search data and bookings. Mondays include optional competitor and AI samples.

## Connections

Use Actions **secrets** for these values. Keep all tokens server-side and off the public repository.

| Feature | Setup |
| --- | --- |
| Search Console | Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REFRESH_TOKEN` for an authorised user with read access to the site and the `https://www.googleapis.com/auth/webmasters.readonly` scope. Enable the Search Console API. The domain property defaults to `sc-domain:tryfigures.com`. For a URL-prefix property set the variable `GSC_SITE` to `https://tryfigures.com/`. |
| Google Business Profile | Optional `GBP_LOCATION` in the form `accounts/123/locations/456`. Requires Business Profile API access and the Google grant must include `https://www.googleapis.com/auth/business.manage`. The integration only reads the public count and average rating. A rotating local post is provided for review. |
| Discovery calls | Set `CAL_API_KEY` for the organiser with bookings read access. Add an optional hidden short-text field named `figures_source` on the discoverycall event. Verify that it appears in bookingFieldsResponses after a consenting test booking. The report looks for this field and supported UTM fields. Unmatched bookings stay unassigned. |
| Client outcomes | Optional `SEO_OUTCOMES_JSON` containing current aggregate organic results by landing page. Example `[{"path":"/services/vat","qualified":3,"clients":1,"mrr":150}]`. Supply the most recent 28 days. Update this input when the reporting period changes. Use new monthly recurring fees in pounds and exclude all names, contact details and client references. No CRM sync is assumed. |
| Drafts and AI citations | `OPENAI_API_KEY` with access to the configured models. Check account spending limits first. |
| Competitor and partner research | Optional `BRAVE_SEARCH_KEY` for a plan that permits saving the returned URLs in your internal report. |

These **repository variables** opt into usage that can incur fees. An unset flag is off.

| Variable | Effect |
| --- | --- |
| `SEO_MODEL` | Override the private draft model. Default is gpt-6.1-terra. Requires Chat Completions with JSON object output. |
| `SEO_SAMPLE_SEARCH=1` | Three UK Brave searches per sampling run. Checks two commercial queries and one local resource query. |
| `SEO_SAMPLE_AI=1` | One OpenAI web-search response per sampling run. `SEO_SEARCH_MODEL` overrides the default gpt-6.1-terra. Requires Responses web search support. |

For local execution the two sample flags run immediately. For a manual workflow dispatch, tick the sampling box as well. Live calls use the configured accounts and may incur fees.

## How to use the report

- **Search** compares two 28-day periods ending three days ago in Pacific time. It requests up to 10,000 query-page pairs per period. It excludes low-volume queries and obvious contact information. Unmatched prior periods show a dash. Search results can contain personal information, so keep the report private. Up to five URLs are sampled for index status. The priority score is an editorial heuristic.
- **Site health** checks up to 225 sitemap pages each day and 24 additional internal links. It rotates coverage for larger sites. The public crawler runs three requests at a time, stops on throttling and never requests another host. It does not run client JavaScript. Review flags about earlier tax years and source links are prompts to investigate, not findings of incorrect advice.
- **Content** proposes reviewed title and description templates for supported local, blog and service pages. Download the proposals, remove unwanted new entries and review the diff against the latest `src/data/seo-approved.json`. The file includes prior approvals as of the report date. A reviewed code change activates these overrides. Existing articles also receive up to two related links where their topic matches.
- **Local & links** shows a suggested post, optional public review totals, domains seen in sampled UK searches, prospective resource partners and citation links. A single AI answer does not measure a platform-wide rank. Check each suggestion personally. No messages are sent.
- **Bookings** counts accepted discovery bookings created in the trailing 28 days and excludes superseded reservations. It cannot confirm attendance. After CookieScript performance consent the site passes a validated landing path and broad channel through the Cal link or iframe. No new cookie is set. Attribution ends on a full page reload. No customer names, emails or booking IDs are saved to the report. Manual outcomes are separate from the Cal totals.

## Review a draft

The generator uses search themes or the existing topic queue. It collects public GOV.UK guidance and blocks regulated drafts without usable sources. It validates citation URLs, slugs, service links and formatting. These checks cannot confirm the legal or tax accuracy of a claim. Check all figures, dates, source relevance, professional wording and image rights before publishing.

A protected artifact named `figures-draft-…` holds a draft and a downloadable `article.patch`. New manual drafting pauses while that artifact is unexpired and the article catalogue and topic queue remain unchanged. Review within 28 days. If rejecting a draft, delete that draft artifact in GitHub to release the queue. Retain any reports you need before removing the artifact. A local run is independent of this lock.

After checking the patch in a separate clean checkout, run

```sh
git apply --stat article.patch
git apply --check article.patch
git apply article.patch
git status --short
npm run seo:test
npm run build -- --webpack
```

Check the publication date, generated body, citation links, image prompt, manifest and topic updates. Only add the reviewed files to your normal pull request. A conflict means the source has changed. Regenerate against the latest version. The private draft flow uses existing stock images and gives you a separate image brief. It does not spend on image generation.

## Privacy and rollback

The GitHub repository is public. Workflow summaries contain status labels and counts. Artifacts are encrypted with the report password before upload and expire after 28 days. Anyone with access to the ciphertext could attempt offline guesses, so use a long random password. No password reset can recover an old report. Each file is self-contained. Do not upload decrypted reports to the website.

Disable **Generate Blog Post** to stop automatic publishing. Disable **Figures SEO** to stop reports or leave its sampling flags unset to keep reporting without optional paid samples. Revert a published article in Git to undo it. The site and the scheduled publisher can operate without any reporting secrets.

## Lead generation pages

The five [business tools](LEAD-GENERATION.md) and their hub are included in the sitemap, internal linking, metadata review and booking-source list. The Bookings panel highlights pages with at least 20 Google clicks and zero or one attributed organic booking in a matching 28-day search window. This comparison needs complete Search Console and calendar results. Clicks and bookings are independent totals, with some bookings unattributed and organic calls potentially coming from other search engines. Use this as a prompt to review the page. Email requests and follow-up confirmations are separate from calendar bookings.
