# Figures business tools

Visit `/tools` for the calculator with the five switching keys. Each key has its own public landing page. The homepage, articles, service pages, local pages, navigation and sitemap link to the tools.

| Page | What changes the result |
| --- | --- |
| `/tools/tax-savings` | Recurring and one-off expenses, estimated taxable profit and a user-selected illustrative rate. No eligibility decision. |
| `/tools/financial-health` | Four self-assessment questions worth two points each, scaled to 100. |
| `/tools/accountant-fees` | Annual and monthly costs of two quotes, including switching costs in year one. |
| `/tools/cash-flow` | Three monthly closing balances including one exceptional bill. The result highlights the lowest month end. |
| `/tools/bookkeeping-time` | Time given back and the estimated value of that time after the cost of outsourcing. |

## Try it safely

On a Vercel preview, select **Get my free report**. The example address is read-only. Tick the optional checkbox to view the text of both follow-ups below the report. **Preview my report** generates a printable version without sending inputs or contacting the email provider. The booking links still point to the real Figures calendar.

Production without email configuration allows visitors to view and print the full report without entering an address. A production deployment is necessary to enable outbound reports and scheduled follow-ups.

## Enable production emails

Use the Vercel project’s **Production** environment only. Keep all values server-side. Never commit a token or copy production credentials into the preview.

| Variable | Purpose |
| --- | --- |
| RESEND_API_KEY | Existing Resend API key with permission to send from the chosen domain. |
| RESEND_FROM | Sender on a verified domain, for example `Figures <reports@tryfigures.com>` once verified. Also used by the existing contact form. |
| UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN | HTTPS REST URL and write token for a private Upstash Redis database with expiry enabled and capacity for the queue. The KV_REST_API_URL and KV_REST_API_TOKEN aliases also work. |
| CRON_SECRET | Unique, randomly generated server secret of at least 32 characters. Keep it stable. The deployment also uses it to derive pseudonymous queue keys. |
| LEAD_EMAILS_ENABLED | Set to `1` to enable the report form and delivery. All other values pause outbound tool emails. |

Make sure the canonical domain `https://tryfigures.com` serves the preferences route and the Resend sender has been verified. Make a new production deployment after changing the environment because the public form is rendered at build time. The daily Vercel Cron job in `vercel.json` targets 09:20 UTC. Confirm the schedule in the project. Keep the queue and secret configured when pausing delivery so existing unsubscribe links continue to work.

For an authorised live check, use an inbox you control. Check the one-off report, the separate staff alert, the two-step confirmation link, the cron invocation and the unsubscribe flow before promoting the tools. Monitor provider bounces, quota limits and failures under Vercel Functions. Delivery acceptance does not prove inbox placement. Test use counts towards the provider limits.

## What is sent

- The browser calculates immediately. A report request sends the tool slug, values, email address, optional consent and request ID to the server. The server validates and recalculates the result.
- The visitor gets an HTML and plain-text report with inputs, assumptions, results, three next steps and three questions. Figures receives a separate alert at the contact address with the email, tool and follow-up preference. No figures appear in the staff notification.
- An unchecked box requests the report alone. Ticking it adds a confirmation link that expires in 48 hours. A GET opens a confirmation page. A POST confirms the subscription. The latest confirmed tool replaces any earlier sequence for that address.
- The next daily run at least two days after confirmation sends a practical tip. The next run at least five days after that sends a second tip with a booking invitation. Both include unsubscribe links and one-click unsubscribe headers. Unsubscribing invalidates pending and active follow-ups. A job already handed to the mail provider cannot be recalled.
- There is no automatic CRM or calendar suppression. A prospect who books separately can still receive the second email unless they unsubscribe.

## Operations and checks

- Report limits are four requests per address per UTC day, twelve per IP per hour and 500 across the site per UTC day. Adjust for traffic and provider capacity. No financial answers are stored in Redis.
- Staff alert data expires within three days and successful alerts are removed immediately. Unconfirmed invitations expire after two days. The active contact, consent text, timestamps and tool choice expire after 14 days. Expired jobs are discarded. These limits apply to the queue. Separately manage mailbox and provider retention.
- The worker uses locks and Resend idempotency keys. It processes up to 70 due records within a 50-second work window per daily run. It returns HTTP 502 if a send failed. Pending retries remain in the queue until the next run or expiry. Check the queue capacity and increase the frequency on a supported plan before scaling.
- Run `npm run tools:test` using Node 22.18+ or 24, `npm run seo:test`, and `npm run build`. The default tests use simulated providers. The optional Redis integration test uses an isolated local Redis instance with outbound email disabled. The production dependencies are unchanged.
- The private SEO report includes booking attribution for the new pages. A confirmed calendar booking is distinct from a report request. See [SEO.md](SEO.md) for connections and reporting.

For the optional integration test, put Redis 7 or newer on your local PATH and run `node --experimental-strip-types tests/integration/lead-redis.mjs`. This creates a separate, short-lived loopback Redis instance with persistence off. The test sends requests through the report, preferences and worker handlers with a simulated email provider and a test clock. It checks that opening a link does not give consent, the second confirmation is rejected and pausing delivery still allows cancellation.

Before launch, check the production environment against the table above. The preview never enables the report sender, even when deployment settings are present. After the production deployment, verify that the calculator displays the email form and that the protected daily job appears under Cron Jobs. Do not send test reports to prospective clients. If the site is rolled back, keep the preference endpoint available so existing recipients can stop emails.
