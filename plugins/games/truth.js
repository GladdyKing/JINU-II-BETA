const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'truth', category: 'Games', use: '.truth', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.truthCommand(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function truthCommand(sock, chatId, message) {
    try {
        const truthMessage = await require('../../lib/feeds').truth();

        await sock.sendMessage(chatId, {
            text: `🧠 Truth card

${truthMessage}

_🧠 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            quoted: message,
            ...channelInfo,
        });
    } catch (error) {
        console.error('Error in truth command:', error);
        await sock.sendMessage(chatId, {
            text: `❌ Truth failed

Failed to fetch a truth. try again later.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

const _m = { truthCommand };
