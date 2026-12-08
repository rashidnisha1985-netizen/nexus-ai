// Realistic voice via ElevenLabs. Netlify env: ELEVENLABS_API_KEY, optional ELEVENLABS_VOICE_ID, ACCESS_CODE
exports.handler = async (e) => {
  const code = process.env.ACCESS_CODE;
  if (code && (e.headers["x-code"] || "") !== code) return { statusCode: 401, body: "{}" };
  const k = process.env.ELEVENLABS_API_KEY;
  if (!k) return { statusCode: 501, body: JSON.stringify({ error: "ELEVENLABS_API_KEY not set" }) };
  const { text } = JSON.parse(e.body || "{}");
  const v = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v}?output_format=mp3_44100_64`, {
    method: "POST", headers: { "xi-api-key": k, "content-type": "application/json" },
    body: JSON.stringify({ text: String(text || "").slice(0, 600), model_id: "eleven_multilingual_v2" }),
  });
  if (!r.ok) return { statusCode: r.status, body: JSON.stringify({ error: (await r.text()).slice(0, 200) }) };
  const b = Buffer.from(await r.arrayBuffer());
  return { statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ audio: b.toString("base64") }) };
};
