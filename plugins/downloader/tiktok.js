const { ttdl } = require('ruhend-scraper');
const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'tiktok', alias: ['tt'], category: 'Downloader', use: '.tiktok <link>', filename: __filename },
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

async function tiktokCommand(sock, chatId, message) {
    try {
        if (processedMessages.has(message.key.id)) return;
        processedMessages.add(message.key.id);
        setTimeout(() => processedMessages.delete(message.key.id), 5 * 60 * 1000);

        const text = message.message?.conversation || message.message?.extendedTextMessage?.text;
        const url = text?.split(' ').slice(1).join(' ').trim();

        if (!url) {
            await sock.sendMessage(chatId, {
                text: `⚠️ Missing URL

Please provide a tiktok video link.

_📲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
                quoted: message,
            });
            return;
        }

        const tiktokPatterns = [
            /https?:\/\/(?:www\.)?tiktok\.com\//,
            /https?:\/\/(?:vm\.)?tiktok\.com\//,
            /https?:\/\/(?:vt\.)?tiktok\.com\//,
            /https?:\/\/(?:www\.)?tiktok\.com\/@/,
            /https?:\/\/(?:www\.)?tiktok\.com\/t\//,
        ];

        if (!tiktokPatterns.some((p) => p.test(url))) {
            await sock.sendMessage(chatId, {
                text: `❌ Invalid link

That is not a valid tiktok video URL.

_📲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
                quoted: message,
            });
            return;
        }

        await sock.sendMessage(chatId, { react: { text: '🔄', key: message.key } });

        try {
            let downloadData = await ttdl(url);

            if (!downloadData?.data?.length) {
                let videoUrl = null;
                try {
                    const apiResponse = await axios.get('https://www.tikwm.com/api/', {
                        params: { url, hd: 1 },
                        timeout: 25000,
                        headers: { 'User-Agent': 'Mozilla/5.0' },
                    });
                    const d = apiResponse.data?.data;
                    videoUrl = d?.hdplay || d?.play || null;
                    if (videoUrl && !/^https?:/i.test(videoUrl)) videoUrl = 'https://www.tikwm.com' + videoUrl;
                } catch (e) {
                    console.error('[tiktok] tikwm:', e.message);
                }

                if (videoUrl) {
                    await sock.sendMessage(
                        chatId,
                        {
                            video: { url: videoUrl },
                            mimetype: 'video/mp4',
                            caption: `✅ Downloaded

From tiktok

_📲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                            ...channelInfo,
                        },
                        { quoted: message }
                    );
                    return;
                }
            }

            if (!downloadData?.data?.length) {
                await sock.sendMessage(chatId, {
                    text: `❌ No media found

Try a different tiktok link.

_📲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                    quoted: message,
                });
                return;
            }

            const mediaData = downloadData.data;
            for (let i = 0; i < Math.min(20, mediaData.length); i++) {
                const media = mediaData[i];
                const mediaUrl = media.url;
                const isVideo = /\.(mp4|mov|avi|mkv|webm)$/i.test(mediaUrl) || media.type === 'video';

                const content = isVideo ? { video: { url: mediaUrl }, mimetype: 'video/mp4' } : { image: { url: mediaUrl } };

                await sock.sendMessage(
                    chatId,
                    {
                        ...content,
                        caption: `✅ Downloaded

From tiktok

_📲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                        ...channelInfo,
                    },
                    { quoted: message }
                );
            }
        } catch (error) {
            console.error('Error in TikTok download:', error);
            await sock.sendMessage(chatId, {
                text: `❌ Download failed

Could not fetch tiktok media.
`,
                ...channelInfo,
                quoted: message,
            });
        }
    } catch (error) {
        console.error('Error in TikTok command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Please try again later.
`,
            ...channelInfo,
            quoted: message,
        });
    }
}

const _m = tiktokCommand;
