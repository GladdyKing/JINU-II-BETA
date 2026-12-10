const { panel } = require('../../lib/ui');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'groupinfo', alias: ['infogp', 'infogrupo', 'ginfo'], category: 'General', use: '.groupinfo', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

async function groupInfoCommand(sock, chatId, msg) {
    const channelInfo = {
        contextInfo: {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
        },
    };

    try {
        const groupMetadata = await sock.groupMetadata(chatId);

        let pp;
        try {
            pp = await sock.profilePictureUrl(chatId, 'image');
        } catch {
            pp = 'https://i.imgur.com/2wzGhpF.jpeg';
        }

        const participants = groupMetadata.participants;
        const groupAdmins = participants.filter((p) => p.admin);
        const listAdmin = groupAdmins.map((v, i) => `  ${i + 1}. @${v.id.split('@')[0]}`).join('\n');

        const owner =
            groupMetadata.owner || groupAdmins.find((p) => p.admin === 'superadmin')?.id || chatId.split('-')[0] + '@s.whatsapp.net';

        const caption = panel('🧾', 'Group info', [
            `♻️ *ID:* ${groupMetadata.id}`,
            `🔖 *Name:* ${groupMetadata.subject}`,
            `👥 *Members:* ${participants.length}`,
            `🤿 *Owner:* @${owner.split('@')[0]}`,
            `🕵🏻‍♂️ *Admins:*`,
            ...groupAdmins.map((v, i) => `   ${i + 1}. @${v.id.split('@')[0]}`),
            '',
            `📌 *Description:*`,
            `   ${groupMetadata.desc?.toString() || 'No description'}`,
        ]);

        await sock.sendMessage(chatId, { image: { url: pp }, caption, mentions: [...groupAdmins.map((v) => v.id), owner], ...channelInfo });
    } catch (error) {
        console.error('❌ Error in groupinfo command:', error);
        await sock.sendMessage(chatId, {
            text: panel('⚠️', 'Error', ['Failed to retrieve group info.', 'Please try again later.']),
            ...channelInfo,
        });
    }
}

const _m = groupInfoCommand;
