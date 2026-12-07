// Kite Connect proxy. Set KITE_API_KEY and KITE_API_SECRET in Netlify > Site settings > Environment variables.
const crypto = require("crypto");
const K = "https://api.kite.trade";
const OK = [/^\/quote/, /^\/portfolio\/(positions|holdings)$/, /^\/orders(\/regular)?$/, /^\/user\/margins$/, /^\/instruments\/historical\/\d+\/[a-z0-9]+$/];
const J = (c, b) => ({ statusCode: c, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

exports.handler = async (e) => {
  const q = e.queryStringParameters || {};
  const key = process.env.KITE_API_KEY, secret = process.env.KITE_API_SECRET;
  if (!key || !secret) return J(500, { error: "KITE_API_KEY / KITE_API_SECRET not set in Netlify" });

  if (q.a === "login") return J(200, { url: `https://kite.zerodha.com/connect/login?v=3&api_key=${key}` });

  if (q.a === "session") {
    const checksum = crypto.createHash("sha256").update(key + q.rt + secret).digest("hex");
    const r = await fetch(K + "/session/token", {
      method: "POST",
      headers: { "X-Kite-Version": "3", "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ api_key: key, request_token: q.rt, checksum }),
    });
    const d = await r.json();
    return J(r.status, d.status === "success" ? { access_token: d.data.access_token, user: d.data.user_name } : d);
  }

  const p = q.p || "";
  const path = p.split("?")[0];
  if (!OK.some((x) => x.test(path))) return J(403, { error: "path not allowed" });
  const r = await fetch(K + p, {
    method: e.httpMethod,
    headers: {
      "X-Kite-Version": "3",
      Authorization: `token ${key}:${e.headers["x-kt"] || ""}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: e.httpMethod === "GET" ? undefined : e.body,
  });
  return { statusCode: r.status, headers: { "content-type": "application/json" }, body: await r.text() };
};
