const fs = require('fs');
const path = require('path');
const { channelInfo } = require('../../lib/messageConfig');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'unban', category: 'Admin', use: '.unban @user', admin: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        if (!isGroup && !fromMe && !isSudo) return ctx.reply('🚫 *Access denied*\n\nOnly owner/sudo can use *.unban* in private chat.');
        await _m(sock, chatId, message);
    }
);

async function unbanCommand(sock, chatId, message) {
    let userToUnban;

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
        userToUnban = message.message.extendedTextMessage.contextInfo.mentionedJid[0];
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToUnban = message.message.extendedTextMessage.contextInfo.participant;
    }

    if (!userToUnban) {
        await sock.sendMessage(chatId, {
            text: `❌ Missing target

Please *mention* a user or *reply* to their message.
`,
            quoted: message,
            ...channelInfo,
        });
        return;
    }

    try {
        const bannedPath = path.join(__dirname, '..', '..', 'data', 'banned.json');
        const bannedUsers = JSON.parse(fs.readFileSync(bannedPath));
        const index = bannedUsers.indexOf(userToUnban);

        if (index > -1) {
            bannedUsers.splice(index, 1);
            fs.writeFileSync(bannedPath, JSON.stringify(bannedUsers, null, 2));

            await sock.sendMessage(chatId, {
                text: `✅ Unbanned

@${userToUnban.split('@')[0]} has been unbanned.
`,
                mentions: [userToUnban],
                quoted: message,
                ...channelInfo,
            });
        } else {
            await sock.sendMessage(chatId, {
                text: `⚠️ Not banned

@${userToUnban.split('@')[0]} is not on the ban list.
`,
                mentions: [userToUnban],
                quoted: message,
                ...channelInfo,
            });
        }
    } catch (error) {
        console.error('Error in unban command:', error);
        await sock.sendMessage(chatId, {
            text: `❌ Error unbanning

Failed to unban the user. try again.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

const _m = unbanCommand;
