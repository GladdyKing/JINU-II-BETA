const axios = require('axios');
const cheerio = require('cheerio');
const yts = require('yt-search');
const dns = require('dns').promises;
const net = require('net');
const FormData = require('form-data');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const settings = require('../../settings');
const api = require('../../lib/api');
const ui = require('../../lib/ui');
const { getJSON, getText, getBuffer, enc, urlIn, pick, UA } = require('../../lib/helpers');

const MAX_MB = 95;
const MAX = MAX_MB * 1024 * 1024;
const key = (k) => process.env[k.replace(/[A-Z]/g, (m) => '_' + m).toUpperCase()] || settings[k] || '';
const safeName = (t, d = 'file') =>
    String(t || d)
        .replace(/[^\w\-. ]+/g, '')
        .trim()
        .slice(0, 60) || d;
const mb = (n) => (n / 1048576).toFixed(1);
const num = (n) => Number(n || 0).toLocaleString('en-US');
const clip = (t, n = 160) => {
    t = String(t || '')
        .replace(/\s+/g, ' ')
        .trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
};
const trailingCount = (text, max = 5) => {
    const m = String(text).match(/^(.*\S)\s+(\d)$/);
    return m && +m[2] >= 1 && +m[2] <= max ? { q: m[1], n: +m[2] } : { q: String(text).trim(), n: 1 };
};

function friendly(e) {
    const s = e.response?.status;
    if (s === 429) return 'The provider is rate-limiting right now. Try again in a minute.';
    if (s === 404) return 'Not found. Check the name or link.';
    if (s === 401 || s === 403) return 'The provider refused the request (blocked or key rejected).';
    if (/timeout|ETIMEDOUT|ECONNABORTED/i.test(`${e.code} ${e.message}`)) return 'The provider took too long. Try again.';
    return clip(String(e.message || 'Something went wrong').replace(/https?:\/\/\S+/g, '[link]'), 140);
}

const D = (def) => ({
    category: 'Downloader',
    ...def,
    async run(c) {
        try {
            return await def.run.call(def, c);
        } catch (e) {
            console.log(`[dlmax:${def.name}]`, e.response?.status || '', e.message);
            return c.card('⚠️', 'Failed', [friendly(e)]);
        }
    },
});

const needKey = (c, name, label, hint) =>
    c.card(
        '🔑',
        `${label} key needed`,
        [`This command needs a free ${label} API key.`, '', `Owner: add *${name}* to your .env file.`, hint].filter(Boolean)
    );

function isPrivateIp(ip) {
    if (net.isIPv6(ip)) {
        const l = ip.toLowerCase();
        if (l === '::1' || l === '::' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l)) return true;
        const m = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
        return m ? isPrivateIp(m[1]) : false;
    }
    const [a, b] = ip.split('.').map(Number);
    return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        a >= 224 ||
        (a === 169 && b === 254) ||
        (a === 192 && b === 168) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 100 && b >= 64 && b <= 127)
    );
}

async function guardUrl(u) {
    let url;
    try {
        url = new URL(u);
    } catch {
        throw new Error('That is not a valid link.');
    }
    if (!/^https?:$/.test(url.protocol)) throw new Error('Only http/https links are allowed.');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    if (addrs.some((a) => isPrivateIp(a.address))) throw new Error('That address is not allowed.');
    return url.toString();
}

async function safeGet(u, opts = {}) {
    let cur = u;
    for (let i = 0; i < 4; i++) {
        await guardUrl(cur);
        const r = await axios.get(cur, {
            timeout: 30000,
            maxRedirects: 0,
            maxContentLength: MAX,
            maxBodyLength: MAX,
            validateStatus: (s) => s < 400,
            headers: { 'User-Agent': UA },
            ...opts,
        });
        if (r.status >= 300 && r.headers.location) {
            cur = new URL(r.headers.location, cur).toString();
            continue;
        }
        return r;
    }
    throw new Error('Too many redirects.');
}
const headerName = (r, fallback) => {
    const cd = String(r.headers['content-disposition'] || '');
    const n = (cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="?([^";]+)"?/i) || [])[1];
    return safeName(
        n
            ? decodeURIComponent(n)
            : decodeURIComponent(
                  String(fallback || '')
                      .split('?')[0]
                      .split('/')
                      .pop() || ''
              ),
        'file'
    );
};

async function sendImages(c, items, n = 1) {
    let sent = 0;
    for (const it of items) {
        if (sent >= n) break;
        try {
            await c.send({ image: { url: it.url }, caption: it.caption || '' });
            sent++;
        } catch {
            try {
                const { buffer, type } = await getBuffer(it.url);
                if (!type.startsWith('image/')) continue;
                await c.send({ image: buffer, caption: it.caption || '' });
                sent++;
            } catch {}
        }
    }
    if (!sent) await c.card('❌', 'No images', ['Nothing could be sent. Try another search word.']);
    return sent;
}

async function sendVid(c, dl, title, asDoc) {
    const cap = ui.card(asDoc ? '📄' : '🎬', title || 'Video', ['✅ Downloaded']);
    try {
        if (asDoc)
            return await c.send({
                document: { url: dl },
                mimetype: 'video/mp4',
                fileName: `${safeName(title, 'video')}.mp4`,
                caption: cap,
            });
        return await c.send({ video: { url: dl }, mimetype: 'video/mp4', caption: cap });
    } catch {
        try {
            const { buffer } = await getBuffer(dl);
            return await c.send({ document: buffer, mimetype: 'video/mp4', fileName: `${safeName(title, 'video')}.mp4`, caption: cap });
        } catch {
            return c.card('📥', title || 'Video', ['The file is too large to send here. Direct link:', dl]);
        }
    }
}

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
const ytVideo = (url, q) =>
    race([
        ['prince-v', () => api.princeVideoDownload(url, q)],
        ['hector-v', () => api.hectorVideoDownload(url, q)],
        ['media-v', () => api.mediaVideoDownload(url, q + 'p')],
    ]);

async function findVideo(text, shortsOnly) {
    const link = urlIn(text);
    if (link && YT.test(link)) return { url: api.toYouTubeWatchUrl(link) };
    const r = await yts(shortsOnly ? `${text} shorts` : text);
    const vids = r.videos || [];
    const v = (shortsOnly && vids.find((x) => x.seconds > 0 && x.seconds <= 60)) || vids[0];
    return v ? { url: v.url, title: v.title, meta: v } : null;
}
const ytQuality = (name, q, asDoc) =>
    D({
        name,
        desc: `YouTube video in ${q}p`,
        usage: `.${name} <name or link>`,
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            await c.react('⏳');
            const v = await findVideo(c.text);
            if (!v) return c.reply('❌ Nothing found.');
            if (v.meta)
                await c
                    .send({
                        image: { url: v.meta.thumbnail },
                        caption: ui.card('🎬', v.title, [`⏱️ ${v.meta.timestamp}`, `👤 ${v.meta.author?.name || ''}`, `⏳ Getting ${q}p…`]),
                    })
                    .catch(() => {});
            const r = await ytVideo(v.url, q);
            return sendVid(c, r.download, r.title || v.title, asDoc);
        },
    });
const fmtDur = (d) => {
    if (d == null) return '';
    if (typeof d === 'object') return d.timestamp || '';
    if (typeof d === 'number') return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`;
    return String(d);
};

let spotifyToken = { t: '', exp: 0 };

async function spotifyAuth() {
    const id = key('spotifyClientId'),
        secret = key('spotifyClientSecret');
    if (!id || !secret) return null;
    if (spotifyToken.t && Date.now() < spotifyToken.exp) return spotifyToken.t;
    const r = await axios.post('https://accounts.spotify.com/api/token', 'grant_type=client_credentials', {
        timeout: 15000,
        headers: {
            Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
            'Content-Type': 'application/x-www-form-urlencoded',
        },
    });
    spotifyToken = { t: r.data.access_token, exp: Date.now() + (r.data.expires_in - 60) * 1000 };
    return spotifyToken.t;
}

async function previewList(c, emoji, title, rows, top) {
    await c.card(emoji, title, [...rows.map((r, i) => `${i + 1}. ${r}`), '', 'Full song: *.play <name>*']);
    if (top?.image) await c.send({ image: { url: top.image }, caption: top.caption }).catch(() => {});
    if (top?.preview) await c.send({ audio: { url: top.preview }, mimetype: 'audio/mpeg' }).catch(() => {});
}
const linkSite = (name, re, label, prefer) =>
    D({
        name,
        desc: `Download from ${label}`,
        usage: `.${name} <${label} link>`,
        async run(c) {
            const u = urlIn(c.text);
            if (!u || !re.test(u)) return c.usage(this.usage);
            await c.reply(`⏳ Fetching from ${label}…`);
            const dls = require('../extra/downloaders');
            const m = await dls.resolve(u, prefer);
            if (!m)
                return c.card('⚠️', 'Download failed', [
                    `Couldn't get media from that ${label} link.`,
                    'It may be private, removed, or the download APIs are down.',
                ]);
            return dls.sendMedia(c, m, label, prefer);
        },
    });

async function bingImages(q, limit = 12) {
    const { data } = await getText(`https://www.bing.com/images/search?q=${enc(q)}&form=HDRSC2&adlt=strict`, {
        headers: { 'Accept-Language': 'en-US,en;q=0.9' },
    });
    const urls = [...String(data).matchAll(/murl&quot;:&quot;(.*?)&quot;/g)]
        .map((m) => m[1].replace(/&amp;/g, '&'))
        .filter((u) => /^https?:\/\//.test(u));
    return [...new Set(urls)].slice(0, limit);
}
const imageCmd = (name, aliases, desc, label, getter) =>
    D({
        name,
        aliases,
        desc,
        usage: `.${name} <search words> [1-5]`,
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const { q, n } = trailingCount(c.text);
            await c.react('🔎');
            const items = await getter(q, c);
            if (!items) return;
            if (!items.length) return c.card('❌', 'No results', [`Nothing found for "${q}".`]);
            return sendImages(
                c,
                items.map((it) => ({ url: it.url, caption: ui.card('🖼️', label, [`🔎 ${clip(q, 40)}`, ...(it.lines || [])]) })),
                n
            );
        },
    });

module.exports = [
    D({
        name: 'ytshorts',
        aliases: ['shorts'],
        desc: 'Search and send a YouTube Short',
        usage: '.ytshorts <topic>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            await c.react('⏳');
            const v = await findVideo(c.text, true);
            if (!v) return c.reply('❌ Nothing found.');
            const r = await ytVideo(v.url, '480');
            return sendVid(c, r.download, r.title || v.title, false);
        },
    }),

    ytQuality('yt720', '720', false),

    ytQuality('yt1080', '1080', true),

    D({
        name: 'ytplaylist',
        aliases: ['ytpl'],
        desc: 'Show the videos in a YouTube playlist',
        usage: '.ytplaylist <playlist link or name>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const link = urlIn(c.text);
            let id = link && (link.match(/[?&]list=([\w-]+)/) || [])[1];
            if (!id) {
                const r = await yts(c.text);
                id = r.playlists?.[0]?.listId;
            }
            if (!id) return c.reply('❌ No playlist found.');
            const pl = await yts({ listId: id });
            const vids = (pl.videos || []).slice(0, 15);
            if (!vids.length) return c.reply('❌ That playlist is empty or private.');
            const lines = vids.map(
                (v, i) =>
                    `${i + 1}. *${clip(v.title, 60)}* ${fmtDur(v.duration) ? '· ' + fmtDur(v.duration) : ''}\n   https://youtu.be/${v.videoId}`
            );
            return c.card('📃', clip(pl.title || 'Playlist', 50), [
                `🎞️ ${pl.videoCount || vids.length} videos`,
                '',
                ...lines,
                '',
                'Download one: *.play <title>* or *.video <link>*',
            ]);
        },
    }),

    D({
        name: 'ytchannel',
        aliases: ['ytch'],
        desc: 'Find a YouTube channel',
        usage: '.ytchannel <channel name>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const r = await yts(c.text);
            const ch = (r.channels || r.accounts || [])[0];
            if (!ch) return c.reply('❌ No channel found.');
            const recent = (r.videos || []).filter((v) => v.author?.name === ch.name).slice(0, 5);
            const lines = [
                `👤 ${ch.name}`,
                ch.subCountLabel ? `👥 ${ch.subCountLabel} subscribers` : '',
                ch.videoCount ? `🎞️ ${ch.videoCount} videos` : '',
                `🔗 ${ch.url}`,
                ...(recent.length ? ['', '*Videos found:*', ...recent.map((v) => `• ${clip(v.title, 55)}\n  ${v.url}`)] : []),
            ].filter((l) => l !== '' || recent.length);
            const img = ch.image || ch.thumbnail;
            if (img)
                await c
                    .send({ image: { url: img.startsWith('//') ? 'https:' + img : img }, caption: ui.card('📺', 'YouTube channel', lines) })
                    .catch(() => c.card('📺', 'YouTube channel', lines));
            else await c.card('📺', 'YouTube channel', lines);
        },
    }),

    D({
        name: 'applemusic',
        aliases: ['itunes'],
        desc: 'Search Apple Music (30s preview)',
        usage: '.applemusic <song or artist>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const d = await getJSON(`https://itunes.apple.com/search?term=${enc(c.text)}&media=music&entity=song&limit=6`);
            const r = d.results || [];
            if (!r.length) return c.reply('❌ No songs found.');
            const t = r[0];
            return previewList(
                c,
                '🍎',
                'Apple Music',
                r.map((x) => `*${clip(x.trackName, 45)}* · ${x.artistName}`),
                {
                    image: (t.artworkUrl100 || '').replace('100x100', '600x600'),
                    preview: t.previewUrl,
                    caption: ui.card('🍎', t.trackName, [
                        `👤 ${t.artistName}`,
                        `💿 ${t.collectionName || ''}`,
                        `🎼 ${t.primaryGenreName || ''}`,
                        `🔗 ${t.trackViewUrl}`,
                        '🎧 30-second preview below',
                    ]),
                }
            );
        },
    }),

    D({
        name: 'deezer',
        desc: 'Search Deezer (30s preview)',
        usage: '.deezer <song or artist>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const d = await getJSON(`https://api.deezer.com/search?q=${enc(c.text)}&limit=6`);
            const r = d.data || [];
            if (!r.length) return c.reply('❌ No songs found.');
            const t = r[0];
            return previewList(
                c,
                '🎵',
                'Deezer',
                r.map((x) => `*${clip(x.title, 45)}* · ${x.artist?.name}`),
                {
                    image: t.album?.cover_big,
                    preview: t.preview,
                    caption: ui.card('🎵', t.title, [
                        `👤 ${t.artist?.name}`,
                        `💿 ${t.album?.title || ''}`,
                        `⏱️ ${fmtDur(t.duration)}`,
                        `🔗 ${t.link}`,
                        '🎧 30-second preview below',
                    ]),
                }
            );
        },
    }),

    D({
        name: 'spotifysearch',
        aliases: ['spsearch'],
        desc: 'Search Spotify tracks',
        usage: '.spotifysearch <song or artist>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const tok = await spotifyAuth();
            if (!tok)
                return needKey(
                    c,
                    'spotifyClientId + spotifyClientSecret',
                    'Spotify',
                    'Free at developer.spotify.com (create an app, copy the client id and secret).'
                );
            const d = await getJSON(`https://api.spotify.com/v1/search?q=${enc(c.text)}&type=track&limit=8`, {
                headers: { Authorization: `Bearer ${tok}` },
            });
            const items = d.tracks?.items || [];
            if (!items.length) return c.reply('❌ No tracks found.');
            const t = items[0];
            return previewList(
                c,
                '🟢',
                'Spotify',
                items.map((x) => `*${clip(x.name, 45)}* · ${x.artists.map((a) => a.name).join(', ')}`),
                {
                    image: t.album?.images?.[0]?.url,
                    preview: t.preview_url,
                    caption: ui.card('🟢', t.name, [
                        `👤 ${t.artists.map((a) => a.name).join(', ')}`,
                        `💿 ${t.album?.name}`,
                        `🔥 Popularity ${t.popularity}/100`,
                        `🔗 ${t.external_urls?.spotify}`,
                    ]),
                }
            );
        },
    }),

    D({
        name: 'spotifyplaylist',
        aliases: ['splaylist'],
        desc: 'List the tracks of a Spotify playlist',
        usage: '.spotifyplaylist <playlist link>',
        async run(c) {
            const id = (String(c.text).match(/playlist[/:]([A-Za-z0-9]{10,})/) || [])[1];
            if (!id) return c.usage(this.usage);
            const tok = await spotifyAuth();
            if (!tok)
                return needKey(
                    c,
                    'spotifyClientId + spotifyClientSecret',
                    'Spotify',
                    'Free at developer.spotify.com (create an app, copy the client id and secret).'
                );
            let d;
            try {
                d = await getJSON(
                    `https://api.spotify.com/v1/playlists/${id}?fields=name,owner(display_name),tracks(total,items(track(name,artists(name))))`,
                    { headers: { Authorization: `Bearer ${tok}` } }
                );
            } catch (e) {
                if (e.response?.status === 404 || e.response?.status === 403)
                    return c.card('🔒', 'Playlist unavailable', [
                        'It is private, or Spotify does not allow apps to read that playlist (Spotify-made playlists are restricted).',
                    ]);
                throw e;
            }
            const tr = (d.tracks?.items || [])
                .map((x) => x.track)
                .filter(Boolean)
                .slice(0, 20);
            return c.card('🟢', clip(d.name, 50), [
                `👤 ${d.owner?.display_name || ''}`,
                `🎼 ${d.tracks?.total || tr.length} tracks`,
                '',
                ...tr.map((t, i) => `${i + 1}. ${clip(t.name, 40)} · ${t.artists.map((a) => a.name).join(', ')}`),
                '',
                'Get one: *.play <song name>*',
            ]);
        },
    }),

    linkSite('audiomack', /audiomack\.com/i, 'Audiomack', 'audio'),

    linkSite('mixcloud', /mixcloud\.com/i, 'Mixcloud', 'audio'),

    linkSite('igreels', /instagram\.com\/(reels?|p|tv)\//i, 'Instagram Reel', 'video'),

    linkSite('igstory', /instagram\.com\/stories\//i, 'Instagram Story', 'video'),

    linkSite('ighighlight', /instagram\.com\/stories\/highlights\//i, 'Instagram Highlight', 'video'),

    ...['igstalk', 'igpp'].map((name) =>
        D({
            name,
            desc: name === 'igpp' ? 'Instagram profile picture' : 'Instagram profile info',
            usage: `.${name} <username>`,
            async run(c) {
                const u = (c.argv[0] || '')
                    .replace(/^@/, '')
                    .replace(/.*instagram\.com\//i, '')
                    .split(/[/?]/)[0];
                if (!/^[\w.]{1,30}$/.test(u)) return c.usage(this.usage);
                await c.react('🔎');
                let d;
                try {
                    d = await getJSON(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${enc(u)}`, {
                        retries: 0,
                        headers: {
                            'x-ig-app-id': '936619743392459',
                            'User-Agent':
                                'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0',
                        },
                    });
                } catch (e) {
                    if (e.response?.status === 404) return c.reply('❌ No Instagram account with that username.');
                    return c.card('⚠️', 'Instagram blocked the lookup', ['Instagram often blocks server lookups.', 'Try again later.']);
                }
                const p = d?.data?.user;
                if (!p) return c.reply('❌ No Instagram account with that username.');
                const pic = p.profile_pic_url_hd || p.profile_pic_url;
                const lines = [
                    `👤 ${p.full_name || p.username} (@${p.username}) ${p.is_verified ? '✔️' : ''}`,
                    `👥 ${num(p.edge_followed_by?.count)} followers · ${num(p.edge_follow?.count)} following`,
                    `🖼️ ${num(p.edge_owner_to_timeline_media?.count)} posts`,
                    p.is_private ? '🔒 Private account' : '',
                    p.biography ? `📝 ${clip(p.biography, 200)}` : '',
                    p.external_url ? `🔗 ${p.external_url}` : '',
                ].filter(Boolean);
                const cap =
                    name === 'igpp' ? ui.card('🖼️', `@${p.username}`, ['Profile picture']) : ui.card('📸', 'Instagram profile', lines);
                return pic ? c.send({ image: { url: pic }, caption: cap }) : c.reply(cap);
            },
        })
    ),

    D({
        name: 'tiktokstalk',
        aliases: ['ttstalk'],
        desc: 'TikTok profile info',
        usage: '.tiktokstalk <username>',
        async run(c) {
            const u = (c.argv[0] || '')
                .replace(/^@/, '')
                .replace(/.*tiktok\.com\/@/i, '')
                .split(/[/?]/)[0];
            if (!/^[\w.]{2,30}$/.test(u)) return c.usage(this.usage);
            await c.react('🔎');
            const { data } = await getText(`https://www.tiktok.com/@${enc(u)}`);
            const raw = (String(data).match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
            if (!raw) return c.card('⚠️', 'TikTok blocked the lookup', ['TikTok showed a verification page.', 'Try again later.']);
            const info = JSON.parse(raw)?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
            if (!info?.user) return c.reply('❌ No TikTok account with that username.');
            const { user, stats } = info;
            const lines = [
                `👤 ${user.nickname} (@${user.uniqueId}) ${user.verified ? '✔️' : ''}`,
                `👥 ${num(stats?.followerCount)} followers · ${num(stats?.followingCount)} following`,
                `❤️ ${num(stats?.heartCount)} likes · 🎞️ ${num(stats?.videoCount)} videos`,
                user.privateAccount ? '🔒 Private account' : '',
                user.signature ? `📝 ${clip(user.signature, 200)}` : '',
            ].filter(Boolean);
            const cap = ui.card('🎵', 'TikTok profile', lines);
            return user.avatarLarger ? c.send({ image: { url: user.avatarLarger }, caption: cap }) : c.reply(cap);
        },
    }),

    ...['aptoide', 'apksearch'].map((name) =>
        D({
            name,
            desc: name === 'aptoide' ? 'Download an APK from Aptoide' : 'Search Aptoide apps (no download)',
            usage: `.${name} <app name>${name === 'aptoide' ? ' [pick 1-8]' : ''}`,
            async run(c) {
                if (!c.text) return c.usage(this.usage);
                const m = c.text.match(/^(.*\S)\s+([1-8])$/);
                const q = m ? m[1] : c.text.trim(),
                    idx = m ? +m[2] - 1 : 0;
                await c.react('📦');
                const d = await getJSON(`https://ws75.aptoide.com/api/7/apps/search?query=${enc(q)}&limit=8`);
                const list = d?.datalist?.list || [];
                if (!list.length) return c.card('❌', 'No apps found', [`Nothing for "${q}".`]);
                const label = (a, i) =>
                    `${i + 1}. *${clip(a.name, 35)}* · v${a.file?.vername || '?'} · ${mb(a.size || a.file?.filesize || 0)} MB`;
                if (name === 'apksearch')
                    return c.card('📦', 'Aptoide results', [...list.map(label), '', 'Download: *.aptoide <name> <number>*']);
                const a = list[idx] || list[0];
                const url = a.file?.path || a.file?.path_alt;
                if (!url) return c.reply('❌ No download link for that app.');
                const size = a.size || a.file?.filesize || 0;
                const lines = [
                    `📦 ${a.name}`,
                    `🔖 v${a.file?.vername || '?'}`,
                    `⚖️ ${mb(size)} MB`,
                    `⬇️ ${num(a.stats?.downloads)} downloads`,
                    `🛡️ ${a.file?.malware?.rank || 'UNKNOWN'}`,
                    `🆔 ${a.package}`,
                ];
                if (a.file?.malware?.rank && a.file.malware.rank !== 'TRUSTED')
                    lines.push('⚠️ Not marked trusted. Install only if you know the app.');
                if (size > MAX) return c.card('📦', a.name, [...lines, '', `Too big to send here (limit ${MAX_MB} MB). Link:`, url]);
                if (a.icon) await c.send({ image: { url: a.icon }, caption: ui.card('📦', 'Aptoide', lines) }).catch(() => {});
                else await c.card('📦', 'Aptoide', lines);
                const { buffer } = await getBuffer(url);
                return c.send({
                    document: buffer,
                    mimetype: 'application/vnd.android.package-archive',
                    fileName: `${safeName(a.name, 'app')}-${safeName(a.file?.vername, '1')}.apk`,
                });
            },
        })
    ),

    D({
        name: 'fdroid',
        aliases: ['foss'],
        desc: 'Download an open-source app from F-Droid',
        usage: '.fdroid <app name>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            await c.react('📦');
            const s = await getJSON(`https://search.f-droid.org/api/search_apps?q=${enc(c.text)}&lang=en`);
            const app = (s.apps || [])[0];
            if (!app) return c.card('❌', 'No apps found', [`Nothing for "${c.text}" on F-Droid.`]);
            const pkg = String(app.url || '')
                .split('/')
                .filter(Boolean)
                .pop();
            const info = await getJSON(`https://f-droid.org/api/v1/packages/${enc(pkg)}`);
            const code = info.suggestedVersionCode || info.packages?.[0]?.versionCode;
            const ver = (info.packages || []).find((p) => p.versionCode === code)?.versionName || '';
            if (!code) return c.reply('❌ No downloadable version found.');
            const apk = `https://f-droid.org/repo/${pkg}_${code}.apk`;
            const lines = [
                `📦 ${app.name}`,
                ver ? `🔖 v${ver}` : '',
                app.summary ? `📝 ${clip(app.summary, 140)}` : '',
                `🆔 ${pkg}`,
            ].filter(Boolean);
            await c.card('🤖', 'F-Droid', lines);
            const { buffer } = await getBuffer(apk);
            return c.send({
                document: buffer,
                mimetype: 'application/vnd.android.package-archive',
                fileName: `${safeName(app.name, 'app')}-${code}.apk`,
            });
        },
    }),

    D({
        name: 'playstore',
        aliases: ['ps'],
        desc: 'Google Play app info',
        usage: '.playstore <app name or package id>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            let id = /^[a-z][\w]*(\.[\w]+)+$/i.test(c.text.trim()) ? c.text.trim() : '';
            if (!id) {
                const { data } = await getText(`https://play.google.com/store/search?q=${enc(c.text)}&c=apps&hl=en&gl=US`);
                id = (String(data).match(/\/store\/apps\/details\?id=([\w.]+)/) || [])[1];
            }
            if (!id) return c.reply('❌ No app found.');
            const { data } = await getText(`https://play.google.com/store/apps/details?id=${enc(id)}&hl=en&gl=US`);
            const $ = cheerio.load(data);
            const title = ($('meta[property="og:title"]').attr('content') || '').replace(/ - Apps on Google Play$/, '');
            if (!title) return c.reply('❌ App not found on Google Play.');
            const desc = $('meta[property="og:description"]').attr('content') || '';
            const img = $('meta[property="og:image"]').attr('content');
            const rating = (String(data).match(/"ratingValue":"?([\d.]+)/) || [])[1];
            const reviews = (String(data).match(/"ratingCount":"?(\d+)/) || [])[1];
            const installs = (String(data).match(/>([\d.,]+[KMB]?\+)</) || [])[1];
            const lines = [
                `📱 ${title}`,
                `🆔 ${id}`,
                rating ? `⭐ ${rating}${reviews ? ` (${num(reviews)} reviews)` : ''}` : '',
                installs ? `⬇️ ${installs} installs` : '',
                desc ? `📝 ${clip(desc, 220)}` : '',
                `🔗 https://play.google.com/store/apps/details?id=${id}`,
            ].filter(Boolean);
            const cap = ui.card('▶️', 'Google Play', lines);
            return img ? c.send({ image: { url: img }, caption: cap }).catch(() => c.reply(cap)) : c.reply(cap);
        },
    }),

    imageCmd('gimage', ['img'], 'Search images on the web', 'Image', async (q) => (await bingImages(q)).map((url) => ({ url }))),

    imageCmd('pinsearch', ['pinsearch2', 'pins'], 'Search Pinterest images', 'Pinterest', async (q) =>
        (await bingImages(`${q} site:pinterest.com`)).filter((u) => /pinimg\.com/i.test(u)).map((url) => ({ url }))
    ),

    imageCmd('wallpaper', ['wallhaven', 'wall'], 'HD wallpapers from Wallhaven', 'Wallpaper', async (q) => {
        const d = await getJSON(
            `https://wallhaven.cc/api/v1/search?q=${enc(q)}&categories=111&purity=100&sorting=relevance&atleast=1280x720`
        );
        return (d.data || [])
            .slice(0, 24)
            .sort(() => Math.random() - 0.5)
            .map((w) => ({ url: w.path, lines: [`📐 ${w.resolution}`, `🔗 ${w.url}`] }));
    }),

    imageCmd('unsplash', [], 'Free photos from Unsplash', 'Unsplash', async (q, c) => {
        const k = key('unsplashKey');
        if (!k) return needKey(c, 'unsplashKey', 'Unsplash', 'Free at unsplash.com/developers.').then(() => null);
        const d = await getJSON(
            `https://api.unsplash.com/search/photos?query=${enc(q)}&per_page=10&content_filter=high&client_id=${enc(k)}`
        );
        return (d.results || []).map((p) => ({ url: p.urls.regular, lines: [`📷 ${p.user?.name}`, `🔗 ${p.links?.html}`] }));
    }),

    imageCmd('pexels', [], 'Free photos from Pexels', 'Pexels', async (q, c) => {
        const k = key('pexelsKey');
        if (!k) return needKey(c, 'pexelsKey', 'Pexels', 'Free at pexels.com/api.').then(() => null);
        const d = await getJSON(`https://api.pexels.com/v1/search?query=${enc(q)}&per_page=10`, { headers: { Authorization: k } });
        return (d.photos || []).map((p) => ({ url: p.src.large2x || p.src.large, lines: [`📷 ${p.photographer}`, `🔗 ${p.url}`] }));
    }),

    imageCmd('pixabay', [], 'Free images from Pixabay', 'Pixabay', async (q, c) => {
        const k = key('pixabayKey');
        if (!k) return needKey(c, 'pixabayKey', 'Pixabay', 'Free at pixabay.com/api/docs.').then(() => null);
        const d = await getJSON(`https://pixabay.com/api/?key=${enc(k)}&q=${enc(q)}&image_type=photo&safesearch=true&per_page=10`);
        return (d.hits || []).map((p) => ({ url: p.largeImageURL, lines: [`📷 ${p.user}`, `🔗 ${p.pageURL}`] }));
    }),

    D({
        name: 'pinvideo',
        desc: 'Download a Pinterest video or image from a link',
        usage: '.pinvideo <pinterest link>',
        async run(c) {
            const u = urlIn(c.text);
            if (!u || !/pinterest\.|pin\.it/i.test(u)) return c.usage(this.usage);
            const { registry } = require('../../lib/pluginLoader');
            const p = registry.get('pinterest');
            if (!p) return c.reply('❌ The Pinterest downloader is not loaded.');
            return p.run.call(p, c);
        },
    }),

    ...['giphy', 'tenor'].map((name) =>
        D({
            name,
            desc: `Send a GIF from ${name === 'giphy' ? 'Giphy' : 'Tenor'}`,
            usage: `.${name} <search words>`,
            async run(c) {
                if (!c.text) return c.usage(this.usage);
                await c.react('🎞️');
                let urls = [];
                if (name === 'giphy') {
                    const k = settings.giphyApiKey;
                    if (!k) return needKey(c, 'giphyApiKey', 'Giphy', 'Free at developers.giphy.com.');
                    const d = await getJSON(`https://api.giphy.com/v1/gifs/search?api_key=${enc(k)}&q=${enc(c.text)}&limit=12&rating=g`);
                    urls = (d.data || []).map((g) => g.images?.original_mp4?.mp4 || g.images?.fixed_height?.mp4).filter(Boolean);
                } else {
                    const k = key('tenorKey');
                    if (!k) return needKey(c, 'tenorKey', 'Tenor', 'Free Google Cloud key with the Tenor API enabled.');
                    const d = await getJSON(
                        `https://tenor.googleapis.com/v2/search?q=${enc(c.text)}&key=${enc(k)}&limit=12&media_filter=mp4&contentfilter=medium`
                    );
                    urls = (d.results || []).map((g) => g.media_formats?.mp4?.url).filter(Boolean);
                }
                if (!urls.length) return c.card('❌', 'No GIFs', [`Nothing found for "${c.text}".`]);
                return c.send({
                    video: { url: pick(urls) },
                    gifPlayback: true,
                    mimetype: 'video/mp4',
                    caption: ui.card('🎞️', name === 'giphy' ? 'Giphy' : 'Tenor', [`🔎 ${clip(c.text, 40)}`]),
                });
            },
        })
    ),

    D({
        name: 'tgdl',
        aliases: ['telegramdl'],
        desc: 'Download media from a public Telegram post',
        usage: '.tgdl <t.me/channel/123 link>',
        async run(c) {
            const m = String(c.text).match(/t\.me\/(?:s\/)?([A-Za-z]\w{3,})\/(\d+)/);
            if (!m) return c.usage(this.usage);
            await c.react('⏳');
            const { data } = await getText(`https://t.me/${m[1]}/${m[2]}?embed=1&mode=tme`);
            const $ = cheerio.load(data);
            const video = $('video').attr('src');
            const photo = (($('.tgme_widget_message_photo_wrap').attr('style') || '').match(/url\('([^']+)'\)/) || [])[1];
            const text = clip($('.tgme_widget_message_text').first().text(), 600);
            const cap = ui.card('✈️', `t.me/${m[1]}`, text ? [text] : []);
            if (video) return c.send({ video: { url: video }, caption: cap });
            if (photo) return c.send({ image: { url: photo }, caption: cap });
            return c.card('🤷', 'No media', ['No photo or video on that post.', 'Only public channels work.', ...(text ? ['', text] : [])]);
        },
    }),

    D({
        name: 'getsource',
        aliases: ['viewsource'],
        desc: 'Get the HTML source of a web page',
        usage: '.getsource <link>',
        async run(c) {
            const u = urlIn(c.text);
            if (!u) return c.usage(this.usage);
            const r = await safeGet(u, { responseType: 'text', maxContentLength: 5 * 1048576, transformResponse: (x) => x });
            return c.send({
                document: Buffer.from(String(r.data)),
                mimetype: 'text/html',
                fileName: 'source.html',
                caption: ui.card('🧾', 'Page source', [`🔗 ${clip(u, 80)}`, `📦 ${mb(Buffer.byteLength(String(r.data)))} MB`]),
            });
        },
    }),

    D({
        name: 'fetch',
        aliases: ['curl'],
        desc: 'Fetch a URL and show the response',
        usage: '.fetch <link>',
        async run(c) {
            const u = urlIn(c.text);
            if (!u) return c.usage(this.usage);
            const r = await safeGet(u, { responseType: 'text', maxContentLength: 2 * 1048576, transformResponse: (x) => x });
            const type = String(r.headers['content-type'] || '').split(';')[0];
            let body = String(r.data);
            if (/json/.test(type)) {
                try {
                    body = JSON.stringify(JSON.parse(body), null, 2);
                } catch {}
            }
            return c.card('🌐', `HTTP ${r.status}`, [
                `📄 ${type || 'unknown type'}`,
                `📦 ${mb(Buffer.byteLength(String(r.data)))} MB`,
                '',
                '```' + body.slice(0, 2500) + '```',
                body.length > 2500 ? '…cut. Use *.getsource* for the whole file.' : '',
            ]);
        },
    }),

    D({
        name: 'directdl',
        aliases: ['dlfile', 'sfile'],
        desc: 'Download a file from a direct link',
        usage: '.directdl <direct file link>',
        async run(c) {
            const u = urlIn(c.text);
            if (!u) return c.usage(this.usage);
            await c.react('⏳');
            const r = await safeGet(u, { responseType: 'arraybuffer' });
            const type = String(r.headers['content-type'] || '').split(';')[0] || 'application/octet-stream';
            if (type === 'text/html')
                return c.card('⚠️', 'Not a direct link', ['That link opens a web page, not a file.', 'Use *.getsource* to read the page.']);
            const name = headerName(r, u);
            const buf = Buffer.from(r.data);
            return c.send({
                document: buf,
                mimetype: type,
                fileName: name,
                caption: ui.card('📥', 'Direct download', [`📄 ${name}`, `📦 ${mb(buf.length)} MB`]),
            });
        },
    }),

    D({
        name: 'pixeldrain',
        aliases: ['pdl'],
        desc: 'Download a Pixeldrain file',
        usage: '.pixeldrain <pixeldrain link>',
        async run(c) {
            const id = (String(c.text).match(/pixeldrain\.(?:com|net|dev)\/u\/(\w+)/) || [])[1];
            if (!id) return c.usage(this.usage);
            await c.react('⏳');
            const info = await getJSON(`https://pixeldrain.com/api/file/${id}/info`);
            const lines = [`📄 ${info.name}`, `📦 ${mb(info.size)} MB`];
            if (info.size > MAX)
                return c.card('📁', 'Pixeldrain', [
                    ...lines,
                    '',
                    `Too big to send here (limit ${MAX_MB} MB). Link:`,
                    `https://pixeldrain.com/api/file/${id}?download`,
                ]);
            const { buffer } = await getBuffer(`https://pixeldrain.com/api/file/${id}`);
            return c.send({
                document: buffer,
                mimetype: info.mime_type || 'application/octet-stream',
                fileName: safeName(info.name, 'file'),
                caption: ui.card('📁', 'Pixeldrain', lines),
            });
        },
    }),
];
