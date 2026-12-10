const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'compliment', category: 'Fun', use: '.compliment @user', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.complimentCommand(sock, chatId, message);
});

const compliments = [
    "You're amazing just the way you are!",
    'You have a great sense of humor!',
    "You're incredibly thoughtful and kind.",
    'You are more powerful than you know.',
    'You light up the room!',
    "You're a true friend.",
    'You inspire me!',
    'Your creativity knows no bounds!',
    'You have a heart of gold.',
    'You make a difference in the world.',
    'Your positivity is contagious!',
    'You have an incredible work ethic.',
    'You bring out the best in people.',
    "Your smile brightens everyone's day.",
    "You're so talented in everything you do.",
    'Your kindness makes the world a better place.',
    'You have a unique and wonderful perspective.',
    'Your enthusiasm is truly inspiring!',
    'You are capable of achieving great things.',
    'You always know how to make someone feel special.',
    'Your confidence is admirable.',
    'You have a beautiful soul.',
    'Your generosity knows no limits.',
    'You have a great eye for detail.',
    'Your passion is truly motivating!',
    'You are an amazing listener.',
    "You're stronger than you think!",
    'Your laughter is infectious.',
    'You have a natural gift for making others feel valued.',
    'You make the world a better place just by being in it.',
];

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function complimentCommand(sock, chatId, message) {
    try {
        if (!message || !chatId) {
            console.log('Invalid message or chatId:', { message, chatId });
            return;
        }

        let userToCompliment;

        if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
            userToCompliment = message.message.extendedTextMessage.contextInfo.mentionedJid[0];
        } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
            userToCompliment = message.message.extendedTextMessage.contextInfo.participant;
        }

        if (!userToCompliment) {
            await sock.sendMessage(chatId, {
                text: `💬 Compliment mode

Please *mention* or *reply* to a user to send a compliment.

_✨ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const compliment = compliments[Math.floor(Math.random() * compliments.length)];

        await new Promise((resolve) => setTimeout(resolve, 1000));

        await sock.sendMessage(chatId, {
            text: `🌟 Compliment delivered 🌟

Hey @${userToCompliment.split('@')[0]},
  ${compliment}

_✨ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            mentions: [userToCompliment],
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in compliment command:', error);
        const fallback = `⚠️ Error occurred

An error occurred while sending the compliment.
Reason: ${error.message}

_✨ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(chatId, { text: fallback, ...channelInfo });
    }
}

const _m = { complimentCommand };
