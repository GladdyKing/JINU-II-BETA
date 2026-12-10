const fs = require('fs');
const path = require('path');
const settings = require('../settings');

let thumb = null;
try {
    thumb = fs.readFileSync(path.join(__dirname, '../assets/quote_thumb.jpg'));
} catch {}

const CARD_NAME = settings.quoteName || '© JINU-II BETA';

function fakeQuote() {
    return {
        key: { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' },
        message: {
            contactMessage: {
                displayName: CARD_NAME,
                vcard: `BEGIN:VCARD\nVERSION:3.0\nN:;${CARD_NAME};;;\nFN:${CARD_NAME}\nitem1.TEL;waid=0:0\nitem1.X-ABLabel:Bot\nEND:VCARD`,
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
