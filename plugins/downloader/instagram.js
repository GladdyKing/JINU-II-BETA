const { igdl } = require('ruhend-scraper');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'instagram', alias: ['insta', 'ig'], category: 'Downloader', use: '.instagram <link>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

const processedMessages = new Set();

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function instagramCommand(sock, chatId, message) {
    try {
        if (processedMessages.has(message.key.id)) return;
        processedMessages.add(message.key.id);
        setTimeout(() => processedMessages.delete(message.key.id), 5 * 60 * 1000);

        const text = message.message?.conversation || message.message?.extendedTextMessage?.text;

        if (!text) {
            await sock.sendMessage(chatId, {
                text: `📎 Instagram link missing

Please provide a valid instagram video link.

_📥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const instagramPatterns = [
            /https?:\/\/(?:www\.)?instagram\.com\//,
            /https?:\/\/(?:www\.)?instagr\.am\//,
            /https?:\/\/(?:www\.)?instagram\.com\/p\//,
            /https?:\/\/(?:www\.)?instagram\.com\/reel\//,
            /https?:\/\/(?:www\.)?instagram\.com\/tv\//,
        ];

        const isValidUrl = instagramPatterns.some((pattern) => pattern.test(text));

        if (!isValidUrl) {
            await sock.sendMessage(chatId, {
                text: `❌ Invalid link

That is not a valid instagram post, reel, or tv link.

_📥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        await sock.sendMessage(chatId, { react: { text: '🔄', key: message.key } });

        const downloadData = await igdl(text);

        if (!downloadData || !downloadData.data || downloadData.data.length === 0) {
            await sock.sendMessage(chatId, {
                text: `⚠️ No media found

There was no media at the provided link.

_📥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const mediaData = downloadData.data;
        for (let i = 0; i < Math.min(20, mediaData.length); i++) {
            const media = mediaData[i];
            const mediaUrl = media.url;

            const isVideo =
                /\.(mp4|mov|avi|mkv|webm)$/i.test(mediaUrl) || media.type === 'video' || text.includes('/reel/') || text.includes('/tv/');

            if (isVideo) {
                await sock.sendMessage(
                    chatId,
                    {
                        video: { url: mediaUrl },
                        mimetype: 'video/mp4',
                        caption: `🎬 Insta video downloaded

Source: instagram.com
Status: ✅ complete

_📥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                        ...channelInfo,
                    },
                    { quoted: message }
                );
            } else {
                await sock.sendMessage(
                    chatId,
                    {
                        image: { url: mediaUrl },
                        caption: `🖼️ Insta image downloaded

Source: instagram.com
Status: ✅ complete

_📥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                        ...channelInfo,
                    },
                    { quoted: message }
                );
            }
        }
    } catch (error) {
        console.error('❌ Error in Instagram command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Something went wrong while processing the link.

_📥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = instagramCommand;
