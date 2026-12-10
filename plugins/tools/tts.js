const gTTS = require('gtts');
const fs = require('fs');
const path = require('path');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'tts', category: 'General', use: '.tts <text>', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, args, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function ttsCommand(sock, chatId, text, message, language = 'en') {
    try {
        if (!text) {
            await sock.sendMessage(chatId, {
                text: `❌ Missing text

Please provide text for TTS conversion.
  Example: *.tts Hello world*
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        const fileName = `tts-${Date.now()}.mp3`;
        const filePath = path.join(__dirname, '..', '..', 'assets', fileName);

        const gtts = new gTTS(text, language);
        gtts.save(filePath, async function (err) {
            if (err) {
                await sock.sendMessage(chatId, {
                    text: `❌ TTS error

Failed to generate audio from text.
`,
                    quoted: message,
                    ...channelInfo,
                });
                return;
            }

            await sock.sendMessage(chatId, {
                audio: { url: filePath },
                mimetype: 'audio/mpeg',
                caption: `🔊 Text to speech

*${text}*

_🔊 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                quoted: message,
                ...channelInfo,
            });

            fs.unlinkSync(filePath);
        });
    } catch (error) {
        console.error('Error in TTS command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Unable to process TTS request.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

const _m = ttsCommand;
