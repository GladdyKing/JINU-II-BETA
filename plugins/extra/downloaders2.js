const axios = require('axios');
const yts = require('yt-search');
const api = require('../../lib/api');
const ui = require('../../lib/ui');
const { getBuffer, urlIn } = require('../../lib/helpers');

const ROUTES = [
    [/youtu\.be|youtube\.com/i, 'video'],
    [/tiktok\.com/i, 'tiktok'],
    [/instagram\.com/i, 'instagram'],
    [/facebook\.com|fb\.watch|fb\.com/i, 'facebook'],
    [/twitter\.com|(^|\/\/)(www\.)?x\.com/i, 'twitter'],
    [/spotify\.com/i, 'spotify'],
    [/pinterest\.|pin\.it/i, 'pinterest'],
    [/threads\.(net|com)/i, 'threads'],
    [/snapchat\.com/i, 'snapchat'],
    [/capcut\.com/i, 'capcut'],
    [/likee\.(video|com)/i, 'likee'],
    [/reddit\.com|redd\.it/i, 'reddit'],
    [/soundcloud\.com|snd\.sc/i, 'soundcloud'],
    [/vimeo\.com/i, 'vimeo'],
    [/dailymotion\.com|dai\.ly/i, 'dailymotion'],
    [/bilibili\.|b23\.tv/i, 'bilibili'],
    [/douyin\.com/i, 'douyin'],
    [/twitch\.tv/i, 'twitchclip'],
    [/linkedin\.com/i, 'linkedin'],
    [/tumblr\.com/i, 'tumblr'],
    [/mediafire\.com/i, 'mediafire'],
    [/drive\.google\.com|docs\.google\.com/i, 'gdrive'],
];

const safe = (t) =>
    String(t || 'video')
        .replace(/[^\w\- ]+/g, '')
        .trim()
        .slice(0, 60) || 'video';
const YT = /youtu\.be|youtube\.com/i;

function race(list) {
    const tasks = list
        .filter(([n]) => !api.breakerSkip(n))
        .map(([n, fn]) =>
            Promise.resolve()
                .then(fn)
                .catch((e) => {
                    api.breakerTrip(n, e);
                    throw e;
                })
        );
    if (!tasks.length) return Promise.reject(new Error('All download providers are busy, try again in a minute.'));
    return Promise.any(tasks).catch(() => {
        throw new Error('All download providers failed. Try again shortly.');
    });
}
const ytVideo = (url, q = '480') =>
    race([
        ['prince-v', () => api.princeVideoDownload(url, q)],
        ['hector-v', () => api.hectorVideoDownload(url, q)],
        ['media-v', () => api.mediaVideoDownload(url, q + 'p')],
    ]);

async function findVideo(c) {
    const link = urlIn(c.text);
    if (link && YT.test(link)) return { url: api.toYouTubeWatchUrl(link) };
    if (link) return { url: link };
    if (!c.text) return null;
    const r = await yts(c.text);
    const v = r.videos?.[0];
    return v ? { url: v.url, title: v.title, meta: v } : null;
}

async function sendVideo(c, dl, title, asDoc) {
    const cap = ui.card(asDoc ? '📄' : '🎬', title || 'Video', ['✅ Downloaded']);
    try {
        if (asDoc) return await c.send({ document: { url: dl }, mimetype: 'video/mp4', fileName: `${safe(title)}.mp4`, caption: cap });
        return await c.send({ video: { url: dl }, mimetype: 'video/mp4', caption: cap });
    } catch {
        const { buffer } = await getBuffer(dl);
        return c.send({ document: buffer, mimetype: 'video/mp4', fileName: `${safe(title)}.mp4`, caption: cap });
    }
}

const D = (def) => ({ category: 'Downloader', ...def });

module.exports = [
    D({
        name: 'aio',
        aliases: ['dl', 'download', 'getmedia'],
        desc: 'Download from any supported link',
        usage: '.aio <link>',
        async run(c) {
            const link = urlIn(c.text);
            if (!link) return c.usage(this.usage);
            const { registry } = require('../../lib/pluginLoader');
            const hit = ROUTES.find(([re]) => re.test(link));
            if (hit) {
                const p = registry.get(hit[1]);
                if (p) {
                    c.args = link;
                    c.text = link;
                    c.argv = [link];
                    return p.run.call(p, c);
                }
            }
            const dls = require('./downloaders');
            await c.reply('⏳ Fetching…');
            const m = await dls.resolve(link, 'video');
            if (!m)
                return c.reply(
                    ui.card('⚠️', 'Download failed', ['No provider could read that link.', 'It may be private, removed, or unsupported.'])
                );
            return dls.sendMedia(c, m, 'Media');
        },
    }),
    D({
        name: 'ytsearch',
        aliases: ['yts', 'ytfind'],
        desc: 'Search YouTube',
        usage: '.ytsearch <query>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const r = await yts(c.text);
            const vids = (r.videos || []).slice(0, 8);
            if (!vids.length) return c.reply('❌ No results.');
            return c.card(
                '🔎',
                `YouTube: ${c.text.slice(0, 40)}`,
                vids
                    .map(
                        (v, i) =>
                            `${i + 1}. *${v.title}*\n   ⏱️ ${v.timestamp} · 👁️ ${Number(v.views || 0).toLocaleString('en-US')} · ${v.author?.name || ''}\n   ${v.url}`
                    )
                    .concat(['', 'Download: *.play <name>* (audio) · *.play2 <name>* (video)'])
            );
        },
    }),
    D({
        name: 'play2',
        aliases: ['playvid', 'vplay'],
        desc: 'Search & send a video (fast 480p)',
        usage: '.play2 <song/video name or link>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            await c.react('🔎');
            const v = await findVideo(c);
            if (!v) return c.reply('❌ Nothing found.');
            if (v.meta)
                await c
                    .send({
                        image: { url: v.meta.thumbnail },
                        caption: ui.card('🎬', v.title, [`⏱️ ${v.meta.timestamp}`, `👤 ${v.meta.author?.name || ''}`, '⏳ Downloading…']),
                    })
                    .catch(() => {});
            const r = await ytVideo(v.url, '480');
            return sendVideo(c, r.download, r.title || v.title, false);
        },
    }),
    D({
        name: 'videodoc',
        aliases: ['ytmp4doc', 'viddoc'],
        desc: 'Send a YouTube video as a document',
        usage: '.videodoc <name or link>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            await c.react('⏳');
            const v = await findVideo(c);
            if (!v) return c.reply('❌ Nothing found.');
            const r = await ytVideo(v.url, '720');
            return sendVideo(c, r.download, r.title || v.title, true);
        },
    }),
    D({
        name: 'gdrive',
        aliases: ['gd', 'drive'],
        desc: 'Download a public Google Drive file',
        usage: '.gdrive <drive link>',
        async run(c) {
            const link = urlIn(c.text);
            const id = link && ((link.match(/\/d\/([\w-]{10,})/) || [])[1] || (link.match(/[?&]id=([\w-]{10,})/) || [])[1]);
            if (!id) return c.usage(this.usage);
            await c.react('⏳');
            const r = await axios.get(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, {
                responseType: 'arraybuffer',
                timeout: 120000,
                maxContentLength: 100 * 1024 * 1024,
                maxBodyLength: 100 * 1024 * 1024,
                validateStatus: () => true,
            });
            const type = String(r.headers['content-type'] || '').split(';')[0];
            if (r.status >= 400 || type === 'text/html')
                return c.reply(
                    ui.card('⚠️', 'Google Drive', [
                        'Could not download it.',
                        'The file must be shared as "Anyone with the link" and under ~100 MB.',
                    ])
                );
            const cd = String(r.headers['content-disposition'] || '');
            const name = decodeURIComponent(
                (cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="?([^";]+)"?/i) || [])[1] || `drive-${id}`
            );
            return c.send({
                document: Buffer.from(r.data),
                mimetype: type || 'application/octet-stream',
                fileName: name,
                caption: ui.card('📁', 'Google Drive', [`📄 ${name}`, `📦 ${(r.data.byteLength / 1048576).toFixed(1)} MB`]),
            });
        },
    }),
];
