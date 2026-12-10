const settings = require('../../settings');
const { panel } = require('../../lib/ui');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'owner', category: 'General', use: '.owner', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function ownerCommand(sock, chatId, message) {
    const vcard = `
BEGIN:VCARD
VERSION:3.0
FN:${settings.botOwner}
TEL;waid=${settings.ownerNumber}:${settings.ownerNumber}
END:VCARD
`;

    await sock.sendMessage(
        chatId,
        { contacts: { displayName: settings.botOwner, contacts: [{ vcard }] }, ...channelInfo },
        { quoted: message }
    );

    await sock.sendMessage(
        chatId,
        { text: panel('👑', 'Bot owner', [`👤 *Name:* ${settings.botOwner}`, `📞 *Number:* ${settings.ownerNumber}`]), ...channelInfo },
        { quoted: message }
    );
}

const _m = ownerCommand;
