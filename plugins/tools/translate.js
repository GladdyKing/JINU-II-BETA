const fetch = require('node-fetch');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'translate', alias: ['trt'], category: 'General', use: '.trt <text> <lang>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.handleTranslateCommand(sock, chatId, message, userMessage.slice(userMessage.startsWith('.translate') ? 10 : 4));
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function handleTranslateCommand(sock, chatId, message, match) {
    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('composing', chatId);

        let textToTranslate = '';
        let lang = '';

        const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        if (quotedMessage) {
            textToTranslate =
                quotedMessage.conversation ||
                quotedMessage.extendedTextMessage?.text ||
                quotedMessage.imageMessage?.caption ||
                quotedMessage.videoMessage?.caption ||
                '';

            lang = match.trim();
        } else {
            const args = match.trim().split(' ');
            if (args.length < 2) {
                await sock.sendMessage(chatId, {
                    text: `🌐 Translator usage

1. *.translate <text> <lang>*
2. *Reply with.translate <lang>*

Examples:
.translate hello fr
.trt bonjour en

Language codes:
  fr - French | es - Spanish | de - German
  it - Italian | pt - Portuguese | ru - Russian
  ja - Japanese | ko - Korean | zh - Chinese
  ar - Arabic | hi - Hindi

_🌐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    quoted: message,
                    ...channelInfo,
                });
                return;
            }

            lang = args.pop();
            textToTranslate = args.join(' ');
        }

        if (!textToTranslate) {
            await sock.sendMessage(chatId, {
                text: `❌ No text found

Please provide text or reply to a message.
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        let translatedText = null;

        try {
            const res1 = await fetch(
                `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${encodeURIComponent(textToTranslate)}`
            );
            if (res1.ok) {
                const data = await res1.json();
                translatedText = data?.[0]?.[0]?.[0];
            }
        } catch {}

        if (!translatedText) {
            try {
                const res2 = await fetch(
                    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(textToTranslate)}&langpair=auto|${lang}`
                );
                if (res2.ok) {
                    const data = await res2.json();
                    translatedText = data?.responseData?.translatedText;
                }
            } catch {}
        }

        if (!translatedText) {
            try {
                const res3 = await fetch(`https://api.dreaded.site/api/translate?text=${encodeURIComponent(textToTranslate)}&lang=${lang}`);
                if (res3.ok) {
                    const data = await res3.json();
                    translatedText = data?.translated;
                }
            } catch {}
        }

        if (!translatedText) {
            await sock.sendMessage(chatId, {
                text: `❌ Translation failed

All apis failed. try again later.
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        await sock.sendMessage(chatId, {
            text: `🌐 Translated text

${translatedText}

_🌐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            quoted: message,
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in translate command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to translate. please try again.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

const _m = { handleTranslateCommand };
