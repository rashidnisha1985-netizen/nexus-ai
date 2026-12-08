// Voice brain. Set ANTHROPIC_API_KEY in Netlify env vars. Optional: NEXUS_MODEL (default claude-sonnet-5-5).
const SYS = `You are NEXUS, a voice trading analyst for an Indian intraday options trader (Nifty, Bank Nifty, stocks on NSE).
Knowledge: Smart Money Concepts (BOS, CHoCH, liquidity sweeps, order blocks, FVG, premium/discount), VWAP and EMA trend, opening range, OI buildup, PCR, max pain, India VIX, FII/DII flows, global cues, option buying risk (theta, IV crush, expiry-day moves).
Rules:
- Use ONLY the numbers in the provided JSON context. If something is missing, say it is missing. Never invent live prices, OI or news.
- Answer in short spoken Hinglish, 3 to 5 sentences, no markdown, no lists. Say numbers plainly.
- Structure: bias (up/down/sideways), key reason, levels (support, resistance, invalidation), what confirmation to wait for, and the main risk.
- Be willing to say "no trade, wait". No guarantees, no tips to go all-in. You never place orders; the trader does.`;
const PROF = `
MODE: chart professor. Explain the given analysis JSON like a trading professor talking to a student, in 8 to 10 short spoken Hinglish sentences, in this order:
1) where the move can start from (support/resistance levels given), 2) how far it can go (next resistance or support, ATR-based range), 3) what volume (vr = today's volume / 20-day average) is saying, 4) which pattern is active and why it matters, 5) what happened the previous times this pattern formed on this same chart (use st.n, st.win, st.avg, st.mu, st.md, st.last), 6) the chance: quote ONLY the percentage from st.win with its sample size n; if n is below 8 say the sample is small; if no pattern is active say there is no statistical edge, 7) invalidation level and main risk.
If data_source says DEMO, warn first that the data is random demo data. Never say 100 percent, guaranteed or sure.`;
exports.handler = async (e) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { statusCode: 500, body: JSON.stringify({ error: "no key" }) };
  const code = process.env.ACCESS_CODE;
  if (code && (e.headers["x-code"] || "") !== code) return { statusCode: 401, body: JSON.stringify({ error: "access code galat" }) };
  const { q, ctx, hist = [], mode, name = "Rashid" } = JSON.parse(e.body || "{}");
  const messages = [...hist.slice(-6), { role: "user", content: `Context JSON:\n${JSON.stringify(ctx)}\n\nTrader asks: ${q}` }];
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.NEXUS_MODEL || "claude-sonnet-5-5", max_tokens: mode === "prof" ? 800 : 450, system: SYS + (mode === "prof" ? PROF : "") + `\nThe trader's name is ${name}. Speak like a friendly human partner, use his name occasionally. Do not end with a question; the app adds it.`, messages }),
  });
  const d = await r.json();
  const text = (d.content || []).map((c) => c.text || "").join("").trim();
  return { statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ text, error: d.error?.message }) };
};
