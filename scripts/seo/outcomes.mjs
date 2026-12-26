// Manual rolling 28-day organic totals by landing page. Never log or echo raw input.
export function outcomes({ env = process.env, paths = [] } = {}) {
  const raw = env.SEO_OUTCOMES_JSON;
  const empty = { rows: [], qualified: 0, clients: 0, mrr: 0 };
  if (raw == null || raw === "") {
    return {
      ...empty,
      status: "disabled",
      note: "Add SEO_OUTCOMES_JSON to include qualified leads, new clients and monthly fees.",
    };
  }
  const error = {
    ...empty,
    status: "error",
    note: "Check the organic totals. Use one valid row per public page with path, qualified, clients and mrr only.",
  };
  if (typeof raw !== "string") return error;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return error;
  }
  if (!Array.isArray(data)) return error;

  const remaining = new Set(["/", ...paths]);
  const rows = [];
  let qualified = 0,
    clients = 0,
    pence = 0;
  for (const row of data) {
    if (!row || typeof row !== "object" || Object.keys(row).sort().join(",") !== "clients,mrr,path,qualified")
      return error;
    const { path, qualified: leads, clients: won, mrr } = row;
    if (
      typeof path !== "string" ||
      !/^\/(?:[a-z0-9_-]+(?:\/[a-z0-9_-]+)*)?$/.test(path) ||
      !remaining.delete(path)
    )
      return error;
    if (!Number.isSafeInteger(leads) || !Number.isSafeInteger(won) || won < 0 || won > leads) return error;
    if (!Number.isFinite(mrr) || mrr < 0 || (won === 0 && mrr !== 0)) return error;
    const pennies = Math.round(mrr * 100);
    if (pennies / 100 !== mrr) return error;
    qualified += leads;
    clients += won;
    pence += pennies;
    if (!Number.isSafeInteger(qualified) || !Number.isSafeInteger(pence)) return error;
    rows.push({ path, qualified: leads, clients: won, mrr });
  }
  return {
    status: "ok",
    note: "Manually supplied organic outcomes for the last 28 days. Monthly fees in GBP.",
    rows,
    qualified,
    clients,
    mrr: pence / 100,
  };
}
