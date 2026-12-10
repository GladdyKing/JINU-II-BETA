const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'meme', category: 'Sticker & Image', use: '.meme', filename: __filename }, async (_sock, _message, ctx) => {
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

async function memeCommand(sock, chatId, message) {
    try {
        const { buffer, caption } = await require('../../lib/feeds').meme();

        await sock.sendMessage(
            chatId,
            { image: buffer, caption: `🤣 Meme\n${caption}\n_🎭 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`, ...channelInfo },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in meme command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to fetch meme. please try again later.

_🐾 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = memeCommand;
