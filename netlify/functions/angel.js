// Angel One SmartAPI proxy. Netlify env vars: ANGEL_API_KEY (from smartapi.angelone.in), optional ANGEL_BASE.
const BASE = process.env.ANGEL_BASE || "https://apiconnect.angelbroking.com";
const OK = /^\/rest\/secure\/angelbroking\/(market\/v1\/quote\/|historical\/v1\/getCandleData|order\/v1\/(getPosition|getOrderBook|placeOrder)|user\/v1\/getProfile)$/;
const J = (c, b) => ({ statusCode: c, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const H = (tok) => ({
  "Content-Type": "application/json", Accept: "application/json", "X-UserType": "USER", "X-SourceID": "WEB",
  "X-ClientLocalIP": "127.0.0.1", "X-ClientPublicIP": "127.0.0.1", "X-MACAddress": "00:00:00:00:00:00",
  "X-PrivateKey": process.env.ANGEL_API_KEY || "", ...(tok ? { Authorization: "Bearer " + tok } : {}),
});
let master;
async function scrips() {
  if (!master) master = await (await fetch("https://margincalculator.angelbroking.com/OpenAPI_File/files/OpenAPIScripMaster.json")).json();
  return master;
}
exports.handler = async (e) => {
  const q = e.queryStringParameters || {};
  if (q.a === "tok") { // symbol -> token lookup, e.g. NSE:HDFCBANK
    const m = await scrips(), out = {};
    for (const k of (q.s || "").split(",").filter(Boolean)) {
      const [ex, sym] = k.split(":"), want = ex === "NSE" ? [sym + "-EQ", sym] : [sym];
      const it = m.find((x) => x.exch_seg === ex && want.includes(x.symbol));
      if (it) out[k] = [ex, it.token];
    }
    return J(200, out);
  }
  if (q.a === "chain") { // option chain structure: nearest expiry, strikes around spot
    const m = await scrips(), MM = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
    const pe = (s) => Date.UTC(+s.slice(5), MM[s.slice(2, 5)], +s.slice(0, 2), 10);
    const opts = m.filter((x) => x.exch_seg === "NFO" && x.instrumenttype === "OPTIDX" && x.name === q.n);
    const exps = [...new Set(opts.map((x) => x.expiry))].filter((e) => pe(e) >= Date.now() - 864e5).sort((a, b) => pe(a) - pe(b));
    if (!exps.length) return J(200, { error: "option contracts nahi mile: " + q.n });
    const rows = opts.filter((x) => x.expiry === exps[0]), strikes = [...new Set(rows.map((x) => parseFloat(x.strike) / 100))].sort((a, b) => a - b);
    const spot = +q.spot, ai = strikes.reduce((b, s, i) => (Math.abs(s - spot) < Math.abs(strikes[b] - spot) ? i : b), 0), k = +q.k || 8;
    const out = strikes.slice(Math.max(0, ai - k), ai + k + 1).map((st) => {
      const f = (t) => rows.find((x) => parseFloat(x.strike) / 100 === st && x.symbol.endsWith(t));
      const ce = f("CE"), pu = f("PE");
      return { strike: st, ce: ce && { t: ce.token, s: ce.symbol }, pe: pu && { t: pu.token, s: pu.symbol } };
    });
    return J(200, { expiry: exps[0], lot: rows[0] && rows[0].lotsize, rows: out });
  }
  if (!process.env.ANGEL_API_KEY) return J(500, { error: "ANGEL_API_KEY not set in Netlify" });
  if (q.a === "login") {
    const r = await fetch(BASE + "/rest/auth/angelbroking/user/v1/loginByPassword", { method: "POST", headers: H(), body: e.body });
    const d = await r.json();
    return J(200, d.status && d.data ? { jwt: d.data.jwtToken } : { message: d.message || "Login failed", code: d.errorcode });
  }
  const p = q.p || "";
  if (!OK.test(p)) return J(403, { error: "path not allowed" });
  const r = await fetch(BASE + p, { method: e.httpMethod, headers: H(e.headers["x-at"]), body: e.httpMethod === "GET" ? undefined : e.body });
  return { statusCode: 200, headers: { "content-type": "application/json" }, body: await r.text() };
};
