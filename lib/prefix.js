const settings = require('../settings');

const current = () => settings.prefix || '.';
const valid = (p) => typeof p === 'string' && p.length >= 1 && p.length <= 3 && !/[\s\w]/.test(p[0]) && !/\s/.test(p);

function rewrite(t, P) {
    if (typeof t !== 'string') return t;
    const s = t.trimStart();
    if (s.startsWith(P)) return '.' + s.slice(P.length).trimStart();
    if (/^\.prefix(\s|$)/i.test(s)) return t;
    if (/^\.[a-z0-9]/i.test(s)) return '\u200b' + t;
    return t;
}

function normalize(message) {
    const P = current();
    if (P === '.' || !message?.message) return;
    const m = message.message;
    if (typeof m.conversation === 'string') m.conversation = rewrite(m.conversation, P);
    if (m.extendedTextMessage?.text) m.extendedTextMessage.text = rewrite(m.extendedTextMessage.text, P);
    if (m.imageMessage?.caption) m.imageMessage.caption = rewrite(m.imageMessage.caption, P);
    if (m.videoMessage?.caption) m.videoMessage.caption = rewrite(m.videoMessage.caption, P);
}

module.exports = { normalize, current, valid };
