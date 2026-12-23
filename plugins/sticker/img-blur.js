const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const imgtools = require('../../lib/imgtools');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'blur', category: 'Sticker & Image', use: '.blur <image>', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message, quoted);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function blurCommand(sock, chatId, message, quotedMessage) {
    try {
        let imageBuffer;

        if (quotedMessage) {
            if (!quotedMessage.imageMessage) {
                await sock.sendMessage(chatId, {
                    text: `❌ Invalid reply

Please *reply* to an image message.

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                });
                return;
            }

            const quoted = { message: { imageMessage: quotedMessage.imageMessage } };

            imageBuffer = await downloadMediaMessage(quoted, 'buffer', {}, {});
        } else if (message.message?.imageMessage) {
            imageBuffer = await downloadMediaMessage(message, 'buffer', {}, {});
        } else {
            await sock.sendMessage(chatId, {
                text: `⚠️ No image found

Please *reply* to an image or send one with *.blur*

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const blurredImage = await imgtools.blur(imageBuffer, 10);

        await sock.sendMessage(chatId, {
            image: blurredImage,
            caption: `✅ Image blurred

Your image has been smoothly blurred.

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in blur command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to blur image. please try again.

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = blurCommand;
