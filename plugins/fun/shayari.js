const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'shayari', alias: ['shayri'], category: 'Fun', use: '.shayari', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.shayariCommand(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function shayariCommand(sock, chatId, message) {
    try {
        const shayari = await require('../../lib/feeds').shayari();

        await sock.sendMessage(
            chatId,
            {
                text: `🪄 Today's shayari

${shayari}

_💫 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in shayari command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to fetch shayari. please try again later.

_🪄 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { shayariCommand };
