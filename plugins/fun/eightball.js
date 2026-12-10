const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: '8ball', category: 'General', use: '.8ball <question>', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.eightBallCommand(sock, chatId, args);
});

const eightBallResponses = [
    'Yes, definitely!',
    'No way!',
    'Ask again later.',
    'It is certain.',
    'Very doubtful.',
    'Without a doubt.',
    'My reply is no.',
    'Signs point to yes.',
];

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function eightBallCommand(sock, chatId, question) {
    if (!question) {
        await sock.sendMessage(chatId, {
            text: `🎱 Eight-ball requires a question

Please ask a question for the magic ball to answer.

_🔮 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    const randomResponse = eightBallResponses[Math.floor(Math.random() * eightBallResponses.length)];

    await sock.sendMessage(chatId, {
        text: `🎱 Eight-ball responds

Outcome: *${randomResponse}*

_🔮 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        ...channelInfo,
    });
}

const _m = { eightBallCommand };
