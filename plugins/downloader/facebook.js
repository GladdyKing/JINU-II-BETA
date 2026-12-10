const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'facebook', alias: ['fb'], category: 'Downloader', use: '.facebook <link>', filename: __filename },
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

async function facebookCommand(sock, chatId, message) {
    try {
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text;
        const url = text.split(' ').slice(1).join(' ').trim();

        if (!url) {
            await sock.sendMessage(chatId, {
                text: `📹 Missing facebook URL

Please provide a facebook video link.
Example: *.fb https://www.facebook.com/...*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        if (!url.includes('facebook.com')) {
            await sock.sendMessage(chatId, {
                text: `❌ Invalid link

That is not a facebook video URL.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        await sock.sendMessage(chatId, { react: { text: '🔄', key: message.key } });

        const fbvid = await require('../../lib/feeds')
            .facebook(url)
            .catch(() => null);

        if (!fbvid) {
            await sock.sendMessage(chatId, {
                text: `⚠️ Download failed\n❌ Couldn't get this video. It may be private or the link is invalid.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        if (!fbvid) {
            await sock.sendMessage(chatId, {
                text: `❌ Invalid video data

Please check the video link and try again.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const tmpDir = path.join(process.cwd(), 'tmp');
        if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

        const tempFile = path.join(tmpDir, `fb_${Date.now()}.mp4`);

        const videoResponse = await axios({
            method: 'GET',
            url: fbvid,
            responseType: 'stream',
            headers: {
                'User-Agent': 'Mozilla/5.0',
                Accept: 'video/mp4,video/*;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                Range: 'bytes=0-',
                Connection: 'keep-alive',
                Referer: 'https://www.facebook.com/',
            },
        });

        const writer = fs.createWriteStream(tempFile);
        videoResponse.data.pipe(writer);

        await new Promise((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
        });

        if (!fs.existsSync(tempFile) || fs.statSync(tempFile).size === 0) {
            throw new Error('Failed to download video');
        }

        await sock.sendMessage(
            chatId,
            {
                video: { url: tempFile },
                mimetype: 'video/mp4',
                caption: `📥 Facebook video downloaded

Source: facebook.com
Status: ✅ complete

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );

        try {
            fs.unlinkSync(tempFile);
        } catch (err) {
            console.error('Error cleaning up temp file:', err);
        }
    } catch (error) {
        console.error('❌ Error in Facebook command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

An error occurred while processing the facebook video.
Error: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = facebookCommand;
