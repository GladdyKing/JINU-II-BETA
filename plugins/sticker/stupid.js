const fetch = require('node-fetch');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'stupid', alias: ['itssostupid'], category: 'Fun', use: '.stupid @user [text]', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.stupidCommand(sock, chatId, quoted, mentioned, senderId, userMessage.split(' ').slice(1));
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function stupidCommand(sock, chatId, quotedMsg, mentionedJid, sender, args, message) {
    try {
        let who = quotedMsg ? quotedMsg.sender : mentionedJid?.[0] ? mentionedJid[0] : sender;

        let text = args?.length > 0 ? args.join(' ') : 'im+stupid';

        let avatarUrl;
        try {
            avatarUrl = await sock.profilePictureUrl(who, 'image');
        } catch (error) {
            console.error('Error fetching profile picture:', error);
            avatarUrl = 'https://telegra.ph/file/24fa902ead26340f3df2c.png';
        }

        const apiUrl = `https://some-random-api.com/canvas/misc/its-so-stupid?avatar=${encodeURIComponent(avatarUrl)}&dog=${encodeURIComponent(text)}`;
        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error(`API responded with status: ${response.status}`);
        }

        const imageBuffer = await response.buffer();

        await sock.sendMessage(
            chatId,
            {
                image: imageBuffer,
                caption: `🧠 Stupid card generated

*Target:* @${who.split('@')[0]}
*Text:* ${text.replace(/\+/g, ' ')}

_🤡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                mentions: [who],
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in stupid command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to generate stupid card.
Please try again later.

_🤡 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { stupidCommand };
