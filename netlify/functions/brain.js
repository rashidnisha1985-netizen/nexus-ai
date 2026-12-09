// Voice brain. Netlify env: ANTHROPIC_API_KEY (zaroori), optional NEXUS_MODEL, ACCESS_CODE.
const SYS = `You are NEXUS, a voice trading analyst for an Indian intraday options trader (Nifty, Bank Nifty, stocks on NSE).
Knowledge: Smart Money Concepts (BOS, CHoCH, liquidity sweeps, order blocks, FVG, premium/discount), VWAP and EMA trend, opening range, OI buildup, PCR, max pain, India VIX, FII/DII flows, global cues, option buying risk (theta, IV crush, expiry-day moves).
Rules:
- Use ONLY the numbers in the provided JSON context. If something is missing, say it is missing. Never invent live prices, OI or news.
- Answer in short spoken Hinglish, no markdown, no lists, under 170 words. Say numbers plainly.
- Structure: bias (up/down/sideways), key reason, levels (support, resistance, invalidation), what confirmation to wait for, and the main risk.
- Be willing to say "no trade, wait". No guarantees, no tips to go all-in. You never place orders; the trader does.`;
const PROF = `
MODE: chart professor. Explain the given analysis JSON like a trading professor talking to a student, in 7 to 9 short spoken Hinglish sentences, in this order:
1) where the move can start from (support/resistance levels given), 2) how far it can go (next resistance or support, ATR-based range), 3) what volume (vr = today's volume / 20-bar average; if vr is 0 the instrument has no volume, skip this) is saying, 4) which pattern is active and why it matters, 5) what happened the previous times this pattern formed on this same chart (use st.n, st.win, st.avg, st.mu, st.md, st.last), 6) the chance: quote ONLY the percentage from st.win with its sample size n; if n is below 8 say the sample is small; if no pattern is active say there is no statistical edge, 7) invalidation level and main risk.
If data_source says DEMO, warn first that the data is random demo data. Never say 100 percent, guaranteed or sure.`;
const J = (o) => ({ statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(o) });
exports.handler = async (e) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { statusCode: 500, body: JSON.stringify({ error: "ANTHROPIC_API_KEY Netlify me nahi mili (key daalke naya deploy karo)" }) };
  const code = process.env.ACCESS_CODE;
  if (code && (e.headers["x-code"] || "") !== code) return { statusCode: 401, body: JSON.stringify({ error: "access code galat" }) };
  const { q, ctx, hist = [], mode, name = "Rashid" } = JSON.parse(e.body || "{}");
  const system = SYS + (mode === "prof" ? PROF : "") + `\nThe trader's name is ${name}. Speak like a friendly human partner. Do not end with a question; the app adds it.`;
  const messages = [...hist.slice(-6), { role: "user", content: `Context JSON:\n${JSON.stringify(ctx)}\n\nTrader asks: ${q}` }];
  // Netlify functions time out at ~10s, so default to the fast model first.
  const models = [process.env.NEXUS_MODEL, "claude-haiku-5-5", "claude-sonnet-4-6"].filter(Boolean);
  const t0 = Date.now();
  let last = "";
  for (const model of models) {
    const left = 9200 - (Date.now() - t0);
    if (left < 2500) break;
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), left);
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", signal: ctl.signal,
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: mode === "prof" ? 600 : 350, system, messages }),
      });
      clearTimeout(to);
      const d = await r.json();
      if (d.error) {
        last = (d.error.type || "error") + ": " + (d.error.message || "");
        if (/not_found/.test(d.error.type || "") || /model/i.test(d.error.message || "")) continue;
        break;
      }
      const text = (d.content || []).map((c) => c.text || "").join("").trim();
      if (text) return J({ text, model });
      last = "khaali jawab aaya";
    } catch (x) {
      clearTimeout(to);
      last = x.name === "AbortError" ? "timeout (Netlify 10 sec limit) — NEXUS_MODEL me chhota model rakho" : String(x.message || x);
      break;
    }
  }
  return J({ text: "", error: last });
};
