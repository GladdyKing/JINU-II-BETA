const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'resetlink', alias: ['revoke', 'anularlink'], category: 'Admin', use: '.resetlink', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, senderId, message);
    }
);

async function resetlinkCommand(sock, chatId, senderId, message) {
    const channelInfo = {
        contextInfo: {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
        },
    };

    try {
        const groupMetadata = await sock.groupMetadata(chatId);

        const isAdmin = groupMetadata.participants
            .filter((p) => p.admin)
            .map((p) => p.id)
            .includes(senderId);

        const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
        const isBotAdmin = groupMetadata.participants
            .filter((p) => p.admin)
            .map((p) => p.id)
            .includes(botId);

        if (!isAdmin) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🚫 Access denied

Only *group admins* can use *.resetlink*

_🔗 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        if (!isBotAdmin) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🔐 Bot not admin

Please make me an admin first to reset the group link.

_🔗 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        const newCode = await sock.groupRevokeInvite(chatId);

        await sock.sendMessage(chatId, {
            text: `✅ Group link reset

New invite link:
  https://chat.whatsapp.com/${newCode}

_🔗 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in resetlink command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to reset group link. please try again.

_🔗 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = resetlinkCommand;
