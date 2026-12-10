const axios = require('axios');
const cheerio = require('cheerio');
const settings = require('../../settings');
const { getJSON, getText, getBuffer, enc, urlIn, UA } = require('../../lib/helpers');
const { card } = require('../../lib/ui');

const DEFAULT_APIS = ['https://api.siputzx.my.id/api/d/savefrom?url={url}', 'https://api.dreaded.site/api/aio?url={url}'];
const BAD_KEY = /thumb|cover|poster|avatar|icon|preview|logo|profile|banner/i;
const EXT = { video: /\.(mp4|mov|webm|mkv)(\?|$)/i, audio: /\.(mp3|m4a|aac|opus|ogg|wav)(\?|$)/i, image: /\.(jpe?g|png|webp|gif)(\?|$)/i };

function collect(o, key = '', out = []) {
    if (!o) return out;
    if (typeof o === 'string') {
        if (/^https?:\/\//i.test(o)) out.push({ url: o, key });
    } else if (Array.isArray(o)) o.forEach((v) => collect(v, key, out));
    else if (typeof o === 'object') for (const [k, v] of Object.entries(o)) collect(v, k, out);
    return out;
}
function classify(m) {
    if (EXT.video.test(m.url) || /video|mp4|nowm|hd|play/i.test(m.key)) return 'video';
    if (EXT.audio.test(m.url) || /audio|music|mp3|sound/i.test(m.key)) return 'audio';
    if (EXT.image.test(m.url) || /image|img|photo|pic/i.test(m.key)) return 'image';
    return 'video';
}
function pickMedia(data, prefer) {
    const list = collect(data)
        .filter((m) => !BAD_KEY.test(m.key))
        .map((m) => ({ ...m, kind: classify(m) }));
    const order =
        prefer === 'audio' ? ['audio', 'video', 'image'] : prefer === 'image' ? ['image', 'video', 'audio'] : ['video', 'audio', 'image'];
    for (const k of order) {
        const f = list.find((m) => m.kind === k && /download|url|link|video|audio|music|nowm|hd|play|src|media|dl/i.test(m.key + m.url));
        if (f) return f;
    }
    return list[0] || null;
}

async function viaCobalt(url, prefer) {
    if (!settings.cobaltUrl) return null;
    const r = await axios.post(
        settings.cobaltUrl,
        { url, downloadMode: prefer === 'audio' ? 'audio' : 'auto' },
        {
            timeout: 30000,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...(settings.cobaltApiKey ? { Authorization: `Api-Key ${settings.cobaltApiKey}` } : {}),
            },
        }
    );
    const d = r.data;
    if (d.status === 'tunnel' || d.status === 'redirect')
        return { url: d.url, kind: prefer === 'audio' ? 'audio' : classify({ url: d.url, key: '' }), name: d.filename };
    if (d.status === 'picker' && d.picker?.[0]) return { url: d.picker[0].url, kind: d.picker[0].type === 'photo' ? 'image' : 'video' };
    return null;
}

async function resolve(url, prefer = 'video') {
    const none = () => Promise.reject(new Error('no media'));
    const tasks = [];
    if (settings.cobaltUrl) tasks.push(viaCobalt(url, prefer).then((m) => m || none()));
    for (const tpl of settings.downloaderApis || DEFAULT_APIS) {
        tasks.push(getJSON(tpl.replace('{url}', enc(url))).then((d) => pickMedia(d, prefer) || none()));
    }
    if (!tasks.length) return null;
    try {
        return await Promise.any(tasks);
    } catch {
        return null;
    }
}

async function sendMedia(c, m, caption, prefer) {
    const cap = card('📥', caption, ['✅ Downloaded']);
    let file;
    try {
        file = await getBuffer(m.url, { Referer: m.url });
    } catch {
        return c.reply(card('📥', caption, [`⚠️ Couldn't fetch the file directly. Open it here:`, m.url]));
    }
    const { buffer, type } = file;
    const mb = buffer.length / 1048576;
    const kind = type.startsWith('image/')
        ? 'image'
        : type.startsWith('audio/')
          ? 'audio'
          : type.startsWith('video/')
            ? 'video'
            : m.kind || 'video';
    if (kind === 'image') return c.send({ image: buffer, caption: cap });
    if (kind === 'audio' || (prefer === 'audio' && kind === 'audio')) return c.send({ audio: buffer, mimetype: 'audio/mpeg' });
    if (mb > 60) return c.send({ document: buffer, mimetype: type || 'video/mp4', fileName: m.name || 'video.mp4', caption: cap });
    return c.send({ video: buffer, mimetype: 'video/mp4', caption: cap });
}

function needUrl(c, re, example) {
    const u = urlIn(c.text);
    if (!u || (re && !re.test(u))) {
        c.usage(example);
        return null;
    }
    return u;
}

const site = (name, re, label, extra = {}) => ({
    usage: `.${name} <${label} link>`,
    async run(c) {
        const u = needUrl(c, re, this.usage);
        if (!u) return;
        await c.reply(`⏳ Fetching from ${label}…`);
        if (extra.pre) {
            try {
                const m = await extra.pre(u, c);
                if (m) return await sendMedia(c, m, label);
            } catch {}
        }
        const m = await resolve(u, extra.prefer || 'video');
        if (!m)
            return c.reply(
                card('⚠️', 'Download failed', [
                    `Couldn't get media from that ${label} link.`,
                    'It may be private, deleted, or the download APIs are down.',
                ])
            );
        return sendMedia(c, m, label, extra.prefer);
    },
});

async function pinterestPre(u) {
    const { data } = await getText(u);
    const $ = cheerio.load(data);
    const video = (data.match(/"contentUrl":"(https:[^"]+\.mp4)"/) || [])[1] || $('meta[property="og:video"]').attr('content');
    if (video) return { url: video.replace(/\\u002F/g, '/'), kind: 'video' };
    const img = $('meta[property="og:image"]').attr('content');
    if (img) return { url: img.replace(/\/\d+x\//, '/originals/'), kind: 'image' };
    return null;
}
async function redditPre(u) {
    const j = await getJSON(u.split('?')[0].replace(/\/$/, '') + '.json', { headers: { 'User-Agent': 'JINU-II-BETA/1.0' } });
    const p = j?.[0]?.data?.children?.[0]?.data;
    if (!p) return null;
    if (p.post_hint === 'image' || /\.(jpe?g|png|gif)$/i.test(p.url_overridden_by_dest || ''))
        return { url: p.url_overridden_by_dest, kind: 'image' };
    return null;
}

const _m = {
    tiktokmp3: {
        usage: '.tiktokmp3 <tiktok link>',
        async run(c) {
            const u = needUrl(c, /tiktok\.com|vm\.tiktok|vt\.tiktok/i, this.usage);
            if (!u) return;
            await c.reply('⏳ Extracting TikTok audio…');
            let m = null;
            try {
                const d = await getJSON(`https://api.dreaded.site/api/tiktok?url=${enc(u)}`);
                const au = collect(d).find((x) => /music|audio|mp3|sound/i.test(x.key) && !BAD_KEY.test(x.key));
                if (au) m = { url: au.url, kind: 'audio' };
            } catch {}
            if (!m) m = await resolve(u, 'audio');
            if (!m) return c.reply(card('⚠️', 'Download failed', ['Could not extract audio from that link.']));
            return sendMedia(c, m, 'TikTok audio', 'audio');
        },
    },
    pinterest: site('pinterest', /pinterest\.|pin\.it/i, 'Pinterest', { pre: pinterestPre }),
    threads: site('threads', /threads\.(net|com)/i, 'Threads'),
    snapchat: site('snapchat', /snapchat\.com/i, 'Snapchat'),
    capcut: site('capcut', /capcut\.com/i, 'CapCut'),
    likee: site('likee', /likee\.(video|com)/i, 'Likee'),
    reddit: site('reddit', /reddit\.com|redd\.it/i, 'Reddit', { pre: redditPre }),
    soundcloud: site('soundcloud', /soundcloud\.com|snd\.sc/i, 'SoundCloud', { prefer: 'audio' }),
    vimeo: site('vimeo', /vimeo\.com/i, 'Vimeo'),
    dailymotion: site('dailymotion', /dailymotion\.com|dai\.ly/i, 'Dailymotion'),
    bilibili: site('bilibili', /bilibili\.(com|tv)|b23\.tv/i, 'Bilibili'),
    douyin: site('douyin', /douyin\.com|iesdouyin\.com/i, 'Douyin'),
    twitchclip: site('twitchclip', /twitch\.tv/i, 'Twitch clip'),
    linkedin: site('linkedin', /linkedin\.com/i, 'LinkedIn'),
    tumblr: site('tumblr', /tumblr\.com/i, 'Tumblr'),

    mediafire: {
        usage: '.mediafire <mediafire link>',
        async run(c) {
            const u = needUrl(c, /mediafire\.com/i, this.usage);
            if (!u) return;
            await c.reply('⏳ Reading MediaFire page…');
            const { data } = await getText(u);
            const $ = cheerio.load(data);
            const dl = $('#downloadButton').attr('href') || (data.match(/https?:\/\/download[0-9]*\.mediafire\.com[^"']+/) || [])[0];
            if (!dl) return c.reply('❌ Could not find the download link (file removed or needs a password).');
            const name =
                $('.dl-btn-label').attr('title') || $('div.filename').first().text().trim() || decodeURIComponent(dl.split('/').pop());
            const size =
                $('#downloadButton')
                    .text()
                    .match(/\(([^)]+)\)/)?.[1] || '';
            const { buffer, type } = await getBuffer(dl);
            return c.send({
                document: buffer,
                fileName: name,
                mimetype: type || 'application/octet-stream',
                caption: card('📁', 'Mediafire', [`📄 ${name}`, size ? `📦 ${size}` : ''].filter(Boolean)),
            });
        },
    },

    ytthumb: {
        usage: '.ytthumb <youtube link>',
        async run(c) {
            const u = urlIn(c.text) || '';
            const id = (u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1];
            if (!id) return c.usage(this.usage);
            for (const q of ['maxresdefault', 'sddefault', 'hqdefault']) {
                try {
                    const { buffer, type } = await getBuffer(`https://img.youtube.com/vi/${id}/${q}.jpg`);
                    if (type.startsWith('image/') && buffer.length > 2000)
                        return c.send({ image: buffer, caption: card('🖼️', 'Yt thumbnail', [`🔗 https://youtu.be/${id}`, `📐 ${q}`]) });
                } catch {}
            }
            return c.reply('❌ Thumbnail not found.');
        },
    },

    npmdl: {
        usage: '.npmdl <package>[@version]   (sends the .tgz)',
        async run(c) {
            const spec = c.argv[0];
            if (!spec) return c.usage(this.usage);
            const at = spec.lastIndexOf('@'),
                name = at > 0 ? spec.slice(0, at) : spec,
                ver = at > 0 ? spec.slice(at + 1) : 'latest';
            const d = await getJSON(`https://registry.npmjs.org/${name.replace('/', '%2F')}/${ver}`);
            const { buffer } = await getBuffer(d.dist.tarball);
            return c.send({
                document: buffer,
                mimetype: 'application/gzip',
                fileName: `${d.name.replace('/', '-').replace('@', '')}-${d.version}.tgz`,
                caption: card(
                    '📦',
                    `${d.name}@${d.version}`,
                    [d.description || '', `⚖️ ${(buffer.length / 1024).toFixed(0)} KB`].filter(Boolean)
                ),
            });
        },
    },

    ghrelease: {
        usage: '.ghrelease <owner/repo> [tag]   (latest release by default)',
        async run(c) {
            const repo = (c.argv[0] || '')
                .replace(/^https?:\/\/github\.com\//, '')
                .replace(/\.git$/, '')
                .split('/')
                .slice(0, 2)
                .join('/');
            if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return c.usage(this.usage);
            const rel = await getJSON(`https://api.github.com/repos/${repo}/releases/${c.argv[1] ? 'tags/' + enc(c.argv[1]) : 'latest'}`);
            const assets = rel.assets || [];
            const lines = [
                `🏷️ ${rel.tag_name} — ${rel.name || ''}`,
                `📅 ${rel.published_at?.slice(0, 10)}`,
                '',
                ...assets.slice(0, 10).map((a, i) => `${i + 1}. ${a.name} (${(a.size / 1048576).toFixed(1)} MB)`),
            ];
            await c.card('🚀', repo, lines);
            const first = assets.find((a) => a.size < 90 * 1048576);
            const target = first
                ? { url: first.browser_download_url, name: first.name }
                : { url: rel.zipball_url, name: `${repo.split('/')[1]}-${rel.tag_name}.zip` };
            const { buffer, type } = await getBuffer(target.url);
            return c.send({ document: buffer, mimetype: type || 'application/octet-stream', fileName: target.name });
        },
    },

    gitfile: {
        usage: '.gitfile <github file link | owner/repo/path>',
        async run(c) {
            let a = c.argv[0] || '';
            if (!a) return c.usage(this.usage);
            let raw;
            if (/raw\.githubusercontent\.com/.test(a)) raw = a;
            else if (/github\.com\/[^/]+\/[^/]+\/blob\//.test(a))
                raw = a.replace('github.com', 'raw.githubusercontent.com').replace('/blob/', '/');
            else {
                const p = a.split('/');
                if (p.length < 3) return c.usage(this.usage);
                raw = `https://raw.githubusercontent.com/${p[0]}/${p[1]}/HEAD/${p.slice(2).join('/')}`;
            }
            const { buffer, type } = await getBuffer(raw);
            return c.send({
                document: buffer,
                mimetype: type || 'text/plain',
                fileName: decodeURIComponent(raw.split('?')[0].split('/').pop()),
                caption: card('📄', 'Git file', [raw]),
            });
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Downloader', ...cmd }));
module.exports.resolve = resolve;
module.exports.sendMedia = sendMedia;
