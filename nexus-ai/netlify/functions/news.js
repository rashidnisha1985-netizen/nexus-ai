// Google News RSS -> headlines. ?q=nifty
const dec = (s) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
exports.handler = async (e) => {
  const q = (e.queryStringParameters || {}).q || "Nifty Bank Nifty stock market India";
  try {
    const x = await (await fetch("https://news.google.com/rss/search?q=" + encodeURIComponent(q + " when:1d") + "&hl=en-IN&gl=IN&ceid=IN:en", { headers: { "user-agent": "Mozilla/5.0" } })).text();
    const items = [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 14).map((m) => {
      const g = (t) => ((m[1].match(new RegExp("<" + t + ">(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</" + t + ">")) || [])[1] || "");
      return { t: dec(g("title")), l: g("link"), d: g("pubDate"), s: dec(g("source")) };
    });
    return { statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ items }) };
  } catch (x) { return { statusCode: 200, body: JSON.stringify({ error: String(x.message || x) }) }; }
};
