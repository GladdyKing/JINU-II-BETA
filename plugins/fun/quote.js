const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'quote', category: 'General', use: '.quote', filename: __filename }, async (_sock, _message, ctx) => {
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

const _m = async function quoteCommand(sock, chatId, message) {
    try {
        const quoteMessage = await require('../../lib/feeds').quote();

        await sock.sendMessage(
            chatId,
            {
                text: `🧠 Inspiration of the day

${quoteMessage}

_✨ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in quote command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to fetch a quote. please try again later.

_🧠 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
};
