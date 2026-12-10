const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'flirt', category: 'Fun', use: '.flirt', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.flirtCommand(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function flirtCommand(sock, chatId, message) {
    try {
        const flirtMessage = await require('../../lib/feeds').flirt();

        await sock.sendMessage(
            chatId,
            {
                text: `💘 Flirt mode activated

${flirtMessage}

_💌 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in flirt command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Failed to flirt

Couldn't fetch a flirt line right now.
Please try again later.

_💔 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { flirtCommand };
