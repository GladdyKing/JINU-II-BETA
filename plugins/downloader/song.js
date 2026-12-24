const axios = require('axios');
const yts = require('yt-search');
const fs = require('fs');
const path = require('path');
const { toAudio, ffmpeg: runFfmpeg } = require('../../lib/converter');
const APIs = require('../../lib/api');
const { hedge } = require('../../lib/helpers');

const { UA, isIpLockedCdn, mediaSongDownload, hectorSongDownload, princeSongDownload, prexzySongDownload } = APIs;

const KEEP = '\u2063';
const CREDIT = 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ';
const box = (title, lines = []) =>
    `${KEEP}╭──〔 🎵 ${title} 〕──\n│\n` +
    lines.map((l) => (l === '' ? '│' : `├─ ${l}`)).join('\n') +
    `${lines.length ? '\n' : ''}│\n╰──〔 ⚙️ ${CREDIT} 〕──`;
const { sendButtons } = require('../../lib/buttons');

function extractYouTubeId(input) {
    const text = String(input || '').trim();
    const m =
        text.match(/(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i) ||
        text.match(/^([a-zA-Z0-9_-]{11})$/);
    return m?.[1] || null;
}

const infoCache = new Map();
async function resolveVideoInfo(text) {
    const hit = infoCache.get(text);
    if (hit && Date.now() - hit.at < 600000) return hit.v;
    const v = await lookupVideo(text);
    if (v) {
        infoCache.set(text, { v, at: Date.now() });
        if (v.url) infoCache.set(v.url, { v, at: Date.now() });
        if (infoCache.size > 200) infoCache.delete(infoCache.keys().next().value);
    }
    return v;
}

async function lookupVideo(text) {
    if (/youtube\.com|youtu\.be/i.test(text)) {
        const videoId = extractYouTubeId(text);
        if (videoId) {
            try {
                const info = await yts({ videoId });
                if (info?.videoId || info?.url) {
                    return {
                        url: info.url || `https://www.youtube.com/watch?v=${videoId}`,
                        title: info.title || 'YouTube Audio',
                        thumbnail: info.thumbnail || info.image || null,
                        timestamp: info.timestamp || info.duration?.timestamp || '—',
                        ago: info.ago || '—',
                        author: info.author || { name: 'Unknown' },
                        views: info.views || 0,
                    };
                }
            } catch (err) {
                console.log('[song] yts videoId lookup failed:', err?.message || err);
            }
        }
        return {
            url: text.trim(),
            title: 'YouTube Audio',
            thumbnail: null,
            timestamp: '—',
            ago: '—',
            author: { name: 'Unknown' },
            views: 0,
        };
    }

    const search = await yts(text);
    if (!search?.videos?.length) return null;
    return search.videos[0];
}

async function fetchAudioBuffer(audioUrl, headers, attempts = 3) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            const res = await axios.get(audioUrl, {
                responseType: 'arraybuffer',
                timeout: 120000,
                maxContentLength: Infinity,
                maxBodyLength: Infinity,
                decompress: true,
                validateStatus: (s) => s >= 200 && s < 400,
                headers,
            });
            const buf = Buffer.from(res.data);
            if (buf.length > 0) return buf;
            throw new Error('Empty audio buffer');
        } catch (err) {
            lastError = err;
            const status = err.response?.status;
            if (status === 403 || status === 451) throw err;
            console.log(`[song] file fetch ${attempt}/${attempts}:`, status || err.code || err.message);
            if (attempt < attempts) await APIs.sleep(1200 * attempt);
        }
    }
    throw lastError || new Error('Failed to fetch audio file');
}

function detectAudioFormat(buf) {
    if (!buf || buf.length < 12) return null;
    if (buf.toString('ascii', 4, 8) === 'ftyp') return { name: 'M4A/MP4', ext: 'm4a' };
    if (buf.toString('ascii', 0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) {
        return { name: 'MP3', ext: 'mp3' };
    }
    if (buf.toString('ascii', 0, 4) === 'OggS') return { name: 'OGG/Opus', ext: 'ogg' };
    if (buf.toString('ascii', 0, 4) === 'RIFF') return { name: 'WAV', ext: 'wav' };
    if (buf.readUInt32BE(0) === 0x1a45dfa3) return { name: 'WebM', ext: 'webm' };
    return null;
}

async function fetchCoverJpeg(thumbUrl) {
    if (!thumbUrl || !/^https?:\/\//i.test(thumbUrl)) return null;
    try {
        const res = await axios.get(thumbUrl, { responseType: 'arraybuffer', timeout: 20000, headers: { 'User-Agent': UA } });
        let buf = Buffer.from(res.data);
        if (!buf.length) return null;
        const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
        try {
            const { Jimp } = require('jimp');
            const img = await Jimp.read(buf);
            const w = img.bitmap.width,
                h = img.bitmap.height;
            const side = Math.min(w, h);
            img.crop({ x: Math.floor((w - side) / 2), y: Math.floor((h - side) / 2), w: side, h: side });
            if (side > 500) img.resize({ w: 500 });
            buf = await img.getBuffer('image/jpeg');
        } catch (e) {
            if (!isJpg) return null;
        }
        return buf;
    } catch (err) {
        console.log('[song] cover fetch failed:', err?.message || err);
        return null;
    }
}

function embedCover(mp3Buffer, { title, artist, cover }) {
    try {
        const NodeID3 = require('node-id3');
        const tags = { title, artist, album: 'JINU-II BETA' };
        if (cover) {
            tags.image = { mime: 'image/jpeg', type: { id: 3, name: 'front cover' }, description: 'cover', imageBuffer: cover };
        }
        const out = NodeID3.write(tags, mp3Buffer);
        return Buffer.isBuffer(out) ? out : mp3Buffer;
    } catch (err) {
        console.log('[song] ID3 embed failed:', err?.message || err);
        return mp3Buffer;
    }
}

const clean = (t) =>
    String(t || 'song')
        .replace(/[^\w\s-]/g, '')
        .trim() || 'song';

async function fastThumb(url) {
    if (!url || !/^https?:\/\//i.test(url)) return null;
    try {
        const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 4000, headers: { 'User-Agent': UA } });
        const buf = Buffer.from(res.data);
        return buf.length ? buf : null;
    } catch {
        return null;
    }
}

async function songCommand(sock, chatId, message) {
    const react = (emoji) => sock.sendMessage(chatId, { react: { text: emoji, key: message.key } }).catch(() => {});
    try {
        const raw = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const text = raw.replace(/^\.(?:play|song|mp3|ytmp3|music|spotify)\s*/i, '').trim();

        if (!text) {
            await sock.sendMessage(chatId, { text: box('ᴊɪɴᴜ ᴍᴜsɪᴄ', ['📌 *ᴜsᴀɢᴇ:* .song <song name or yt link>']) }, { quoted: message });
            return;
        }

        react('🔎');
        const video = await resolveVideoInfo(text);
        if (!video?.url) {
            await sock.sendMessage(chatId, { text: box('ᴊɪɴᴜ ᴍᴜsɪᴄ', ['😞 ɴᴏ ʀᴇsᴜʟᴛs ꜰᴏᴜɴᴅ']) }, { quoted: message });
            await react('❌');
            return;
        }

        getAudio(video).catch(() => {});
        const thumb = await fastThumb(video.thumbnail);

        const requester = message.key.participant?.split('@')[0] || message.key.remoteJid?.split('@')[0] || 'Unknown';
        const caption = box('ᴊɪɴᴜ ᴍᴜsɪᴄ ᴅᴏᴡɴʟᴏᴀᴅ', [
            `🎶 *ᴛɪᴛʟᴇ:* ${video.title || 'YouTube Audio'}`,
            `⏱ *ᴅᴜʀᴀᴛɪᴏɴ:* ${video.timestamp || '—'}`,
            `📅 *ᴘᴜʙʟɪsʜᴇᴅ:* ${video.ago || '—'}`,
            `👤 *ᴀᴜᴛʜᴏʀ:* ${video.author?.name || 'Unknown'}`,
            `👁️ *ᴠɪᴇᴡs:* ${Number(video.views || 0).toLocaleString()}`,
            `🙋‍♂️ *ʀᴇǫᴜᴇsᴛᴇʀ:* @${requester}`,
            `🔗 *ʟɪɴᴋ:* ${video.url}`,
            '',
            '👇 *ᴄʜᴏᴏsᴇ ʏᴏᴜʀ ᴀᴜᴅɪᴏ ᴛʏᴘᴇ*',
        ]);

        await sendButtons(
            sock,
            chatId,
            {
                text: caption,
                footer: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ',
                image: thumb,
                mentions: [`${requester}@s.whatsapp.net`],
                buttons: [
                    { id: `.songplay ${video.url}`, text: '🎧 Playable Audio' },
                    { id: `.songdoc ${video.url}`, text: '📁 Audio Document' },
                ],
            },
            message
        );
        await react('✅');
    } catch (err) {
        console.error('Song command error:', err);
        await sock.sendMessage(chatId, { text: box('ᴊɪɴᴜ ᴍᴜsɪᴄ', ['❌ ꜰᴀɪʟᴇᴅ ᴛᴏ ꜰᴇᴛᴄʜ ꜱᴏɴɢ ɪɴꜰᴏ']) }, { quoted: message });
        await react('❌');
    }
}

/* Loose title check: catches a provider that hands back a completely different song
   (seen with Prince: asked for one track, got "Arnold to Zazu - A Character Alphabet"). */
function titlesLikelyMatch(searchedTitle, providerTitle) {
    if (!providerTitle || !searchedTitle || searchedTitle === 'YouTube Audio') return true;
    const norm = (s) =>
        String(s)
            .toLowerCase()
            .replace(/\(.*?\)|\[.*?\]/g, ' ')
            .replace(/official|video|audio|lyrics?|hd|4k|mv|full|song/g, ' ')
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter((w) => w.length > 2);
    const a = new Set(norm(searchedTitle));
    const b = new Set(norm(providerTitle));
    if (!a.size || !b.size) return true;
    let overlap = 0;
    for (const w of a) if (b.has(w)) overlap++;
    return overlap / Math.min(a.size, b.size) >= 0.34;
}

/* Every download source, in priority order. Dead ones were removed after the 2026-12 log review:
   Yupra / Izumi / Gifted (domains no longer resolve), EliteProTech (404), Okatsu (HTTP 200 but no link any more).
   Extra JSON APIs live in settings.extraSongApis. Run .songtest to see which sources are alive. */
function songMethods(videoUrl) {
    return [
        ['yt-dlp', () => APIs.ytdlpSongDownload(videoUrl)],
        ['Media API', () => mediaSongDownload(videoUrl)],
        ['Hector', () => hectorSongDownload(videoUrl)],
        ['Prince API', () => princeSongDownload(videoUrl)],
        ['Prexzy', () => prexzySongDownload(videoUrl)],
        ...(Array.isArray(require('../../settings').extraSongApis) ? require('../../settings').extraSongApis : []).map((cfg) => [
            cfg.name || 'extra',
            () => APIs.extraSongDownload(cfg, videoUrl),
        ]),
    ];
}

async function fetchAudio(video) {
        const apiMethods = songMethods(video.url).filter(([name]) => !APIs.breakerSkip(name));

        const attempt = async ([name, method]) => {
            try {
                const data = await Promise.race([
                    method(),
                    new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout (${name === 'yt-dlp' ? 140 : 50}s)`)), name === 'yt-dlp' ? 140000 : 50000)),
                ]);
                if (!titlesLikelyMatch(video.title, data?.title)) throw new Error(`wrong song returned ("${String(data?.title).slice(0, 50)}")`);
                let buffer = data?.buffer;
                if (!buffer) {
                    const audioUrl = data?.download || data?.audio || data?.downloadUrl || data?.dl || data?.url;
                    if (!audioUrl || isIpLockedCdn(audioUrl)) throw new Error('no usable download URL');
                    const headers = { 'User-Agent': UA, Accept: '*/*', 'Accept-Encoding': 'identity' };
                    if (data.referer) headers.Referer = data.referer;
                    buffer = await fetchAudioBuffer(audioUrl, headers, 2);
                }
                if (!buffer?.length || !detectAudioFormat(buffer)) throw new Error('returned non-audio');
                console.log(`[song] OK via ${name} (${buffer.length} bytes)`);
                return { buffer, data };
            } catch (err) {
                if (name === 'yt-dlp' && /not installed/i.test(err.message)) APIs.breakerTrip(name, new Error('ENOTFOUND'), 2 * 60 * 1000);
                else {
                    console.log(`[song] ${name} failed:`, err.response?.status || err.message);
                    APIs.breakerTrip(name, err);
                }
                throw err;
            }
        };

        let audioData, audioBuffer;
        try {
            const won = await hedge(
                apiMethods.map((m) => () => attempt(m)),
                { stagger: 2500 }
            );
            audioData = won.data;
            audioBuffer = won.buffer;
        } catch {
            throw new Error('All download sources failed. The content may be unavailable or blocked.');
        }
    return { buffer: audioBuffer, data: audioData };
}

const audioCache = new Map();
function getAudio(video) {
    const hit = audioCache.get(video.url);
    if (hit && Date.now() - hit.at < 300000) return hit.p;
    const p = fetchAudio(video);
    audioCache.set(video.url, { p, at: Date.now() });
    p.catch(() => audioCache.delete(video.url));
    if (audioCache.size > 6) audioCache.delete(audioCache.keys().next().value);
    return p;
}

async function sendRetry(sock, chatId, content, opts, tries = 4) {
    let last;
    let shrunk = false;
    for (let i = 1; i <= tries; i++) {
        try {
            return await sock.sendMessage(chatId, content, opts);
        } catch (err) {
            last = err;
            const msg = String(err?.message || err);
            console.log(`[song] send attempt ${i}/${tries} failed:`, msg, err?.code || '', err?.cause?.message || '');
            if (!/upload|timeout|ETIMEDOUT|ECONNRESET|EAI_AGAIN|ENOTFOUND|socket|closed|fetch|EPROTO|ssl|tls/i.test(msg)) break;
            const key = content.audio ? 'audio' : content.document ? 'document' : null;
            if (i >= 2 && !shrunk && key) {
                try {
                    const small = await runFfmpeg(content[key], ['-vn', '-ac', '1', '-b:a', '64k', '-ar', '44100', '-f', 'mp3'], 'mp3', 'mp3');
                    if (small?.length) {
                        content = { ...content, [key]: small };
                        shrunk = true;
                        console.log(`[song] retrying with compressed audio (${small.length} bytes)`);
                    }
                } catch (e) {
                    console.log('[song] compress failed:', e?.message || e);
                }
            }
            if (i < tries) await new Promise((r) => setTimeout(r, 2000 * i));
        }
    }
    throw last;
}

async function deliverSong(sock, chatId, message, url, mode) {
    const react = (emoji) => sock.sendMessage(chatId, { react: { text: emoji, key: message.key } }).catch(() => {});
    try {
        if (!/youtube\.com|youtu\.be/i.test(url || '')) {
            await sock.sendMessage(chatId, { text: box('ᴊɪɴᴜ ᴍᴜsɪᴄ', ['📌 *ᴜsᴀɢᴇ:* .song <song name or yt link>']) }, { quoted: message });
            return;
        }
        react('⏳');
        const video = await resolveVideoInfo(url);

        const coverPromise = fetchCoverJpeg(video.thumbnail);
        coverPromise.catch(() => {});

        const { buffer: audioBuffer, data: audioData } = await getAudio(video);

        const detected = detectAudioFormat(audioBuffer);
        let finalBuffer = audioBuffer;
        if (detected.ext !== 'mp3') {
            finalBuffer = await toAudio(audioBuffer, detected.ext);
            if (!finalBuffer?.length) throw new Error(`Failed to convert ${detected.name} to MP3`);
        }

        const cleanTitle = clean(audioData?.title || video.title);

        const cover = await coverPromise.catch(() => null);
        finalBuffer = embedCover(finalBuffer, { title: video.title || cleanTitle, artist: video.author?.name || 'Unknown', cover });

        if (mode === 'doc') {
            await sendRetry(
                sock,
                chatId,
                {
                    document: finalBuffer,
                    mimetype: 'audio/mpeg',
                    fileName: `${cleanTitle}.mp3`,
                    ...(cover ? { jpegThumbnail: cover } : {}),
                },
                { quoted: message }
            );
        } else {
            await sendRetry(
                sock,
                chatId,
                {
                    audio: finalBuffer,
                    mimetype: 'audio/mpeg',
                    fileName: `${cleanTitle}.mp3`,
                    ptt: false,
                    contextInfo: {
                        externalAdReply: {
                            title: video.title || cleanTitle,
                            body: `${video.author?.name || 'Unknown'} • ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ`,
                            mediaType: 1,
                            renderLargerThumbnail: true,
                            showAdAttribution: false,
                            sourceUrl: video.url,
                            ...(cover ? { thumbnail: cover } : {}),
                        },
                    },
                },
                { quoted: message }
            );
        }
        await react('✅');

        try {
            const tempDir = path.join(__dirname, '../../temp');
            if (fs.existsSync(tempDir)) {
                const now = Date.now();
                for (const file of fs.readdirSync(tempDir)) {
                    if (!(file.endsWith('.mp3') || file.endsWith('.m4a') || /^\d+\.(mp3|m4a)$/.test(file))) continue;
                    const filePath = path.join(tempDir, file);
                    try {
                        if (now - fs.statSync(filePath).mtimeMs > 10000) fs.unlinkSync(filePath);
                    } catch {}
                }
            }
        } catch {}
    } catch (err) {
        console.error('Song download error:', err);
        let line = '❌ ꜰᴀɪʟᴇᴅ ᴛᴏ ᴅᴏᴡɴʟᴏᴀᴅ sᴏɴɢ';
        if (err.message?.includes('All download sources failed')) line = '❌ ᴀʟʟ sᴏᴜʀᴄᴇs ꜰᴀɪʟᴇᴅ, ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ';
        else if (err.message?.includes('blocked') || err.response?.status === 451) line = '❌ ᴅᴏᴡɴʟᴏᴀᴅ ʙʟᴏᴄᴋᴇᴅ ᴏʀ ᴜɴᴀᴠᴀɪʟᴀʙʟᴇ';
        await sock.sendMessage(chatId, { text: box('ᴊɪɴᴜ ᴍᴜsɪᴄ', [line]) }, { quoted: message });
        await react('❌');
    }
}

async function songTest(ctx) {
    const { sock, chatId, message } = ctx;
    const q = String(ctx.args || '').trim() || 'Rick Astley Never Gonna Give You Up';
    await sock.sendMessage(chatId, { text: `🧪 Testing every song source with: ${q}\n(takes up to ~1 minute)` }, { quoted: message });
    const video = await resolveVideoInfo(q);
    if (!video?.url) return sock.sendMessage(chatId, { text: '❌ Could not find a test video.' }, { quoted: message });
    const methods = songMethods(video.url);
    const rows = await Promise.all(
        methods.map(async ([name, fn]) => {
            const t0 = Date.now();
            try {
                const data = await Promise.race([fn(), new Promise((_, r) => setTimeout(() => r(new Error('timeout 45s')), 45000))]);
                if (data?.buffer) return { name, ok: true, ms: Date.now() - t0, note: `${Math.round(data.buffer.length / 1024)}KB` };
                const url = data?.download || data?.audio || data?.downloadUrl || data?.dl || data?.url;
                if (!url) throw new Error('no download url');
                if (!titlesLikelyMatch(video.title, data?.title)) throw new Error('wrong song');
                let note = 'link ok';
                try {
                    const h = await axios.get(url, { headers: { 'User-Agent': UA, Range: 'bytes=0-1023' }, timeout: 10000, responseType: 'arraybuffer', validateStatus: () => true });
                    if (h.status >= 400) throw new Error(`file HTTP ${h.status}`);
                } catch (e) {
                    throw new Error(String(e.message).slice(0, 60));
                }
                return { name, ok: true, ms: Date.now() - t0, note };
            } catch (e) {
                return { name, ok: false, ms: Date.now() - t0, note: String(e.response?.status ? `HTTP ${e.response.status}` : e.message).slice(0, 60) };
            }
        })
    );
    rows.sort((a, b) => b.ok - a.ok || a.ms - b.ms);
    const alive = rows.filter((r) => r.ok).length;
    const lines = rows.map((r) => `${r.ok ? '✅' : '❌'} ${r.name} — ${(r.ms / 1000).toFixed(1)}s — ${r.note}`);
    await sock.sendMessage(chatId, { text: box('sᴏɴɢ sᴏᴜʀᴄᴇs', [`🎶 ${video.title}`, `${alive}/${rows.length} alive`, '', ...lines, '', '❌ for days = delete it from songMethods / settings.extraSongApis']) }, { quoted: message });
}

const _m = songCommand;

module.exports = Object.assign(
    [
        {
            name: 'song',
            aliases: ['play', 'mp3', 'ytmp3', 'music'],
            category: 'Downloader',
            usage: '.song <song_name>',
            async run(ctx) {
                await _m(ctx.sock, ctx.chatId, ctx.message);
            },
        },
        {
            name: 'songtest',
            category: 'Owner',
            owner: true,
            desc: 'Test every song download source and show which are dead',
            usage: '.songtest [song name]',
            async run(ctx) {
                await songTest(ctx);
            },
        },
        {
            name: 'songplay',
            category: 'Downloader',
            usage: '.songplay <yt link>',
            hidden: true,
            async run(ctx) {
                await deliverSong(ctx.sock, ctx.chatId, ctx.message, ctx.args.trim(), 'play');
            },
        },
        {
            name: 'songdoc',
            category: 'Downloader',
            usage: '.songdoc <yt link>',
            hidden: true,
            async run(ctx) {
                await deliverSong(ctx.sock, ctx.chatId, ctx.message, ctx.args.trim(), 'doc');
            },
        },
    ],
    { songCommand: _m }
);
