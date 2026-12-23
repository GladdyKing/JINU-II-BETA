const { downloadContentFromMessage, downloadMediaMessage } = require('./baileys');
const pino = require('pino');
const store = require('./lightweight_store');

const logger = pino({ level: 'silent' });
const fs = require('fs');
const path = require('path');

const cache = new Map();
const MAX_ITEMS = 12;
const MAX_BYTES = 25 * 1024 * 1024;
const TTL = 6 * 60 * 60 * 1000;
const DIR = path.join(__dirname, '..', 'temp', 'vv');
const safeId = (id) => String(id).replace(/[^A-Za-z0-9_-]/g, '_');

function diskPut(id, entry) {
    try {
        fs.mkdirSync(DIR, { recursive: true });
        const now = Date.now();
        for (const f of fs.readdirSync(DIR)) {
            const fp = path.join(DIR, f);
            if (now - fs.statSync(fp).mtimeMs > TTL) fs.unlinkSync(fp);
        }
        fs.writeFileSync(path.join(DIR, safeId(id) + '.bin'), entry.buffer);
        fs.writeFileSync(path.join(DIR, safeId(id) + '.json'), JSON.stringify({ type: entry.type, node: entry.node, t: now }));
    } catch (e) {
        console.log('[vv] disk save failed:', e?.message || e);
    }
}

function diskGet(id) {
    try {
        const meta = JSON.parse(fs.readFileSync(path.join(DIR, safeId(id) + '.json'), 'utf8'));
        if (Date.now() - meta.t > TTL) return null;
        const buffer = fs.readFileSync(path.join(DIR, safeId(id) + '.bin'));
        return buffer.length ? { buffer, type: meta.type, node: meta.node, viewOnce: true, t: meta.t } : null;
    } catch {
        return null;
    }
}

const has = (id) => cache.has(id) || !!diskGet(id);
const get = (id) => cache.get(id) || diskGet(id);

function put(id, entry) {
    const now = Date.now();
    for (const [k, v] of cache) if (now - v.t > TTL) cache.delete(k);
    cache.set(id, { ...entry, t: now });
    while (cache.size > MAX_ITEMS) cache.delete(cache.keys().next().value);
    diskPut(id, entry);
}

function extractMedia(q) {
    let m = q,
        viewOnce = false;
    for (let i = 0; i < 8 && m; i++) {
        // any viewOnce* wrapper (V1, V2, V2Extension and whatever WhatsApp adds next, e.g. for text)
        const vo = Object.keys(m).find((k) => /^viewOnceMessage/i.test(k) && m[k]?.message);
        if (m.ephemeralMessage) m = m.ephemeralMessage.message;
        else if (vo) {
            viewOnce = true;
            m = m[vo].message;
        } else if (m.documentWithCaptionMessage) m = m.documentWithCaptionMessage.message;
        else if (m.editedMessage?.message) m = m.editedMessage.message;
        else break;
    }
    if (!m) return null;
    for (const [key, type] of [
        ['imageMessage', 'image'],
        ['videoMessage', 'video'],
        ['ptvMessage', 'video'],
        ['audioMessage', 'audio'],
    ]) {
        if (m[key]) return { node: m[key], type, key, viewOnce: viewOnce || !!m[key].viewOnce, wrapped: m };
    }
    // View-once TEXT (new WhatsApp feature): a text body that arrived inside a view-once wrapper.
    const text = m.conversation || m.extendedTextMessage?.text;
    if (text && (viewOnce || m.extendedTextMessage?.viewOnce)) {
        return { node: { text }, type: 'text', key: m.conversation ? 'conversation' : 'extendedTextMessage', viewOnce: true, wrapped: m };
    }
    return null;
}

// WhatsApp withholds view-once media from "web" linked devices: the node arrives with an empty mediaKey.
const hasMediaKey = (node) => !!(node && node.mediaKey && node.mediaKey.length > 0);

function getContext(message) {
    const m = message.message || {};
    const inner = m.ephemeralMessage?.message || m;
    for (const k of Object.keys(inner)) {
        const c = inner[k]?.contextInfo;
        if (c?.quotedMessage) return c;
    }
    return null;
}

function revive(o) {
    if (!o || typeof o !== 'object') return o;
    if (o.type === 'Buffer' && Array.isArray(o.data)) return Buffer.from(o.data);
    if (Buffer.isBuffer(o) || o instanceof Uint8Array) return o;
    for (const k of Object.keys(o)) o[k] = revive(o[k]);
    return o;
}

async function toBuffer(node, type) {
    const stream = await downloadContentFromMessage(revive(node), type);
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error('empty media');
    return buf;
}

const slim = (n) => ({ caption: n.caption || '', mimetype: n.mimetype, ptt: !!n.ptt, seconds: n.seconds, gifPlayback: !!n.gifPlayback });

const inFlight = new Set();
async function capture(sock, mek) {
    const id = mek?.key?.id;
    try {
        const found = extractMedia(mek?.message);
        if (!found || !found.viewOnce || !id || inFlight.has(id) || has(id)) return null;
        inFlight.add(id);
        if (found.type === 'text') {
            const entry = { buffer: Buffer.from(found.node.text, 'utf8'), type: 'text', node: { text: found.node.text }, viewOnce: true };
            put(id, entry);
            console.log(`[vv] cached view-once text (${entry.buffer.length} bytes)`);
            return entry;
        }
        if (!hasMediaKey(found.node)) console.log(`[vv] view-once ${found.type} arrived WITHOUT a media key (web identity?) - cannot cache`);
        let buffer;
        for (let attempt = 1; attempt <= 2 && !buffer?.length; attempt++) {
            try {
                buffer = await toBuffer(found.node, found.type);
            } catch (e1) {
                try {
                    buffer = await downloadMediaMessage(mek, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage });
                } catch (e2) {
                    if (attempt === 2) throw e2;
                    await new Promise((r) => setTimeout(r, 1500));
                }
            }
        }
        if (!buffer?.length || buffer.length > MAX_BYTES) return null;
        const entry = { buffer, type: found.type, node: slim(found.node), viewOnce: true };
        put(mek.key.id, entry);
        console.log(`[vv] cached view-once ${found.type} (${buffer.length} bytes)`);
        return entry;
    } catch (e) {
        console.log('[vv] capture failed:', e?.message || e);
        return null;
    } finally {
        if (id) inFlight.delete(id);
    }
}

function findStored(chatId, id) {
    const direct = (store.messages[chatId] || []).find((m) => m.key?.id === id);
    if (direct) return direct;
    for (const list of Object.values(store.messages)) {
        if (!Array.isArray(list)) continue;
        const hit = list.find((m) => m.key?.id === id);
        if (hit) return hit;
    }
    return null;
}

async function fetchQuotedMedia(sock, chatId, message) {
    const ctx = getContext(message);
    if (!ctx?.quotedMessage) return { error: 'noquote' };
    const id = ctx.stanzaId;

    const hit = id && get(id);
    if (hit) return { ...hit, node: hit.node };

    const found = extractMedia(ctx.quotedMessage);
    const tried = [];

    if (found?.type === 'text') return { buffer: Buffer.from(found.node.text, 'utf8'), ...found };

    if (found) {
        try {
            const buffer = await toBuffer(found.node, found.type);
            return { buffer, ...found };
        } catch (e) {
            tried.push('quoted: ' + (e?.message || e));
        }
    }

    let stored = null;
    try {
        stored = id ? findStored(chatId, id) : null;
        const sf = stored?.message ? extractMedia(stored.message) : null;
        if (sf) {
            try {
                const buffer = await toBuffer(sf.node, sf.type);
                return { buffer, ...sf };
            } catch (e) {
                tried.push('store: ' + (e?.message || e));
            }
        }
    } catch (e) {
        tried.push('store lookup: ' + (e?.message || e));
    }

    const candidates = [];
    if (stored?.message) candidates.push({ msg: stored, f: extractMedia(stored.message) });
    if (found) {
        candidates.push({
            msg: { key: { remoteJid: chatId, id, participant: ctx.participant, fromMe: false }, message: ctx.quotedMessage },
            f: found,
        });
    }
    for (const { msg, f } of candidates) {
        if (!f) continue;
        try {
            revive(msg.message);
            const buffer = await downloadMediaMessage(msg, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage });
            if (buffer?.length) return { buffer, ...f };
        } catch (e) {
            tried.push('reupload: ' + (e?.message || e));
        }
    }

    console.log('[vv] could not unlock:', tried.join(' | ') || 'no media node');
    if (found && !hasMediaKey(found.node)) return { error: 'nokey' };
    return { error: found ? 'download' : 'nomedia' };
}

function buildPayload({ buffer, type, node }, caption) {
    if (type === 'text') return { text: caption ? `${caption}\n\n${node?.text ?? buffer.toString('utf8')}` : node?.text ?? buffer.toString('utf8') };
    if (type === 'video') return { video: buffer, caption, mimetype: node?.mimetype || 'video/mp4' };
    if (type === 'image') return { image: buffer, caption };
    return { audio: buffer, mimetype: node?.mimetype || 'audio/ogg; codecs=opus', ptt: !!node?.ptt };
}

const clean = (j) => String(j || '').replace(/:\d+@/, '@');

// Where a revealed message should go: ALWAYS the DM of the account this bot session is linked to
// (the owner's own "message yourself" chat) - never the chat the command ran in, whether that is a
// group or a direct chat with somebody else. Falls back to settings.ownerNumber only if the socket
// does not know its own id yet.
function dmTarget(sock) {
    let num = clean(sock?.user?.id).replace(/@.*/, '');
    if (!num) {
        try {
            num = String(require('../settings').ownerNumber || '').replace(/\D/g, '');
        } catch {}
    }
    return `${num}@s.whatsapp.net`;
}

const KIND = { image: ['🖼️', 'Photo'], video: ['🎥', 'Video'], audio: ['🎙️', 'Voice note'], text: ['💬', 'Text'] };
const numOf = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];

// Sends an unlocked view-once to `dest`: a details card, then the clean media (text goes as one message).
// opts: { from, where, auto }
async function sendReveal(sock, dest, res, { from, where = 'Private chat', auto = false } = {}) {
    const mentions = from ? [from] : [];
    const [icon, kind] = KIND[res.type] || ['👁️', 'Media'];
    const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: process.env.TZ || 'Africa/Nairobi' });
    const info =
        `🔓 *View-once ${auto ? 'auto-saved' : 'unlocked'}*\n\n` +
        `${icon} Type: ${kind}\n` +
        (from ? `👤 From: @${numOf(from)}\n` : '') +
        `📍 Chat: ${where}\n` +
        `🕘 ${time}`;
    if (res.type === 'text') return sock.sendMessage(dest, { ...buildPayload(res, info), mentions });
    await sock.sendMessage(dest, { text: info, mentions });
    return sock.sendMessage(dest, buildPayload(res, res.node?.caption || ''));
}

module.exports = { sendReveal, extractMedia, fetchQuotedMedia, buildPayload, capture, getContext, dmTarget, hasMediaKey };
