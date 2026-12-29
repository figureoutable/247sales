// Server-side templates. Keep financial details out of subjects, staff alerts and follow-ups.
import type { Result, Tool } from "./tools";
import { CAL_LINK, CONTACT_EMAIL } from "./constants.ts";

type Row = { label: string; value: string };
type Block = { html: string; text: string };

const company = "Figures & Finance Limited";
const address = "65 Southwood Avenue, Woking, Surrey GU21 2EZ";
const contact = CONTACT_EMAIL;

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function anchor(caption: string, url: string, button = false): Block {
  const parsed = new URL(url);
  const local = parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if ((parsed.protocol !== "https:" && !local) || parsed.username || parsed.password || /\s/.test(url)) {
    throw new Error("Expected a secure email link");
  }
  const style = button
    ? "display:inline-block;background:#c6fa36;color:#111612;border-radius:10px;font-size:16px;font-weight:700;padding:14px 20px;text-decoration:none"
    : "color:#263328;font-weight:700;text-decoration:underline";
  return { html: `<a href="${escape(url)}" style="${style}">${escape(caption)}</a>`, text: `${caption}\n${url}` };
}

function paragraph(text: string): Block {
  return { html: `<p style="margin:0 0 16px">${escape(text)}</p>`, text };
}

function heading(text: string): Block {
  return { html: `<h2 style="margin:26px 0 10px;font-size:19px;line-height:1.25">${escape(text)}</h2>`, text };
}

function breakdown(title: string, rows: Row[]): Block {
  const head = heading(title);
  const border = "border-bottom:1px solid #dfe5dc;padding:10px 0;font-size:15px";
  return {
    html: `${head.html}<table width="100%" cellspacing="0" cellpadding="0" aria-label="${escape(title)}">${rows.map(row =>
      `<tr><th scope="row" align="left" style="${border};font-weight:400">${escape(row.label)}</th>
      <td align="right" style="${border};font-weight:700;padding-left:14px">${escape(row.value)}</td></tr>`
    ).join("")}</table>`,
    text: [title, ...rows.map(row => `${row.label} — ${row.value}`)].join("\n"),
  };
}

function steps(title: string, lines: string[]): Block {
  return {
    html: `${heading(title).html}<ol style="padding-left:22px;margin:0 0 18px">${lines.map(line =>
      `<li style="margin-bottom:8px;padding-left:3px">${escape(line)}</li>`
    ).join("")}</ol>`,
    text: [title, ...lines.map((line, i) => `${i + 1}. ${line}`)].join("\n"),
  };
}

function compose(subject: string, category: string, title: string, blocks: Block[], footer?: Block) {
  const text = [`Figures · ${category}`, title, ...blocks.map(block => block.text),
    footer?.text, [company, address, contact].join("\n")].filter(Boolean).join("\n\n");
  const html = `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;background:#f2f5f0;color:#111612;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;text-align:left;background:#ffffff;border-radius:18px">
<tr><td bgcolor="#111612" style="padding:16px 24px;border-radius:18px 18px 0 0;color:#c6fa36;font-size:26px;letter-spacing:-1px;font-weight:700">figures</td></tr>
<tr><td style="padding:26px 24px 22px;font-size:16px;line-height:1.55;overflow-wrap:anywhere">
<p style="margin:0 0 8px;color:#51604c;letter-spacing:1px;text-transform:uppercase;font-size:12px;font-weight:700">${escape(category)}</p>
<h1 style="margin:0 0 20px;font-size:28px;line-height:1.15;letter-spacing:-0.8px">${escape(title)}</h1>
${blocks.map(block => block.html).join("\n")}</td></tr>
<tr><td style="border-top:1px solid #dfe5dc;padding:18px 24px 22px;font-size:14px;line-height:1.55;color:#475245">
${footer ? `<div style="margin-bottom:14px">${footer.html}</div>` : ""}
${escape(company)}<br>${escape(address)}<br><a href="mailto:${contact}" style="color:#263328">${contact}</a>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}

export function reportEmail(tool: Tool, result: Result, confirmUrl?: string, fields: Row[] = []) {
  const blocks: Block[] = [
    {
      html: `<div style="background:#c6fa36;padding:20px 18px;border-radius:12px;margin-bottom:18px">
        <div style="font-size:15px">${escape(result.label)}</div>
        <strong style="display:block;font-size:34px;letter-spacing:-1px;line-height:1.25">${escape(result.value)}</strong></div>`,
      text: `${result.label}\n${result.value}`,
    },
    paragraph(result.summary),
  ];
  if (confirmUrl) {
    blocks.push(
      heading("Confirm your two follow-up emails"),
      paragraph("Your full report is below. To get the extra emails, open this link and confirm on the next page within 48 hours. If you skip this step, we won’t send either email."),
      anchor("Review and confirm", confirmUrl, true),
    );
  }
  // Cash flow metrics already contain the formatted monthly balances.
  const headingText = result.series?.length ? "Forecast closing balances" : "How it breaks down";
  if (result.metrics.length) blocks.push(breakdown(headingText, result.metrics));
  if (fields.length) blocks.push(breakdown("Your inputs", fields));
  blocks.push(heading("What to bear in mind"), paragraph(tool.note));
  if (result.actions.length) blocks.push(steps("What you can do next", result.actions));
  if (result.questions.length) blocks.push(steps("Questions to think about", result.questions));
  return compose(`Your Figures report · ${tool.title}`, "Your report", tool.title, blocks);
}

type Tip = [subject: string, action: string, why: string];
const tips: Record<Tool["slug"], [Tip, Tip]> = {
  "tax-savings": [
    ["Which business costs might you have missed?",
      "Open last month’s bank statement and pick three recurring payments. Match each one to a receipt and check whether it already appears in your accounts.",
      "Set aside anything missing or partly personal for review. A payment on a statement alone doesn’t tell you how much you can claim."],
    ["A short list for your next tax review",
      "For each cost you flagged, jot down what you bought, how the business used it and where you saved the invoice.",
      "We can use one example on a call to work out what else your accountant would need to check."],
  ],
  "financial-health": [
    ["Where is your cash tied up?",
      "Sort unpaid sales invoices by due date. For the three largest overdue balances, note who will follow up and when you expect payment.",
      "Add those dates to your cash forecast. If an invoice has no likely payment date, see how the month looks without it."],
    ["What changed since last month?",
      "Compare the last two months of sales, money actually received and costs. Circle the biggest movement and write down one likely reason.",
      "Bring that question to a call and we can pick a measure to watch each month."],
  ],
  "accountant-fees": [
    ["What did your accountant cost over 12 months?",
      "Add up the last 12 monthly payments and any separate bills for payroll, software, year-end work and advice. Check for items already included in the monthly fee.",
      "Divide the total by 12. Use the same VAT basis for both options when you compare that number with a new quote."],
    ["One question to ask before switching accountants",
      "Ask both firms what they would charge if you hired a new employee next month. Include the setup work as well as ongoing payroll.",
      "We can walk through your list on a call and separate the work you need every month from occasional extras."],
  ],
  "cash-flow": [
    ["What if your biggest invoice arrives late?",
      "Move your largest expected payment back by two weeks. Put payroll, rent and other bills on their actual payment dates.",
      "Find the day your bank balance would be lowest. A positive month-end balance can hide a shortfall earlier in the month."],
    ["Turn a monthly forecast into a weekly cash check",
      "Every Friday, compare your actual bank balance with the forecast. Mark each difference as a change in amount or a change in timing.",
      "If one week still looks tight, we can use a call to look at which payment dates make the biggest difference."],
  ],
  "bookkeeping-time": [
    ["Which bookkeeping job takes up your week?",
      "For one week, log the minutes you spend collecting receipts, matching payments and chasing missing details. Keep a separate total for each job.",
      "Start with the longest one. If it’s receipt chasing, try one shared inbox for suppliers and see how many receipts are still missing next week."],
    ["What would you take off your plate first?",
      "Pick one repeating task and write down what starts it, what a finished entry looks like and which exceptions need your approval.",
      "We can use a call to map out which parts a bookkeeper could handle and which decisions you’d keep."],
  ],
};

export function followupEmail(tool: Tool, stage: 1 | 2, unsubscribeUrl: string) {
  const [subject, action, why] = tips[tool.slug][stage - 1];
  const blocks = [paragraph(action), paragraph(why)];
  if (stage === 2) blocks.push(anchor("Book a free discovery call", CAL_LINK, true));
  blocks.push(paragraph("Josh Lee · Figures"));
  const unsubscribe = anchor("Unsubscribe from follow-up emails", unsubscribeUrl);
  const reason = `You confirmed two emails after using the Figures tool “${tool.title}”. ${stage === 1
    ? "The final email will arrive in about five days." : "This is the final email in the series."}`;
  return compose(subject, `Follow-up ${stage} of 2`, subject, blocks, {
    html: `${escape(reason)}<br>${unsubscribe.html}`,
    text: `${reason}\n${unsubscribe.text}`,
  });
}

export function staffEmail(tool: Tool, email: string, optedIn: boolean) {
  return compose(`Report requested · ${tool.title}`, "Report request", tool.title, [
    paragraph(email),
    paragraph(optedIn
      ? "The visitor requested two automated emails. The sequence requires email confirmation."
      : "Report only. The visitor did not request follow-ups."),
    paragraph("No action needed. Only contact this person separately if they ask you to."),
  ]);
}
