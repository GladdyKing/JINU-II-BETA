const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'clear', category: 'Admin', use: '.clear', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    if (isGroup) await _m.clearCommand(sock, chatId);
});

async function clearCommand(sock, chatId) {
    try {
        const message = await sock.sendMessage(chatId, {
            text: `🧹 Clearing messages

Removing bot messages from chat...

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        });

        const messageKey = message.key;
        await sock.sendMessage(chatId, { delete: messageKey });
    } catch (error) {
        console.error('❌ Error clearing messages:', error);

        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to clear messages.
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        });
    }
}

const _m = { clearCommand };
