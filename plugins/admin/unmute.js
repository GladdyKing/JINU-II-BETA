const { channelInfo } = require('../../lib/messageConfig');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'unmute', category: 'Admin', use: '.unmute', admin: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

async function unmuteCommand(sock, chatId, message) {
    try {
        await sock.groupSettingUpdate(chatId, 'not_announcement');

        await sock.sendMessage(chatId, {
            text: `🔓 Group unmuted

Members can now send messages in this group.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            quoted: message,
            ...channelInfo,
        });
    } catch (error) {
        console.error('Error in unmute command:', error);
        await sock.sendMessage(chatId, {
            text: `❌ Unmute failed

Failed to unmute the group. please try again.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

const _m = unmuteCommand;
