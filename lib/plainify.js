const KEEP_STYLE = '⁣';

const SMALL_CAPS = {
    ᴀ: 'a',
    ʙ: 'b',
    ᴄ: 'c',
    ᴅ: 'd',
    ᴇ: 'e',
    ꜰ: 'f',
    ɢ: 'g',
    ʜ: 'h',
    ɪ: 'i',
    ᴊ: 'j',
    ᴋ: 'k',
    ʟ: 'l',
    ᴍ: 'm',
    ɴ: 'n',
    ᴏ: 'o',
    ᴘ: 'p',
    ǫ: 'q',
    ʀ: 'r',
    ꜱ: 's',
    ᴛ: 't',
    ᴜ: 'u',
    ᴠ: 'v',
    ᴡ: 'w',
    ʏ: 'y',
    ᴢ: 'z',
};
const SC_RE = new RegExp(`[${Object.keys(SMALL_CAPS).join('')}]`);
const SC_ALL = new RegExp(`[${Object.keys(SMALL_CAPS).join('')}]`, 'g');
const ACRONYMS = new Set(['id', 'ai', 'url', 'ram', 'apk', 'pm', 'tts', 'gpt', 'ui', 'vv', 'lgbt', 'ytmp4', 'ytmp3', 'ig']);

function fixToken(tok) {
    if (!SC_RE.test(tok)) return tok;
    let out = tok.replace(SC_ALL, (ch) => SMALL_CAPS[ch]);
    const core = out.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (ACRONYMS.has(core)) out = out.toUpperCase();
    return out;
}

const CREDIT = 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ';
const CREDIT_RE = /ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ/;
const PLAIN_CREDIT_RE = /powered by jinu-ii(?: beta)?/gi;
const CREDIT_ONLY_RE = /^[^\p{L}\p{N}]*ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ[^\p{L}\p{N}]*$/u;

function unSmallCaps(line) {
    if (CREDIT_RE.test(line)) return line;
    if (!SC_RE.test(line)) return line;
    let out = line.split(/(\s+)/).map(fixToken).join('');
    out = out.replace(/jinu-ii(?: beta)?/gi, 'JINU-II BETA');
    out = out.replace(/^([^A-Za-z]*)([a-z])/, (_, pre, ch) => pre + ch.toUpperCase());
    return out;
}

const TO_SC = Object.fromEntries(Object.entries(SMALL_CAPS).map(([k, v]) => [v, k]));
const toSmallCaps = (s) =>
    String(s)
        .toLowerCase()
        .replace(/[a-z]/g, (c) => TO_SC[c] || c);

function stripBorders(text) {
    const out = [];
    for (const raw of text.split('\n')) {
        let line = raw;
        const t = line.trim();

        if (/^[╭╰]/.test(t)) {
            const inner = t.match(/〔\s*(.*?)\s*〕/);
            let body = inner ? inner[1] : t.replace(/^[╭╰─━\s]+/, '').replace(/[─━\s]+$/, '');
            if (!body) continue;
            if (/^╰/.test(t)) {
                if (/powered by|ᴘᴏᴡᴇʀᴇᴅ ʙʏ/i.test(body)) {
                    out.push(`_${CREDIT}_`);
                }
                continue;
            }
            out.push(unSmallCaps(body));
            continue;
        }
        if (/^[│├]/.test(t)) {
            line = line.replace(/^\s*(?:├─+|│)\s?/, '');
            out.push(unSmallCaps(line));
            continue;
        }
        if (/^[─━═\s]+$/.test(t) && t) continue;
        out.push(unSmallCaps(line));
    }
    return out
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/^\n+/, '');
}

function plainify(text) {
    if (typeof text !== 'string' || !text) return text;
    const fixCredit = (t) => t.replace(PLAIN_CREDIT_RE, CREDIT);
    if (text.includes(KEEP_STYLE)) return fixCredit(text.replace(/⁣/g, ''));
    return fixCredit(stripBorders(text))
        .split('\n')
        .filter((line) => !CREDIT_ONLY_RE.test(line))
        .join('\n')
        .trimEnd();
}

const FIELDS = ['text', 'caption', 'footer', 'title'];

function plainifyContent(content) {
    if (!content || typeof content !== 'object') return content;
    let changed = false;
    const next = { ...content };
    for (const f of FIELDS) {
        if (typeof content[f] === 'string') {
            const v = plainify(content[f]);
            if (v !== content[f]) {
                next[f] = v;
                changed = true;
            }
        }
    }
    return changed ? next : content;
}

function applyPlainify(sock) {
    if (sock.__plainified) return sock;
    const send = sock.sendMessage.bind(sock);
    sock.sendMessage = (jid, content, options) => send(jid, plainifyContent(content), options);
    sock.__plainified = true;
    return sock;
}

module.exports = { KEEP_STYLE, toSmallCaps, unSmallCaps, plainify, plainifyContent, applyPlainify };
