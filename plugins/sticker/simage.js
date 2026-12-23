const imgtools = require('../../lib/imgtools');
const fs = require('fs');
const fsPromises = require('fs/promises');
const fse = require('fs-extra');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'simage', category: 'Sticker & Image', use: '.simage <reply to sticker>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        if (!quoted?.stickerMessage) return ctx.reply('⚠️ *Usage*\n\nReply to a sticker with *.simage* to convert it.');
        await _m(sock, quoted, chatId, message);
    }
);

const tempDir = './temp';
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

const scheduleFileDeletion = (filePath) => {
    setTimeout(
        async () => {
            try {
                await fse.remove(filePath);
                console.log(`🧹 File deleted: ${filePath}`);
            } catch (error) {
                console.error(`❌ Failed to delete file:`, error);
            }
        },
        5 * 60 * 1000
    );
};

const convertStickerToImage = async (sock, quotedMessage, chatId, message) => {
    try {
        const stickerMessage = quotedMessage?.stickerMessage;
        if (!stickerMessage) {
            await sock.sendMessage(
                chatId,
                {
                    text: `⚠️ No sticker detected

Please *reply* to a sticker to convert it to image.

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        const stickerFilePath = path.join(tempDir, `sticker_${Date.now()}.webp`);
        const outputImagePath = path.join(tempDir, `converted_${Date.now()}.png`);

        const stream = await downloadContentFromMessage(stickerMessage, 'sticker');
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

        await fsPromises.writeFile(stickerFilePath, buffer);
        await fsPromises.writeFile(outputImagePath, await imgtools.toPng(buffer));

        const imageBuffer = await fsPromises.readFile(outputImagePath);

        await sock.sendMessage(
            chatId,
            {
                image: imageBuffer,
                caption: `✅ Sticker converted

Here is your image version of the sticker.

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );

        scheduleFileDeletion(stickerFilePath);
        scheduleFileDeletion(outputImagePath);
    } catch (error) {
        console.error('❌ Error converting sticker to image:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Conversion failed

An error occurred while converting the sticker.

_🖼 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
};

const _m = convertStickerToImage;
