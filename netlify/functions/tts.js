// Realistic voice. Netlify env: ELEVENLABS_API_KEY (+ optional ELEVENLABS_VOICE_ID) OR OPENAI_API_KEY (+ optional OPENAI_TTS_VOICE). Optional ACCESS_CODE.
exports.handler = async (e) => {
  const code = process.env.ACCESS_CODE;
  if (code && (e.headers["x-code"] || "") !== code) return { statusCode: 401, body: "{}" };
  const { text } = JSON.parse(e.body || "{}");
  const input = String(text || "").slice(0, 600);
  const ok = (buf) => ({ statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ audio: buf.toString("base64") }) });
  const bad = async (r) => ({ statusCode: r.status, body: JSON.stringify({ error: (await r.text()).slice(0, 200) }) });
  if (process.env.ELEVENLABS_API_KEY) {
    const v = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v}?output_format=mp3_44100_64`, {
      method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ text: input, model_id: "eleven_multilingual_v2" }),
    });
    return r.ok ? ok(Buffer.from(await r.arrayBuffer())) : bad(r);
  }
  if (process.env.OPENAI_API_KEY) {
    const r = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST", headers: { authorization: "Bearer " + process.env.OPENAI_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_TTS_MODEL || "tts-1", voice: process.env.OPENAI_TTS_VOICE || "nova", input, response_format: "mp3" }),
    });
    return r.ok ? ok(Buffer.from(await r.arrayBuffer())) : bad(r);
  }
  return { statusCode: 501, body: JSON.stringify({ error: "ELEVENLABS_API_KEY ya OPENAI_API_KEY set nahi hai" }) };
};
