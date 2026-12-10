const { toSmallCaps } = require('./plainify');
const BOT = 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ';
const KEEP = '\u2063';
const CREDIT = 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ';
const LINE = '─────────────';

function card(emoji, title, lines = [], footer = true) {
    const body = lines.join('\n');
    return `${emoji} *${title}*` + (body ? `\n\n${body}` : '') + (footer ? '\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_' : '');
}

function panel(emoji, title, lines = [], footer = true) {
    const body = lines.map((l) => (l === '' ? '│' : `├─ ${l}`)).join('\n');
    return (
        `${KEEP}╭──〔 ${emoji} ${toSmallCaps(title)} 〕──\n│\n` +
        (body ? `${body}\n│\n` : '') +
        (footer ? `╰──〔 ⚙️ ${CREDIT} 〕──` : '╰──────────────')
    );
}
const boxed = panel;

const notice = (emoji, title, text) => card(emoji, title, [text]);
const error = (text, title = 'Oops') => card('⚠️', title, [text]);
const success = (text, title = 'Done') => card('✅', title, [text]);
const denied = (text) => card('🚫', 'Access denied', [text]);

function formatUptime(seconds) {
    seconds = Math.floor(seconds);
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const parts = [];
    if (d) parts.push(`${d}d`);
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    if (s || !parts.length) parts.push(`${s}s`);
    return parts.join(' ');
}

function ramUsage() {
    return `${(process.memoryUsage().rss / 1024 / 1024).toFixed(0)} MB`;
}

module.exports = { BOT, KEEP, CREDIT, card, panel, boxed, notice, error, success, denied, formatUptime, ramUsage };
