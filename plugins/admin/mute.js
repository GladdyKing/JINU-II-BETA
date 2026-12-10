const isAdmin = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'mute', category: 'Admin', use: '.mute <minutes>', admin: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        const muteArg = userMessage.trim().split(/\s+/)[1];
        const muteDuration = muteArg !== undefined ? parseInt(muteArg, 10) : undefined;
        if (muteArg !== undefined && (isNaN(muteDuration) || muteDuration <= 0)) {
            return ctx.reply('⚠️ *Invalid time*\n\nProvide a valid number of minutes, or use *.mute* with no number to mute now.');
        }
        await _m(sock, chatId, senderId, message, muteDuration);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function muteCommand(sock, chatId, senderId, message, durationInMinutes) {
    const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);
    if (!isBotAdmin) {
        await sock.sendMessage(
            chatId,
            {
                text: `🔐 Bot not admin

Please make me an admin first to mute the group.

_🔇 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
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

Only *group admins* can use *.mute*

_🔇 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
        return;
    }

    try {
        await sock.groupSettingUpdate(chatId, 'announcement');

        if (durationInMinutes !== undefined && durationInMinutes > 0) {
            const durationInMilliseconds = durationInMinutes * 60 * 1000;
            await sock.sendMessage(
                chatId,
                {
                    text: `🔇 Group muted

The group has been muted for *${durationInMinutes} minutes*.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );

            setTimeout(async () => {
                try {
                    await sock.groupSettingUpdate(chatId, 'not_announcement');
                    await sock.sendMessage(chatId, {
                        text: `🔊 Group unmuted

The group is now unmuted. free to chat!

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                        ...channelInfo,
                    });
                } catch (unmuteError) {
                    console.error('Error unmuting group:', unmuteError);
                }
            }, durationInMilliseconds);
        } else {
            await sock.sendMessage(
                chatId,
                {
                    text: `🔇 Group muted

The group has been muted.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
        }
    } catch (error) {
        console.error('Error muting/unmuting the group:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error

An error occurred while muting the group. try again.

_🛡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = muteCommand;
