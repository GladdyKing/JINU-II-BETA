const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'ship', category: 'Fun', use: '.ship @user', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

async function shipCommand(sock, chatId, msg) {
    const channelInfo = {
        contextInfo: {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
        },
    };

    try {
        const metadata = await sock.groupMetadata(chatId);
        const participants = metadata.participants.map((v) => v.id);

        if (participants.length < 2) {
            await sock.sendMessage(
                chatId,
                {
                    text: `⚠️ Not enough members

You need at least 2 people in the group to ship.

_💘 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: msg }
            );
            return;
        }

        let firstUser = participants[Math.floor(Math.random() * participants.length)];
        let secondUser;

        do {
            secondUser = participants[Math.floor(Math.random() * participants.length)];
        } while (secondUser === firstUser);

        const formatMention = (id) => '@' + id.split('@')[0];

        await sock.sendMessage(
            chatId,
            {
                text: `💞 Random ship generated

${formatMention(firstUser)} ❤️ ${formatMention(secondUser)}
Congratulations on your new bond 💖🍻

_💘 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                mentions: [firstUser, secondUser],
                ...channelInfo,
            },
            { quoted: msg }
        );
    } catch (error) {
        console.error('❌ Error in ship command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to generate ship. make sure this is a group.

_💘 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: msg }
        );
    }
}

const _m = shipCommand;
