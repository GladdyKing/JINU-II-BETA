const fs = require('fs');
const path = require('path');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const webp = require('node-webpmux');
const crypto = require('crypto');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'take', alias: ['steal'], category: 'Sticker & Image', use: '.take <packname>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message, args.split(' '));
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function takeCommand(sock, chatId, message, args) {
    try {
        const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        if (!quotedMessage?.stickerMessage) {
            await sock.sendMessage(chatId, {
                text: `⚠️ Invalid usage

Please *reply* to a sticker using *.take <packname>*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
                quoted: message,
            });
            return;
        }

        const packname = args.join(' ') || 'JINU-II BETA';

        try {
            const stickerBuffer = await downloadMediaMessage(
                {
                    key: {
                        remoteJid: chatId,
                        id: message.message.extendedTextMessage.contextInfo.stanzaId,
                        participant: message.key.participant,
                    },
                    message: quotedMessage,
                },
                'buffer',
                {},
                { logger: console, reuploadRequest: sock.updateMediaMessage }
            );

            if (!stickerBuffer) {
                await sock.sendMessage(chatId, {
                    text: `❌ Download failed

Failed to download sticker. try again.
`,
                    ...channelInfo,
                    quoted: message,
                });
                return;
            }

            const img = new webp.Image();
            await img.load(stickerBuffer);

            const json = { 'sticker-pack-id': crypto.randomBytes(32).toString('hex'), 'sticker-pack-name': packname, emojis: ['🤖'] };

            const exifAttr = Buffer.from([
                0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00,
                0x00, 0x00,
            ]);
            const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
            const exif = Buffer.concat([exifAttr, jsonBuffer]);
            exif.writeUIntLE(jsonBuffer.length, 14, 4);

            img.exif = exif;
            const finalBuffer = await img.save(null);

            await sock.sendMessage(chatId, { sticker: finalBuffer, ...channelInfo }, { quoted: message });
        } catch (error) {
            console.error('Sticker processing error:', error);
            await sock.sendMessage(chatId, {
                text: `❌ Sticker error

Error processing sticker. please try again.
`,
                ...channelInfo,
                quoted: message,
            });
        }
    } catch (error) {
        console.error('Error in take command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Command failed

Error processing *.take* command.
`,
            ...channelInfo,
            quoted: message,
        });
    }
}
const _m = takeCommand;
