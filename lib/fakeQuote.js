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

/* Shapes (set with .quotelook):
   contact  - business-style contact card, rotating aura names (the previous look)
   order    - shop-order bubble: thumbnail + "JINU-II BETA" title + status line
   location - map-pin bubble: thumbnail + name + address line
   text     - plain text-only quote, no thumbnail/avatar block   (default)
   Header (set with .quoteheader):
   bot      - quote looks like it comes from the bot itself: no blue tick, no "Status", no placeholder   (default)
              avatar - just the bot's own name above a text-only quote
   status   - "WhatsApp ✓ • Status" header (older look)
   clean    - verified header without the "Status" label (quote is anchored to the chat) */
const SELLER = '0@s.whatsapp.net';
function body(shape, l) {
    switch (shape) {
        case 'contact':
            return {
                contactMessage: {
                    displayName: l.name,
                    vcard: [
                        'BEGIN:VCARD', 'VERSION:3.0', `N:;${l.name};;;`, `FN:${l.name}`, `ORG:${l.org};`, 'TITLE:WhatsApp Bot',
                        'item1.TEL;waid=0:0', `item1.X-ABLabel:${l.label}`, `X-WA-BIZ-NAME:${BOT}`, `X-WA-BIZ-DESCRIPTION:${l.tag}`, 'END:VCARD',
                    ].join('\n'),
                    jpegThumbnail: thumb || undefined,
                },
            };
        case 'location':
            return {
                locationMessage: {
                    degreesLatitude: 0,
                    degreesLongitude: 0,
                    name: l.name,
                    address: `${l.label} • ${l.tag}`,
                    jpegThumbnail: thumb || undefined,
                },
            };
        case 'text':
            return { extendedTextMessage: { text: `${l.name}\n${l.label}` } };
        case 'order':
        default:
            return {
                orderMessage: {
                    orderId: '1337',
                    thumbnail: thumb || undefined,
                    itemCount: 1,
                    status: 1,
                    surface: 1,
                    message: `${l.label} • ${l.tag}`,
                    orderTitle: l.name,
                    sellerJid: SELLER,
                    token: 'jinu-ii-beta',
                    totalAmount1000: 0,
                    totalCurrencyCode: 'USD',
                },
            };
    }
}

function fakeQuote(chatJid, botJid) {
    const l = pickLook();
    const header = settings.quoteHeader || 'bot';
    const bot = botJid ? String(botJid).replace(/:\d+@/, '@') : '';
    let key;
    if (header === 'bot' && chatJid) key = { fromMe: false, participant: bot || chatJid, remoteJid: chatJid };
    else if (header === 'clean' && chatJid) key = { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: chatJid };
    else key = { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' };
    return { key, message: body(settings.quoteLook || 'text', l) };
}

const SKIP = ['react', 'delete', 'forward', 'edit', 'disappearingMessagesInMessage', 'groupStatusMessage'];

function applyFakeQuote(sock) {
    if (settings.fakeQuote === false || sock.__fakeQuoteApplied) return sock;
    const orig = sock.sendMessage.bind(sock);
    sock.sendMessage = (jid, content = {}, options = {}) => {
        try {
            const skip = !jid || jid === 'status@broadcast' || SKIP.some((k) => k in content) || content.statusJidList;
            if (!skip) options = { ...options, quoted: fakeQuote(jid, sock.user?.id) };
        } catch {}
        return orig(jid, content, options);
    };
    sock.__fakeQuoteApplied = true;
    return sock;
}

module.exports = { fakeQuote, applyFakeQuote, LOOKS: ['order', 'contact', 'location', 'text'] };
