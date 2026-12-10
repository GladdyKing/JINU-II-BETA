const fs = require('fs');
const { channelInfo } = require('../../lib/messageConfig');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'ban', category: 'Admin', use: '.ban @user', admin: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        if (!isGroup && !fromMe && !isSudo) return ctx.reply('🚫 *Access denied*\n\nOnly owner/sudo can use *.ban* in private chat.');
        await _m(sock, chatId, message);
    }
);

async function banCommand(sock, chatId, message) {
    let userToBan;

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
        userToBan = message.message.extendedTextMessage.contextInfo.mentionedJid[0];
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToBan = message.message.extendedTextMessage.contextInfo.participant;
    }

    if (!userToBan) {
        const menu = `🚫 Ban command syntax 🚫

📌 Use: mention or reply to the user
❗ Error: no user detected

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { text: menu, ...channelInfo });
        return;
    }

    try {
        const bannedUsers = JSON.parse(fs.readFileSync('./data/banned.json'));

        if (!bannedUsers.includes(userToBan)) {
            bannedUsers.push(userToBan);
            fs.writeFileSync('./data/banned.json', JSON.stringify(bannedUsers, null, 2));

            const menu = `🔨 Banning in progress 🔨

👤 Target: @${userToBan.split('@')[0]}
✅ Status: successfully banned
⚠️ Warning: they won't bother us again

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
            await sock.sendMessage(chatId, { text: menu, mentions: [userToBan], ...channelInfo });
        } else {
            const menu = `🚷 User already banned 🚷

👤 Target: @${userToBan.split('@')[0]}
🔁 Status: already on the blacklist
🧊 Note: cold as ice, banned twice

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
            await sock.sendMessage(chatId, { text: menu, mentions: [userToBan], ...channelInfo });
        }
    } catch (error) {
        console.error('Error in ban command:', error);
        const menu = `❌ Error ❌

🧨 Status: ban failed
🛠️ Reason: internal glitch in the matrix

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { text: menu, ...channelInfo });
    }
}

const _m = banCommand;
