const { panel } = require('../../lib/ui');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'staff', alias: ['admins', 'listadmin'], category: 'General', use: '.staff | .admins', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

async function staffCommand(sock, chatId, msg) {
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
        const listAdmin = groupAdmins.map((v, i) => `${i + 1}. @${v.id.split('@')[0]}`).join('\n');

        const owner =
            groupMetadata.owner || groupAdmins.find((p) => p.admin === 'superadmin')?.id || chatId.split('-')[0] + '@s.whatsapp.net';

        const caption = panel('👥', 'Group staff list', [
            `📛 *Group:* ${groupMetadata.subject}`,
            `👑 *Owner:* @${owner.split('@')[0]}`,
            '',
            `🛡️ *Admins:*`,
            ...groupAdmins.map((v, i) => `   ${i + 1}. @${v.id.split('@')[0]}`),
        ]);

        await sock.sendMessage(chatId, { image: { url: pp }, caption, mentions: [...groupAdmins.map((v) => v.id), owner], ...channelInfo });
    } catch (error) {
        console.error('❌ Error in staff command:', error);
        await sock.sendMessage(chatId, { text: panel('⚠️', 'Error occurred', ['Failed to fetch group admins.']), ...channelInfo });
    }
}

const _m = staffCommand;
