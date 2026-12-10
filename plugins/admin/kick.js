const isAdmin = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'kick', category: 'Admin', use: '.kick @user', botAdmin: true, filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, senderId, mentioned, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function kickCommand(sock, chatId, senderId, mentionedJids, message) {
    const isOwner = message.key.fromMe;

    if (!isOwner) {
        const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);

        if (!isBotAdmin) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🔐 Bot not admin

Please make me an admin first.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        if (!isSenderAdmin) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🚫 Access denied

Only *group admins* can use *.kick*

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }
    }

    let usersToKick = [];

    if (mentionedJids && mentionedJids.length > 0) {
        usersToKick = mentionedJids;
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        usersToKick = [message.message.extendedTextMessage.contextInfo.participant];
    }

    if (usersToKick.length === 0) {
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ No target found

Please *mention* or *reply* to a user to kick.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
        return;
    }

    const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';

    if (usersToKick.includes(botId)) {
        await sock.sendMessage(
            chatId,
            {
                text: `🤖 Self-protection

I can't kick myself. nice try 😅

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
        return;
    }

    try {
        await sock.groupParticipantsUpdate(chatId, usersToKick, 'remove');

        const usernames = await Promise.all(usersToKick.map((jid) => `@${jid.split('@')[0]}`));

        await sock.sendMessage(chatId, {
            text: `🚪 Kick executed

👢 User(s) removed:
  ${usernames.join('\n  ')}

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            mentions: usersToKick,
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in kick command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to kick user(s). check bot permissions.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = kickCommand;
