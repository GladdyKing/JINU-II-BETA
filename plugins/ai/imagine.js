const axios = require('axios');
const { fetchBuffer } = require('../../lib/myfunc');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'imagine', alias: ['flux', 'dalle'], category: 'AI Commands', use: '.imagine <prompt>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function imagineCommand(sock, chatId, message) {
    try {
        const prompt = message.message?.conversation?.trim() || message.message?.extendedTextMessage?.text?.trim() || '';

        const imagePrompt = prompt.slice(8).trim();

        if (!imagePrompt) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🎨 Missing prompt

Please provide a prompt for image generation.
Example: *.imagine a futuristic city skyline at night*

_🖌 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        await sock.sendMessage(
            chatId,
            {
                text: `🧠 Processing prompt

Generating your image... please wait.

_🎨 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );

        const enhancedPrompt = enhancePrompt(imagePrompt);

        let response;
        const seed = Math.floor(Math.random() * 1e9);
        for (const model of ['flux', 'turbo']) {
            try {
                response = await axios.get(`https://image.pollinations.ai/prompt/${encodeURIComponent(enhancedPrompt)}`, {
                    params: { width: 1024, height: 1024, nologo: true, model, seed },
                    responseType: 'arraybuffer',
                    timeout: 90000,
                    headers: { 'User-Agent': 'Mozilla/5.0' },
                });
                if (String(response.headers['content-type'] || '').startsWith('image')) break;
                response = null;
            } catch {
                response = null;
            }
        }
        if (!response) throw new Error('image generation failed');

        const imageBuffer = Buffer.from(response.data);

        await sock.sendMessage(
            chatId,
            {
                image: imageBuffer,
                caption: `🖼️ Image generated

Prompt: *${imagePrompt}*
Enhanced: *${enhancedPrompt}*

_🎨 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in imagine command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error occurred

Failed to generate image from prompt.
Please try again later.

_🖌 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

function enhancePrompt(prompt) {
    const qualityEnhancers = [
        'high quality',
        'detailed',
        'masterpiece',
        'best quality',
        'ultra realistic',
        '4k',
        'highly detailed',
        'professional photography',
        'cinematic lighting',
        'sharp focus',
    ];

    const numEnhancers = Math.floor(Math.random() * 2) + 3;
    const selectedEnhancers = qualityEnhancers.sort(() => Math.random() - 0.5).slice(0, numEnhancers);

    return `${prompt}, ${selectedEnhancers.join(', ')}`;
}

const _m = imagineCommand;
