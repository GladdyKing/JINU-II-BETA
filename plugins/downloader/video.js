const yts = require('yt-search');
const APIs = require('../../lib/api');
const { hedge } = require('../../lib/helpers');
const { fetchWhatsAppVideo } = require('../../lib/waVideo');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'video', alias: ['ytmp4'], category: 'Downloader', use: '.video <song name>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

const HEAD = '❍ *JINU-II BETA video bot* ❍─╮';
const FOOT = '';
const box = (line) => `${HEAD}\n${line}\n${FOOT}`;

function isYouTubeUrl(text) {
    return /youtube\.com|youtu\.be/i.test(text);
}

function extractUrl(text) {
    const match = String(text || '').match(/https?:\/\/[^\s]+/i);
    return match ? match[0] : String(text || '').trim();
}

async function resolveVideo(videoUrl) {
    const steps = [
        ['Media', () => APIs.mediaVideoDownload(videoUrl)],
        ['Prince', () => APIs.princeVideoDownload(videoUrl)],
        ['Hector', () => APIs.hectorVideoDownload(videoUrl)],
        ['EliteProTech', () => APIs.getEliteProTechVideoByUrl(videoUrl)],
        ['Yupra', () => APIs.getYupraVideoByUrl(videoUrl)],
        ['Okatsu', () => APIs.getOkatsuVideoByUrl(videoUrl)],
    ];

    const attempt = async ([name, run]) => {
        try {
            const result = await run();
            const download = result.download || result.dl_url || result.dl;
            if (!download || !/^https?:\/\//i.test(download)) throw new Error('No download URL');
            console.log(`[video] OK via ${name}`);
            return { title: result.title || 'Video', download, sourceUrl: result.sourceUrl || videoUrl };
        } catch (err) {
            console.log(`[video] ${name} failed:`, err?.message || err);
            throw err;
        }
    };
    return hedge(
        steps.map((step) => () => attempt(step)),
        { stagger: 3500 }
    );
}

async function videoCommand(sock, chatId, message) {
    try {
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const query = text.replace(/^\.(?:video|ytmp4|ytv|ytvid)\s*/i, '').trim();

        if (!query) {
            await sock.sendMessage(chatId, { text: box('❓ Please provide a video name or yt link.') }, { quoted: message });
            return;
        }

        let preview;
        let videoUrl;

        if (isYouTubeUrl(query)) {
            videoUrl = extractUrl(query);
            const ytId = (videoUrl.match(/(?:youtu\.be\/|v=|shorts\/)([a-zA-Z0-9_-]{11})/) || [])[1];
            preview = { title: 'YouTube Video', thumbnail: ytId ? `https://i.ytimg.com/vi/${ytId}/sddefault.jpg` : null };
            if (ytId) {
                try {
                    const info = await yts({ videoId: ytId });
                    if (info?.title) preview = { ...info, thumbnail: info.thumbnail || preview.thumbnail };
                } catch {}
            }
        } else {
            const search = await yts(query);
            preview = search?.videos?.[0];
            if (!preview) {
                await sock.sendMessage(chatId, { text: box('❌ No results found.') }, { quoted: message });
                return;
            }
            videoUrl = preview.url;
        }

        const requester = message.key.participant?.split('@')[0] || message.key.remoteJid?.split('@')[0] || 'Unknown';
        const caption = `❍ *JINU-II BETA video dl* ❍─╮
🎬 Title: *${preview.title || 'Unknown'}*
👤 Author: *${preview.author?.name || 'Unknown'}*
👁️ Views: *${Number(preview.views || 0).toLocaleString()}*
⏱️ Duration: *${preview.timestamp || 'N/A'}*
🔗 Link: ${videoUrl}
🙋‍♂️ ReQuester: @${requester}
_Please wait while downloading..._`;
        const mentions = [`${requester}@s.whatsapp.net`];

        const notice = (async () => {
            if (preview.thumbnail) {
                try {
                    await sock.sendMessage(chatId, { image: { url: preview.thumbnail }, caption, mentions }, { quoted: message });
                } catch {
                    await sock.sendMessage(chatId, { text: caption, mentions }, { quoted: message });
                }
            } else {
                await sock.sendMessage(chatId, { text: caption, mentions }, { quoted: message });
            }
        })().catch(() => {});

        const [dl] = await Promise.all([resolveVideo(videoUrl), notice]);
        const video = await fetchWhatsAppVideo(dl.download);
        const title = dl.title || preview.title || 'Video';
        const fileName = `${title.replace(/[^\w\s-]/g, '').trim() || 'video'}.mp4`;

        await sock.sendMessage(
            chatId,
            {
                video,
                mimetype: 'video/mp4',
                fileName,
                caption: `❍ *JINU-II BETA video download* ❍─╮
🎬 *${title}*
✅ Download complete!
_Powered by mr gladson_`,
            },
            { quoted: message }
        );
    } catch (err) {
        console.error('[VIDEO] Command Error:', err?.message || err);
        await sock.sendMessage(chatId, { text: box('❌ Failed to download video.') }, { quoted: message });
    }
}

const _m = videoCommand;
