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
   text     - plain text-only quote, no thumbnail/avatar block
   profile  - contact card of the linked account: its profile picture + a verified-style tick   (default)
   Header (set with .quoteheader):
   bot      - quote looks like it comes from the bot itself: no blue tick, no "Status", no placeholder   (default)
              avatar - just the bot's own name above a text-only quote
   status   - "WhatsApp ✓ • Status" header (older look)
   clean    - verified header without the "Status" label (quote is anchored to the chat) */
const SELLER = '0@s.whatsapp.net';
const BADGE = '✔️'; // verified-style tick shown after the name (a real blue badge cannot be given to a custom name)
function body(shape, l, me) {
    switch (shape) {
        case 'profile': {
            // Contact card for the LINKED ACCOUNT (the session owner): real number -> WhatsApp shows that
            // account's own profile picture; the same picture is also attached as the card thumbnail.
            const name = `${l.name} ${BADGE}`;
            const waid = me.num || '0';
            return {
                contactMessage: {
                    displayName: name,
                    vcard: [
                        'BEGIN:VCARD', 'VERSION:3.0', `N:;${name};;;`, `FN:${name}`, `ORG:${l.org};`, 'TITLE:WhatsApp Bot',
                        `item1.TEL;waid=${waid}:+${waid}`, `item1.X-ABLabel:${l.label}`, `X-WA-BIZ-NAME:${BOT}`, `X-WA-BIZ-DESCRIPTION:${l.tag}`, 'END:VCARD',
                    ].join('\n'),
                    jpegThumbnail: me.pfp || thumb || undefined,
                },
            };
        }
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

function fakeQuote(chatJid, botJid, pfp) {
    const l = pickLook();
    const header = settings.quoteHeader || 'bot';
    const bot = botJid ? String(botJid).replace(/:\d+@/, '@') : '';
    let key;
    if (header === 'bot' && chatJid) key = { fromMe: false, participant: bot || chatJid, remoteJid: chatJid };
    else if (header === 'clean' && chatJid) key = { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: chatJid };
    else key = { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' };
    const num = bot.replace(/@.*/, '').replace(/\D/g, '');
    return { key, message: body(settings.quoteLook || 'profile', l, { num, pfp }) };
}

const SKIP = ['react', 'delete', 'forward', 'edit', 'disappearingMessagesInMessage', 'groupStatusMessage'];

// The linked account's profile picture (small preview JPEG), fetched in the background and refreshed hourly.
async function loadPfp(sock) {
    const id = sock.user?.id;
    if (!id || sock.__pfpBusy || (sock.__pfpAt && Date.now() - sock.__pfpAt < 3600_000)) return;
    sock.__pfpBusy = true;
    try {
        const jid = String(id).replace(/:\d+@/, '@');
        const url = await sock.profilePictureUrl(jid, 'preview');
        const r = await require('axios').get(url, { responseType: 'arraybuffer', timeout: 10_000 });
        sock.__ownerPfp = Buffer.from(r.data);
    } catch {
        sock.__ownerPfp = null; // no picture / hidden: the card falls back to the bot thumbnail
    } finally {
        sock.__pfpAt = Date.now();
        sock.__pfpBusy = false;
    }
}

function applyFakeQuote(sock) {
    if (settings.fakeQuote === false || sock.__fakeQuoteApplied) return sock;
    const orig = sock.sendMessage.bind(sock);
    sock.sendMessage = (jid, content = {}, options = {}) => {
        try {
            const skip = !jid || jid === 'status@broadcast' || SKIP.some((k) => k in content) || content.statusJidList;
            if (!skip) {
                loadPfp(sock); // non-blocking; used from the next message on
                options = { ...options, quoted: fakeQuote(jid, sock.user?.id, sock.__ownerPfp) };
            }
        } catch {}
        return orig(jid, content, options);
    };
    sock.__fakeQuoteApplied = true;
    return sock;
}

module.exports = { fakeQuote, applyFakeQuote, LOOKS: ['profile', 'text', 'order', 'contact', 'location'] };
