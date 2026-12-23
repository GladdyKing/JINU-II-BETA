const { delay } = require('@whiskeysockets/baileys');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'add', category: 'Admin', use: '.add 263xxxxxxx', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    const addArgs = userMessage.split(' ').slice(1);
    if (!addArgs.length) return ctx.reply('⚠️ *No number provided*\n\nPlease use *.add 263xxxxxxx*');
    await _m(sock, chatId, message, addArgs);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: 5 },
    },
};

async function addMemberCommand(sock, chatId, message, args) {
    try {
        if (!args || args.length === 0) {
            await sock.sendMessage(
                chatId,
                {
                    text: `⚠️ No number provided

Please provide a valid number.
Ex: *.add 263771234567*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        const raw = args[0].replace(/[^0-9]/g, '');
        if (raw.length < 8 || raw.length > 15) throw new Error('Invalid number length');

        const jid = `${raw}@s.whatsapp.net`;

        await sock.groupParticipantsUpdate(chatId, [jid], 'add');
        await delay(1000);

        await sock.sendMessage(
            chatId,
            {
                text: `✅ Member added

User: @${raw}
Group: *${chatId.split('@')[0]}*
`,
                mentions: [jid],
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error adding member:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `❌ Error

Failed to add member.
Check if:
Bot is an admin
Number is on whatsapp
  • User allows group invites

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = addMemberCommand;
