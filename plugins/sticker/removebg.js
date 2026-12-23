const axios = require('axios');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { uploadImage } = require('../../lib/uploadImage');
const settings = require('../../settings');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'removebg', alias: ['rmbg', 'nobg'], category: 'Sticker & Image', use: '.removebg', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.exec(sock, message, userMessage.split(' ').slice(1));
    }
);

async function getQuotedOrOwnImageUrl(sock, message) {
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (quoted?.imageMessage) {
        const stream = await downloadContentFromMessage(quoted.imageMessage, 'image');
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        return await uploadImage(buffer);
    }

    if (message.message?.imageMessage) {
        const stream = await downloadContentFromMessage(message.message.imageMessage, 'image');
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        return await uploadImage(buffer);
    }

    return null;
}

const _m = {
    name: 'removebg',
    alias: ['rmbg', 'nobg'],
    category: 'general',
    desc: 'Remove background from images',
    async exec(sock, message, args) {
        try {
            const chatId = message.key.remoteJid;
            let imageUrl = null;

            if (args.length > 0) {
                const url = args.join(' ');
                if (isValidUrl(url)) {
                    imageUrl = url;
                } else {
                    return sock.sendMessage(
                        chatId,
                        { text: '❌ Invalid URL provided.\n\nUsage: `.removebg https://example.com/image.jpg`' },
                        { quoted: message }
                    );
                }
            } else {
                imageUrl = await getQuotedOrOwnImageUrl(sock, message);

                if (!imageUrl) {
                    return sock.sendMessage(
                        chatId,
                        {
                            text: '📸 *Remove Background Command*\n\nUsage:\n• `.removebg <image_url>`\n• Reply to an image with `.removebg`\n• Send image with `.removebg`\n\nExample: `.removebg https://example.com/image.jpg`',
                        },
                        { quoted: message }
                    );
                }
            }

            let response;
            const rbKey = settings.removebgApiKey;
            if (rbKey) {
                try {
                    response = await axios.post(
                        'https://api.remove.bg/v1.0/removebg',
                        { image_url: imageUrl, size: 'auto', format: 'png' },
                        { responseType: 'arraybuffer', timeout: 45000, headers: { 'X-Api-Key': rbKey } }
                    );
                } catch (e) {
                    console.error('[removebg] remove.bg:', e.message);
                }
            }
            if (!response) {
                response = await axios.get(`https://api.siputzx.my.id/api/iloveimg/removebg?image=${encodeURIComponent(imageUrl)}`, {
                    responseType: 'arraybuffer',
                    timeout: 30000,
                    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                });
            }

            if (response.status === 200 && response.data) {
                await sock.sendMessage(
                    chatId,
                    { image: response.data, caption: '✨ *Background removed successfully!*\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_' },
                    { quoted: message }
                );
            } else {
                throw new Error('Failed to process image');
            }
        } catch (error) {
            console.error('RemoveBG Error:', error.message);

            let errorMessage = '❌ Failed to remove background.';

            if (error.response?.status === 429) {
                errorMessage = '⏰ Rate limit exceeded. Please try again later.';
            } else if (error.response?.status === 400) {
                errorMessage = '❌ Invalid image URL or format.';
            } else if (error.response?.status === 500) {
                errorMessage = '🔧 Server error. Please try again later.';
            } else if (error.code === 'ECONNABORTED') {
                errorMessage = '⏰ Request timeout. Please try again.';
            } else if (error.message.includes('ENOTFOUND') || error.message.includes('ECONNREFUSED')) {
                errorMessage = '🌐 Network error. Please check your connection.';
            }

            await sock.sendMessage(chatId, { text: errorMessage }, { quoted: message });
        }
    },
};

function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}
