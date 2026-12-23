/* Edit history: remembers the text of messages as they arrive and every later edit,
   so ".edits" can show Before → After (and every step in between). */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'edits.json');
const MAX_TEXTS = 4000; // latest known body per message id
const MAX_HISTORY = 500; // edited messages kept

const texts = new Map(); // id -> { text, chat, sender, t }
let history = {}; // id -> { chat, sender, versions: [{ text, t, original? }] }
try {
    history = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {};
} catch {}

let timer = null;
function persist() {
    clearTimeout(timer);
    timer = setTimeout(() => {
        try {
            const ids = Object.keys(history);
            for (const id of ids.slice(0, Math.max(0, ids.length - MAX_HISTORY))) delete history[id];
            fs.mkdirSync(path.dirname(FILE), { recursive: true });
            fs.writeFile(FILE, JSON.stringify(history), () => {});
        } catch {}
    }, 3000);
}

const unwrap = (m) => {
    let x = m;
    for (let i = 0; i < 6 && x; i++) {
        const vo = Object.keys(x).find((k) => /^viewOnceMessage/i.test(k) && x[k]?.message);
        const next = x.ephemeralMessage?.message || (vo && x[vo].message) || x.editedMessage?.message || x.documentWithCaptionMessage?.message;
        if (!next) break;
        x = next;
    }
    return x;
};
const bodyOf = (msg) => {
    const x = unwrap(msg || {}) || {};
    return x.conversation || x.extendedTextMessage?.text || x.imageMessage?.caption || x.videoMessage?.caption || x.documentMessage?.caption || '';
};
const numOf = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];

function remember(id, text, chat, sender, t) {
    if (!id || !text) return;
    texts.set(id, { text, chat, sender, t: t || Date.now() });
    while (texts.size > MAX_TEXTS) texts.delete(texts.keys().next().value);
}

function addEdit(id, chat, sender, newText, tsMs) {
    if (!id || !newText) return false;
    let h = history[id];
    const last = h ? h.versions[h.versions.length - 1].text : texts.get(id)?.text;
    if (last === newText) return false; // same edit seen twice (upsert + messages.update)
    if (!h) {
        let orig = texts.get(id);
        if (!orig) {
            try {
                const store = require('./lightweight_store');
                const hit = (store.messages[chat] || []).find((x) => x.key?.id === id);
                const body = hit && bodyOf(hit.message);
                if (body && body !== newText) orig = { text: body, t: (Number(hit.messageTimestamp) || 0) * 1000 || undefined };
            } catch {}
        }
        h = history[id] = { chat, sender: sender || orig?.sender || '', versions: [] };
        h.versions.push({ text: orig?.text || null, t: orig?.t || null, original: true });
    }
    h.versions.push({ text: newText, t: tsMs || Date.now() });
    texts.set(id, { text: newText, chat, sender: h.sender, t: tsMs || Date.now() });
    persist();
    return true;
}

// messages.upsert: remember every body; detect edits that arrive as protocolMessage / editedMessage
function onUpsert(m) {
    try {
        const msg = m?.message;
        const chat = m?.key?.remoteJid;
        if (!msg || !chat || chat === 'status@broadcast') return;
        const sender = m.key.participant || (m.key.fromMe ? 'me' : chat);
        const pm = msg.protocolMessage?.type === 14 || msg.protocolMessage?.editedMessage ? msg.protocolMessage : msg.editedMessage?.message?.protocolMessage;
        if (pm?.key?.id) {
            const ts = Number(pm.timestampMs) || Number(m.messageTimestamp) * 1000 || Date.now();
            addEdit(pm.key.id, chat, sender, bodyOf(pm.editedMessage), ts);
            return;
        }
        remember(m.key.id, bodyOf(msg), chat, sender, Number(m.messageTimestamp) * 1000 || Date.now());
    } catch {}
}

// messages.update: Baileys v7 reports edits here as update.message.editedMessage.message
function onUpdate(updates) {
    try {
        for (const u of updates || []) {
            const inner = u?.update?.message?.editedMessage?.message;
            if (!inner || !u.key?.id) continue;
            const ts = Number(u.update.messageTimestamp) * 1000 || Date.now();
            addEdit(u.key.id, u.key.remoteJid, u.key.participant || (u.key.fromMe ? 'me' : u.key.remoteJid), bodyOf(inner), ts);
        }
    } catch {}
}

const get = (id) => history[id] || null;
const recent = (chat, n = 5) =>
    Object.entries(history)
        .filter(([, h]) => h.chat === chat)
        .slice(-n)
        .reverse()
        .map(([id, h]) => ({ id, ...h }));

function format(h, mentionsOut) {
    const when = (t) => (t ? new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: process.env.TZ || 'Africa/Nairobi' }) : '—');
    const who = h.sender && h.sender !== 'me' ? `@${numOf(h.sender)}` : 'You';
    if (mentionsOut && h.sender && h.sender !== 'me') mentionsOut.push(h.sender);
    const lines = h.versions.map((v, i) => (v.original ? `🕘 *Original* (${when(v.t)})\n${v.text ?? '_(not cached — bot had not seen it)_'}` : `✏️ *Edit ${i}* (${when(v.t)})\n${v.text}`));
    return `👤 ${who}\n\n${lines.join('\n\n')}`;
}

module.exports = { onUpsert, onUpdate, get, recent, format, bodyOf };
