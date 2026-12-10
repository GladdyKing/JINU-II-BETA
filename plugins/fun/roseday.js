const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'roseday', category: 'Fun', use: '.roseday', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.rosedayCommand(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function rosedayCommand(sock, chatId, message) {
    try {
        const rosedayMessage = await require('../../lib/feeds').roseday();

        await sock.sendMessage(
            chatId,
            {
                text: `🌹 Rose day quote

${rosedayMessage}

_💐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in roseday command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to fetch rose day quote.
Please try again later.

_🌹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { rosedayCommand };
