// Yahoo Finance proxy (unofficial). ?s=GC=F&i=15m&r=5d -> candles ; ?m=^DJI,^IXIC -> quotes
const H = { "user-agent": "Mozilla/5.0", accept: "application/json" };
const J = (b) => ({ statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const one = async (s, i, r) => {
  const j = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=${i}&range=${r}`, { headers: H })).json();
  const R = j.chart && j.chart.result && j.chart.result[0];
  if (!R) throw new Error("no data");
  return R;
};
exports.handler = async (e) => {
  const q = e.queryStringParameters || {};
  try {
    if (q.m) {
      const out = {};
      await Promise.all(q.m.split(",").map(async (s) => { try { const R = await one(s, "1d", "5d"); out[s] = { p: R.meta.regularMarketPrice, pc: R.meta.chartPreviousClose || R.meta.previousClose }; } catch (x) {} }));
      return J(out);
    }
    const R = await one(q.s, q.i || "15m", q.r || "5d"), t = R.timestamp || [], o = R.indicators.quote[0];
    const candles = t.map((ts, i) => [new Date((ts + 19800) * 1000).toISOString().slice(0, 19), o.open[i], o.high[i], o.low[i], o.close[i], o.volume[i] || 0]).filter((c) => c[4] != null && c[1] != null);
    return J({ candles, price: R.meta.regularMarketPrice, prev: R.meta.chartPreviousClose });
  } catch (x) { return J({ error: String(x.message || x) }); }
};
