const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'joke', category: 'General', use: '.joke', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

const _m = async function (sock, chatId, message) {
    try {
        const response = await axios.get('https://icanhazdadjoke.com/', { headers: { Accept: 'application/json' } });

        const joke = response.data.joke;

        await sock.sendMessage(
            chatId,
            {
                text: `😂 Dad joke of the day

${joke}

_🤖 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error fetching joke:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Sorry, i could not fetch a joke right now.

_🤖 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
};
