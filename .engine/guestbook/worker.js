// Guestbook for wabberjocky.co. Entries live in the GUESTBOOK KV namespace.
// GET  /entries        -> newest 200 entries
// POST /sign           -> {name, from, note, website}  (website is a honeypot; bots fill it)
// DELETE /entries/:id  -> remove one entry; needs header x-admin = ADMIN_KEY secret
const ORIGINS = ["https://wabberjocky.co", "https://www.wabberjocky.co", "https://wlmprk.github.io"];

function cors(req) {
  const o = req.headers.get("origin") || "";
  return {
    "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,x-admin",
  };
}
const json = (req, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors(req) } });
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });

    if (req.method === "GET" && url.pathname === "/entries") {
      const list = await env.GUESTBOOK.list({ prefix: "e:", limit: 200 });
      const entries = (await Promise.all(list.keys.map(k => env.GUESTBOOK.get(k.name, "json")))).filter(Boolean);
      return json(req, entries);
    }

    if (req.method === "POST" && url.pathname === "/sign") {
      let b; try { b = await req.json(); } catch { return json(req, { error: "bad request" }, 400); }
      if (b.website) return json(req, { ok: true });  // honeypot
      const note = clean(b.note, 500);
      if (note.length < 2) return json(req, { error: "write a note" }, 400);
      const ip = req.headers.get("cf-connecting-ip") || "x";
      if (await env.GUESTBOOK.get("rate:" + ip)) return json(req, { error: "one note a minute, please" }, 429);
      await env.GUESTBOOK.put("rate:" + ip, "1", { expirationTtl: 60 });
      const t = Date.now();
      const id = String(9999999999999 - t).padStart(13, "0") + Math.random().toString(36).slice(2, 6);
      const entry = { id, name: clean(b.name, 40) || "anonymous", from: clean(b.from, 40), note, at: new Date(t).toISOString() };
      await env.GUESTBOOK.put("e:" + id, JSON.stringify(entry));
      return json(req, entry);
    }

    const m = url.pathname.match(/^\/entries\/([\w]+)$/);
    if (req.method === "DELETE" && m) {
      if (!env.ADMIN_KEY || req.headers.get("x-admin") !== env.ADMIN_KEY) return json(req, { error: "no" }, 403);
      await env.GUESTBOOK.delete("e:" + m[1]);
      return json(req, { ok: true });
    }
    return json(req, { error: "not found" }, 404);
  },
};
