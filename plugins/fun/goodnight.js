const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'goodnight', alias: ['lovenight', 'gn'], category: 'Fun', use: '.goodnight', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.goodnightCommand(sock, chatId, message);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function goodnightCommand(sock, chatId, message) {
    try {
        const goodnightMessage = await require('../../lib/feeds').goodnight();

        await sock.sendMessage(
            chatId,
            {
                text: `🌙 Goodnight message

${goodnightMessage}

_💤 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in goodnight command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to fetch a goodnight message.
Please try again later.

_🌌 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { goodnightCommand };
