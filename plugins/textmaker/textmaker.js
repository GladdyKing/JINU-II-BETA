const axios = require('axios');
const mumaker = require('mumaker');

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

const messageTemplates = {
    error: (message) => ({
        text: `❌ Error

${message}

_🎨 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        ...channelInfo,
    }),
    success: (text, imageUrl) => ({
        image: { url: imageUrl },
        caption: `✅ Text generated

*${text}*

_🎨 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        ...channelInfo,
    }),
};

async function textmakerCommand(sock, chatId, message, q, type) {
    try {
        if (!q) {
            return await sock.sendMessage(chatId, messageTemplates.error('Please provide text to generate\nExample: *.metallic Nick*'), {
                quoted: message,
            });
        }

        const text = q.split(' ').slice(1).join(' ');
        if (!text) {
            return await sock.sendMessage(chatId, messageTemplates.error('Please provide text to generate\nExample: *.metallic Nick*'), {
                quoted: message,
            });
        }

        let result;
        const effects = {
            metallic: 'https://en.ephoto360.com/impressive-decorative-3d-metal-text-effect-798.html',
            ice: 'https://en.ephoto360.com/ice-text-effect-online-101.html',
            snow: 'https://en.ephoto360.com/create-a-snow-3d-text-effect-free-online-621.html',
            impressive: 'https://en.ephoto360.com/create-3d-colorful-paint-text-effect-online-801.html',
            matrix: 'https://en.ephoto360.com/matrix-text-effect-154.html',
            light: 'https://en.ephoto360.com/light-text-effect-futuristic-technology-style-648.html',
            neon: 'https://en.ephoto360.com/create-colorful-neon-light-text-effects-online-797.html',
            devil: 'https://en.ephoto360.com/neon-devil-wings-text-effect-online-683.html',
            purple: 'https://en.ephoto360.com/purple-text-effect-online-100.html',
            thunder: 'https://en.ephoto360.com/thunder-text-effect-online-97.html',
            leaves: 'https://en.ephoto360.com/green-brush-text-effect-typography-maker-online-153.html',
            1917: 'https://en.ephoto360.com/1917-style-text-effect-523.html',
            arena: 'https://en.ephoto360.com/create-cover-arena-of-valor-by-mastering-360.html',
            hacker: 'https://en.ephoto360.com/create-anonymous-hacker-avatars-cyan-neon-677.html',
            sand: 'https://en.ephoto360.com/write-names-and-messages-on-the-sand-online-582.html',
            blackpink: 'https://en.ephoto360.com/create-a-blackpink-style-logo-with-members-signatures-810.html',
            glitch: 'https://en.ephoto360.com/create-digital-glitch-text-effects-online-767.html',
            fire: 'https://en.ephoto360.com/flame-lettering-effect-372.html',
        };

        if (!effects[type]) {
            return await sock.sendMessage(chatId, messageTemplates.error('❌ Invalid text effect type'), { quoted: message });
        }

        result = await mumaker.ephoto(effects[type], text);

        if (!result || !result.image) {
            throw new Error('No image URL received from the API');
        }

        await sock.sendMessage(chatId, messageTemplates.success(text, result.image), { quoted: message });
    } catch (error) {
        console.error('❌ Error in textmaker command:', error);
        await sock.sendMessage(chatId, messageTemplates.error(`Error: ${error.message}`), { quoted: message });
    }
}

const _m = textmakerCommand;

module.exports = [
    {
        name: 'metallic',
        category: 'Textmaker',
        usage: '.metallic <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'metallic');
        },
    },
    {
        name: 'ice',
        category: 'Textmaker',
        usage: '.ice <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'ice');
        },
    },
    {
        name: 'snow',
        category: 'Textmaker',
        usage: '.snow <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'snow');
        },
    },
    {
        name: 'impressive',
        category: 'Textmaker',
        usage: '.impressive <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'impressive');
        },
    },
    {
        name: 'matrix',
        category: 'Textmaker',
        usage: '.matrix <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'matrix');
        },
    },
    {
        name: 'light',
        category: 'Textmaker',
        usage: '.light <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'light');
        },
    },
    {
        name: 'neon',
        category: 'Textmaker',
        usage: '.neon <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'neon');
        },
    },
    {
        name: 'devil',
        category: 'Textmaker',
        usage: '.devil <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'devil');
        },
    },
    {
        name: 'purple',
        category: 'Textmaker',
        usage: '.purple <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'purple');
        },
    },
    {
        name: 'thunder',
        category: 'Textmaker',
        usage: '.thunder <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'thunder');
        },
    },
    {
        name: 'leaves',
        category: 'Textmaker',
        usage: '.leaves <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'leaves');
        },
    },
    {
        name: '1917',
        category: 'Textmaker',
        usage: '.1917 <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, '1917');
        },
    },
    {
        name: 'arena',
        category: 'Textmaker',
        usage: '.arena <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'arena');
        },
    },
    {
        name: 'hacker',
        category: 'Textmaker',
        usage: '.hacker <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'hacker');
        },
    },
    {
        name: 'sand',
        category: 'Textmaker',
        usage: '.sand <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'sand');
        },
    },
    {
        name: 'blackpink',
        category: 'Textmaker',
        usage: '.blackpink <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'blackpink');
        },
    },
    {
        name: 'glitch',
        category: 'Textmaker',
        usage: '.glitch <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'glitch');
        },
    },
    {
        name: 'fire',
        category: 'Textmaker',
        usage: '.fire <text>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m(sock, chatId, message, userMessage, 'fire');
        },
    },
];
