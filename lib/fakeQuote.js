const fs = require('fs');
const path = require('path');
const settings = require('../settings');

let thumb = null;
try {
    thumb = fs.readFileSync(path.join(__dirname, '../assets/quote_thumb.jpg'));
} catch {}

/* The quoted "contact card" shown above every bot reply.
   Style: a business-style card (name, company line, status label, tagline) that rotates through a
   few aura looks so the replies do not all look the same.
   - settings.quoteName   fixed name (also set by .setbotname) -> no rotation
   - settings.quoteStyle  'fixed' keeps the first look only
   Every look keeps the "JINU-II BETA" branding. */
const BOT = 'JINU-II BETA';
const LOOKS = [
    { name: '✦ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ ✦', org: `${BOT} • Aura Engine`, label: '⚡ Online 24/7', tag: 'Fast • Smart • Open Source' },
    { name: '⚡ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ ⚡', org: `${BOT} • Powered by Gladdy`, label: '🔥 Always Active', tag: 'Your WhatsApp Superpower' },
    { name: '👑 ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ 👑', org: `${BOT} • Royal Edition`, label: '💎 Premium Vibes', tag: 'Built Different' },
    { name: '🌌 ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ 🌌', org: `${BOT} • Beyond Limits`, label: '🚀 Running Smooth', tag: 'Next-Gen WhatsApp Bot' },
];
let n = 0;
const pickLook = () => {
    if (settings.quoteName) return { name: settings.quoteName, org: BOT, label: '⚡ Online', tag: 'Open Source WhatsApp Bot' };
    return settings.quoteStyle === 'fixed' ? LOOKS[0] : LOOKS[n++ % LOOKS.length];
};

function fakeQuote() {
    const l = pickLook();
    return {
        key: { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' },
        message: {
            contactMessage: {
                displayName: l.name,
                vcard: [
                    'BEGIN:VCARD',
                    'VERSION:3.0',
                    `N:;${l.name};;;`,
                    `FN:${l.name}`,
                    `ORG:${l.org};`,
                    'TITLE:WhatsApp Bot',
                    'item1.TEL;waid=0:0',
                    `item1.X-ABLabel:${l.label}`,
                    `X-WA-BIZ-NAME:${BOT}`,
                    `X-WA-BIZ-DESCRIPTION:${l.tag}`,
                    'END:VCARD',
                ].join('\n'),
                jpegThumbnail: thumb || undefined,
            },
        },
    };
}

const SKIP = ['react', 'delete', 'forward', 'edit', 'disappearingMessagesInMessage', 'groupStatusMessage'];

function applyFakeQuote(sock) {
    if (settings.fakeQuote === false || sock.__fakeQuoteApplied) return sock;
    const orig = sock.sendMessage.bind(sock);
    sock.sendMessage = (jid, content = {}, options = {}) => {
        try {
            const skip = !jid || jid === 'status@broadcast' || SKIP.some((k) => k in content) || content.statusJidList;
            if (!skip) options = { ...options, quoted: fakeQuote() };
        } catch {}
        return orig(jid, content, options);
    };
    sock.__fakeQuoteApplied = true;
    return sock;
}

module.exports = { fakeQuote, applyFakeQuote };
