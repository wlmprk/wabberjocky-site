// Guestbook for wabberjocky.co. Entries live in the GUESTBOOK KV namespace.
// GET  /entries        -> newest 200 entries
// POST /sign           -> {name, from, note, website, photo}  (website is a honeypot; photo is an optional selfie, a jpeg data url)
// GET  /img/:id        -> that entry's selfie
// DELETE /entries/:id  -> remove one entry; needs header x-admin = ADMIN_KEY secret
// GET  /captions       -> photo captions written in the caption game {file: {place, cap, at}}
// PUT  /captions       -> {file, place, cap}; needs x-admin
// POST /captions/clear -> {files: [...]}; needs x-admin (the site's build calls this once they're saved into photos.md)
// gift shop (stripe payment links send buyers back to wabberjocky.co/?order={CHECKOUT_SESSION_ID}):
// POST /shop/webhook        -> stripe calls this when a checkout is paid; signed with STRIPE_WEBHOOK_SECRET
// GET  /shop/order/:session -> {paid, name, kind, left} once paid
// GET  /shop/download/:session -> the file; 5 downloads within 30 days
// POST /subscribe {email}  -> keeps a copy of blog signups ("s:<email>"); GET /subscribers needs x-admin
// KV: "plink:<payment link id>" -> item id; "item:<id>" -> {name, kind, file, type}; "file:<id>" -> the bytes; "o:<session>" -> order
const ORIGINS = ["https://wabberjocky.co", "https://www.wabberjocky.co", "https://wlmprk.github.io"];

function cors(req) {
  const o = req.headers.get("origin") || "";
  return {
    "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,x-admin",
  };
}
const json = (req, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors(req) } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
async function stripeSigned(req, body, secret) {
  const h = Object.fromEntries((req.headers.get("stripe-signature") || "").split(",").map(x => x.split("=")).filter(x => x.length == 2 && x[0] != "v1"));
  const sigs = (req.headers.get("stripe-signature") || "").split(",").filter(x => x.startsWith("v1=")).map(x => x.slice(3));
  if (!h.t || !sigs.length || Math.abs(Date.now() / 1000 - Number(h.t)) > 600) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mine = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(h.t + "." + body)));
  return sigs.includes(mine);
}
async function recordOrder(env, s) {  // s = a stripe checkout session
  if (!s || s.payment_status !== "paid" || !s.payment_link) return null;
  const item = await env.GUESTBOOK.get("plink:" + s.payment_link);
  if (!item) return null;
  const old = await env.GUESTBOOK.get("o:" + s.id, "json");
  if (old) return old;
  const o = { item, left: 5, until: Date.now() + 30 * 864e5, email: (s.customer_details || {}).email || "", at: new Date().toISOString() };
  await env.GUESTBOOK.put("o:" + s.id, JSON.stringify(o), { expirationTtl: 400 * 86400 });
  return o;
}
async function findOrder(env, id) {
  if (!/^cs_(live|test)_\w{10,200}$/.test(id)) return null;
  let o = await env.GUESTBOOK.get("o:" + id, "json");
  if (!o && env.STRIPE_KEY) {  // the webhook may still be on its way; ask stripe directly
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + id, { headers: { authorization: "Bearer " + env.STRIPE_KEY } });
    if (r.ok) o = await recordOrder(env, await r.json());
  }
  return o;
}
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
      let photo = null;
      if (b.photo) {
        const m = String(b.photo).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return json(req, { error: "that photo didn't work. try another" }, 400);
        photo = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0));
        if (photo.length > 400000) return json(req, { error: "that photo is too big" }, 400);
        if (photo[0] !== 0xff || photo[1] !== 0xd8) return json(req, { error: "that photo didn't work. try another" }, 400);
      }
      if (note.length < 2 && !photo) return json(req, { error: "write a note" }, 400);
      const ip = req.headers.get("cf-connecting-ip") || "x";
      if (await env.GUESTBOOK.get("rate:" + ip)) return json(req, { error: "one note a minute, please" }, 429);
      await env.GUESTBOOK.put("rate:" + ip, "1", { expirationTtl: 60 });
      const t = Date.now();
      const id = String(9999999999999 - t).padStart(13, "0") + Math.random().toString(36).slice(2, 6);
      const entry = { id, name: clean(b.name, 40) || "anonymous", from: clean(b.from, 40), note, at: new Date(t).toISOString(), ...(photo ? { img: true } : {}) };
      if (photo) await env.GUESTBOOK.put("img:" + id, photo);
      await env.GUESTBOOK.put("e:" + id, JSON.stringify(entry));
      return json(req, entry);
    }

    const admin = env.ADMIN_KEY && req.headers.get("x-admin") === env.ADMIN_KEY;
    if (req.method === "GET" && url.pathname === "/captions") {
      const list = await env.GUESTBOOK.list({ prefix: "c:", limit: 1000 });
      const out = {};
      await Promise.all(list.keys.map(async k => { const v = await env.GUESTBOOK.get(k.name, "json"); if (v) out[k.name.slice(2)] = v; }));
      return json(req, out);
    }
    if (req.method === "PUT" && url.pathname === "/captions") {
      if (!admin) return json(req, { error: "no" }, 403);
      let b; try { b = await req.json(); } catch { return json(req, { error: "bad request" }, 400); }
      const file = clean(b.file, 120);
      if (!/^[\w.\- ]+\.(jpe?g|png)$/i.test(file)) return json(req, { error: "bad file" }, 400);
      const v = { place: clean(b.place, 120), cap: clean(b.cap, 600), at: new Date().toISOString() };
      await env.GUESTBOOK.put("c:" + file, JSON.stringify(v));
      return json(req, { ok: true, file, ...v });
    }
    if (req.method === "POST" && url.pathname === "/captions/clear") {
      if (!admin) return json(req, { error: "no" }, 403);
      let b; try { b = await req.json(); } catch { return json(req, { error: "bad request" }, 400); }
      await Promise.all((b.files || []).slice(0, 1000).map(f => env.GUESTBOOK.delete("c:" + clean(f, 120))));
      return json(req, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/feed") {  // the substack feed, for the site's build (substack blocks github's servers)
      const r = await fetch("https://wabberjocky.substack.com/feed", { headers: { "user-agent": "Mozilla/5.0 (compatible; wabberjocky.co)" }, cf: { cacheTtl: 900 } });
      return new Response(await r.text(), { status: r.status, headers: { "content-type": "application/rss+xml; charset=utf-8", ...cors(req) } });
    }
    if (req.method === "POST" && url.pathname === "/subscribe") {
      let b; try { b = await req.json(); } catch { return json(req, { error: "bad request" }, 400); }
      const email = clean(b.email, 200).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(req, { error: "bad email" }, 400);
      const ip = req.headers.get("cf-connecting-ip") || "x";
      if (await env.GUESTBOOK.get("srate:" + ip)) return json(req, { ok: true });
      await env.GUESTBOOK.put("srate:" + ip, "1", { expirationTtl: 60 });
      if (!(await env.GUESTBOOK.get("s:" + email))) await env.GUESTBOOK.put("s:" + email, JSON.stringify({ email, at: new Date().toISOString() }));
      return json(req, { ok: true });
    }
    if (req.method === "GET" && url.pathname === "/subscribers") {
      if (!admin) return json(req, { error: "no" }, 403);
      const list = await env.GUESTBOOK.list({ prefix: "s:", limit: 1000 });
      return json(req, list.keys.map(k => k.name.slice(2)));
    }
    if (req.method === "POST" && url.pathname === "/shop/webhook") {
      const body = await req.text();
      if (!env.STRIPE_WEBHOOK_SECRET || !(await stripeSigned(req, body, env.STRIPE_WEBHOOK_SECRET))) return json(req, { error: "bad signature" }, 400);
      const ev = JSON.parse(body);
      if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(ev.type)) await recordOrder(env, ev.data.object);
      return json(req, { received: true });
    }
    const sh = url.pathname.match(/^\/shop\/(order|download)\/([\w]+)$/);
    if (req.method === "GET" && sh) {
      const o = await findOrder(env, sh[2]);
      if (!o) return json(req, { paid: false }, 404);
      const item = (await env.GUESTBOOK.get("item:" + o.item, "json")) || { name: o.item, kind: "file" };
      const expired = Date.now() > o.until || o.left <= 0;
      if (sh[1] === "order") {
        if (expired) return json(req, { error: "this download link has expired. write to email@wabberjocky.co and i'll send a fresh one." });
        const ready = !!(await env.GUESTBOOK.list({ prefix: "file:" + o.item, limit: 1 })).keys.find(k => k.name === "file:" + o.item);
        return json(req, { paid: true, ready, name: item.name, kind: item.kind, left: o.left, email: o.email });
      }
      if (expired) return new Response("this download link has expired. write to email@wabberjocky.co for a fresh one.", { status: 410 });
      const file = await env.GUESTBOOK.get("file:" + o.item, "arrayBuffer");
      if (!file) return new Response("the file isn't uploaded yet. write to email@wabberjocky.co and it'll come by email.", { status: 503 });
      o.left -= 1;
      await env.GUESTBOOK.put("o:" + sh[2], JSON.stringify(o), { expirationTtl: 400 * 86400 });
      return new Response(file, { headers: { "content-type": item.type || "application/pdf", "content-disposition": `attachment; filename="${item.file || o.item + ".pdf"}"`, "cache-control": "no-store" } });
    }

    const im = url.pathname.match(/^\/img\/([\w]+)$/);
    if (req.method === "GET" && im) {
      const bytes = await env.GUESTBOOK.get("img:" + im[1], "arrayBuffer");
      if (!bytes) return new Response("not found", { status: 404, headers: cors(req) });
      return new Response(bytes, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400", ...cors(req) } });
    }
    const m = url.pathname.match(/^\/entries\/([\w]+)$/);
    if (req.method === "DELETE" && m) {
      if (!env.ADMIN_KEY || req.headers.get("x-admin") !== env.ADMIN_KEY) return json(req, { error: "no" }, 403);
      await env.GUESTBOOK.delete("e:" + m[1]);
      await env.GUESTBOOK.delete("img:" + m[1]);
      return json(req, { ok: true });
    }
    return json(req, { error: "not found" }, 404);
  },
};
