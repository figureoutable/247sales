import { formatGBP, type Tool, type Answers } from "./tools.ts";

export function inputRows(tool: Tool, answers: Answers) {
  return tool.fields.map(({ key, label, unit, options }) => {
    const n = answers[key];
    const value = options ? options[n] : unit === "gbp" ? formatGBP(n) :
      n.toLocaleString("en-GB") + (unit === "percent" ? "%" : unit === "hours" ? n === 1 ? " hour" : " hours" : "");
    return { label, value };
  });
}

export const optInText = "Yes, send me two follow-up emails from Figures with a practical tip and an invitation to book a call. I can unsubscribe at any time.";
