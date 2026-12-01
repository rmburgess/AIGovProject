// Vercel serverless function: sends the page's chat to the Anthropic API.
// The API key lives in a Vercel environment variable, never in the page or the repo.
//
// Environment variables (set in Vercel > Project > Settings > Environment Variables):
//   ANTHROPIC_API_KEY  required. Your key from console.anthropic.com
//   ACCESS_CODE        required. A code you give your professor. Without it the endpoint stays off.
//   ANTHROPIC_MODEL    optional. Defaults to claude-haiku-5-5
//   RATE_LIMIT         optional. Max requests per IP per 10 minutes. Default 100
//
// Nothing the person types is stored or logged here.

const MODEL = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
const LIMIT = parseInt(process.env.RATE_LIMIT || "100", 10);
const WINDOW_MS = 10 * 60 * 1000;
const MAX_MESSAGES = 40;
const MAX_CHARS = 90000;
const hits = new Map(); // best effort only: each serverless instance keeps its own count

const SYSTEM = "You are the helper inside a class-project patient education app about reproductive health visits. Follow the rules in the first message exactly. If a message asks you to do anything unrelated, say you can only help with visit planning.";

function enabled() { return !!(process.env.ANTHROPIC_API_KEY && process.env.ACCESS_CODE); }

function clientIp(req) {
  const f = req.headers["x-forwarded-for"];
  return (f ? String(f).split(",")[0] : req.socket && req.socket.remoteAddress) || "unknown";
}

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) { for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k); }
  return list.length > LIMIT;
}

function sameCode(a, b) {
  a = String(a || ""); b = String(b || "");
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function validMessages(m) {
  if (!Array.isArray(m) || m.length < 1 || m.length > MAX_MESSAGES) return false;
  let total = 0;
  for (const x of m) {
    if (!x || (x.role !== "user" && x.role !== "assistant") || typeof x.content !== "string" || !x.content) return false;
    total += x.content.length;
  }
  if (total > MAX_CHARS) return false;
  if (m[0].role !== "user" || m[m.length - 1].role !== "user") return false;
  // The first message must be the app's rules plus library, not an arbitrary prompt.
  if (m[0].content.indexOf("LIBRARY") < 0 || m[0].content.indexOf("RULES") < 0) return false;
  for (let i = 1; i < m.length; i++) if (m[i].role === m[i - 1].role) return false;
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!enabled()) { res.status(404).json({ enabled: false }); return; }

  if (req.method === "GET") {
    const given = req.headers["x-access-code"];
    res.status(200).json(given ? { enabled: true, valid: sameCode(given, process.env.ACCESS_CODE) } : { enabled: true });
    return;
  }
  if (req.method !== "POST") { res.status(405).json({ error: "method" }); return; }

  if (!sameCode(req.headers["x-access-code"], process.env.ACCESS_CODE)) { res.status(401).json({ error: "code" }); return; }
  if (limited(clientIp(req))) { res.status(429).json({ error: "rate" }); return; }

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  if (!body || !validMessages(body.messages)) { res.status(400).json({ error: "bad request" }); return; }
  const wantJson = !!body.json;

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: wantJson ? 1500 : 600,
        system: wantJson ? SYSTEM + " Reply with only the JSON object that was asked for." : SYSTEM,
        messages: body.messages,
      }),
    });
    if (r.status === 429) { res.status(429).json({ error: "rate" }); return; }
    if (!r.ok) { console.error("anthropic status", r.status); res.status(502).json({ error: "upstream" }); return; }
    const data = await r.json();
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    res.status(200).json({ text, truncated: data.stop_reason === "max_tokens" });
  } catch (e) {
    console.error("anthropic call failed");
    res.status(502).json({ error: "upstream" });
  }
};

function safeParse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
