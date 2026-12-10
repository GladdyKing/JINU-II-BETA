const { handleWelcome } = require('../../lib/welcome');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'welcome', category: 'Admin', use: '.welcome <on/off>', group: true, admin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

async function welcomeCommand(sock, chatId, message, match) {
    try {
        if (!chatId.endsWith('@g.us')) {
            await sock.sendMessage(chatId, {
                text: `🚫 Not a group\n\nThis command can only be used in *group chats*.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            });
            return;
        }

        const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const matchText = text.split(' ').slice(1).join(' ').trim();

        await handleWelcome(sock, chatId, message, matchText);
    } catch (error) {
        console.error('❌ Error in welcomeCommand:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred\n\nFailed to process welcome command.\nReason: ${error.message}\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        });
    }
}

const _m = welcomeCommand;
