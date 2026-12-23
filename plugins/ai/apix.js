const axios = require('axios');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { getJSON } = require('../../lib/helpers');
const ui = require('../../lib/ui');
const settings = require('../../settings');

const BASE = () => String(settings.apixBase || 'https://apix.wolvarex.com').replace(/\/$/, '');
const KEY = () => settings.apixKey || 'wxa_d_test';
const MAX_UPLOAD = 25 * 1024 * 1024;

const last = new Map();
function busy(chatId) {
    const now = Date.now();
    if (now - (last.get(chatId) || 0) < 5000) return true;
    last.set(chatId, now);
    return false;
}

function answerOf(d, depth = 0) {
    if (typeof d === 'string') return /^\s*</.test(d) ? '' : d.trim();
    if (!d || typeof d !== 'object' || depth > 3 || d.success === false || d.status === false) return '';
    for (const k of ['result', 'response', 'answer', 'reply', 'data', 'message', 'content', 'text', 'output']) {
        const v = answerOf(d[k], depth + 1);
        if (v) return v;
    }
    return '';
}

const MODELS = [
    'llama', 'mistral', 'mixtral', 'deepseek', 'groq', 'cohere', 'claude', 'venice', 'phi', 'qwen', 'falcon', 'vicuna',
    'openchat', 'wizard', 'zephyr', 'codellama', 'starcoder', 'nous', 'openhermes', 'neural', 'solar', 'yi',
    'tinyllama', 'orca', 'nemotron', 'internlm', 'chatglm', 'replit', 'blackbox', 'notegpt',
].map((n) => [n, n, n, []]);
MODELS.push(
    ['commandr', 'command', 'Command R', []],
    ['notedeep', 'notegpt-deepseek', 'NoteGPT DeepSeek', ['notegptdeepseek']],
    ['notepro', 'notegpt-pro', 'NoteGPT Pro', ['notegptpro']]
);

const chat = ([name, path, label, aliases]) => ({
    name,
    aliases,
    category: 'AI Commands',
    usage: `.${name} <question>`,
    run: async (c) => {
        const q = c.args && c.quotedText ? `${c.args}\n\n${c.quotedText}` : c.text;
        if (!q) return c.usage(`.${name} <question>`);
        if (busy(c.chatId)) return c.react('⏳');
        try {
            await c.react('🤖');
            const d = await getJSON(`${BASE()}/api/ai/${path}`, {
                params: { key: KEY(), q, query: q, prompt: q, text: q },
                timeout: 45000,
                retries: 1,
            });
            const out = answerOf(d);
            if (!out) throw new Error(String(d?.error || d?.message || 'empty reply').slice(0, 120));
            await c.reply(`╭─ 🤖 *${label.toUpperCase()}*\n╰─────────────\n\n${out.slice(0, 4000)}`);
        } catch (e) {
            const msg = e?.response?.status ? `HTTP ${e.response.status}` : e?.message || String(e);
            console.error(`[apix .${name}]`, msg);
            await c.reply(ui.error(`${label} failed: ${msg}`));
        }
    },
});

function mediaOf(c) {
    const q = c.message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    for (const m of [c.message.message, q]) {
        for (const t of ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage']) {
            if (m?.[t]) return { node: m, type: t, info: m[t] };
        }
    }
    return null;
}

const findUrl = (d) => (JSON.stringify(d || '').match(/https?:\/\/[^"\\\s]+/) || [])[0];

async function post(url, fields, field, buffer, filename) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append(field, new Blob([buffer]), filename);
    const r = await axios.post(url, form, { timeout: 90000, maxBodyLength: MAX_UPLOAD * 2 });
    return r.data;
}

const upload = (name, imagesOnly) => ({
    name,
    aliases: [],
    category: 'Utilities',
    usage: `.${name} (reply to ${imagesOnly ? 'an image' : 'a file'})`,
    run: async (c) => {
        const media = mediaOf(c);
        if (!media || (imagesOnly && !['imageMessage', 'stickerMessage'].includes(media.type))) {
            return c.usage(`Reply to ${imagesOnly ? 'an image' : 'a file'} with .${name}`);
        }
        if (Number(media.info.fileLength || 0) > MAX_UPLOAD) return c.reply(ui.error('File is over 25 MB.'));
        if (busy(c.chatId)) return c.react('⏳');
        try {
            await c.react('📤');
            const buf = await downloadMediaMessage({ key: c.message.key, message: media.node }, 'buffer', {});
            const ext = (media.info.mimetype || '').split('/')[1]?.split(';')[0] || 'bin';
            const file = media.info.fileName || `upload.${ext}`;
            let link;
            try {
                link = findUrl(await post(`${BASE()}/api/url/${name}?key=${encodeURIComponent(KEY())}`, {}, 'file', buf, file));
            } catch (e) {
                if (name !== 'catbox') throw e;
            }
            if (!link && name === 'catbox') {
                link = findUrl(await post('https://catbox.moe/user/api.php', { reqtype: 'fileupload' }, 'fileToUpload', buf, file));
            }
            if (!link) throw new Error('no link returned');
            await c.reply(ui.card('🔗', 'Uploaded', [link]));
        } catch (e) {
            const msg = e?.response?.status ? `HTTP ${e.response.status}` : e?.message || String(e);
            console.error(`[apix .${name}]`, msg);
            await c.reply(ui.error(`Upload failed: ${msg}`));
        }
    },
});

function songs(d, out = [], depth = 0) {
    if (!d || typeof d !== 'object' || depth > 7) return out;
    const artist = d.subtitle || d.artist || d.artistName || d.artists?.[0]?.name || d.artists?.[0]?.alias;
    const title = d.title || d.trackName || (artist && d.name);
    if (typeof title === 'string' && typeof artist === 'string') {
        out.push({ title, artist, id: d.key || d.id || d.trackId || '', url: d.url || d.share?.href || d.song_link || '' });
        return out;
    }
    for (const v of Object.values(d)) songs(v, out, depth + 1);
    return out;
}

const songLines = (s) => [`👤 ${s.artist}`, s.id ? `🆔 ${s.id}` : '', s.url ? `🔗 ${s.url}` : '', '', `Get it: *.play ${s.artist} ${s.title}*`].filter((x, i) => x || i === 3);

async function recognise(buf, filename) {
    let err;
    for (const field of ['file', 'audio']) {
        try {
            const d = await post(`${BASE()}/api/shazam/recognize?key=${encodeURIComponent(KEY())}`, {}, field, buf, filename);
            const s = songs(d)[0];
            if (s) return s;
        } catch (e) {
            err = e;
        }
    }
    if (settings.auddKey) {
        const d = await post('https://api.audd.io/', { api_token: settings.auddKey }, 'file', buf, filename);
        const s = songs(d)[0];
        if (s) return s;
    }
    if (err) throw err;
    return null;
}

const shazamCmd = (name, aliases, usage, run) => ({
    name,
    aliases,
    category: 'Search & Info',
    usage,
    run: async (c) => {
        try {
            await run(c, usage);
        } catch (e) {
            const msg = e?.response?.status ? `HTTP ${e.response.status}` : e?.message || String(e);
            console.error(`[apix .${name}]`, msg);
            await c.reply(ui.error(`Shazam failed: ${msg}`));
        }
    },
});

const shazam = [
    shazamCmd('shazam', ['findsong', 'whatsong'], 'Reply to an audio/video with .shazam', async (c, usage) => {
        const media = mediaOf(c);
        const mime = media?.info.mimetype || '';
        if (!media || !/^(audio|video)\//.test(mime)) return c.usage(usage);
        if (Number(media.info.fileLength || 0) > 15 * 1024 * 1024) return c.reply(ui.error('Send a clip under 15 MB.'));
        if (busy(c.chatId)) return c.react('⏳');
        await c.react('🎧');
        const buf = await downloadMediaMessage({ key: c.message.key, message: media.node }, 'buffer', {});
        const s = await recognise(buf, mime.startsWith('video') ? 'clip.mp4' : 'clip.ogg');
        if (!s) return c.reply(ui.card('🤷', 'No match', ['Try 10–20 seconds of clean audio.']));
        await c.reply(ui.card('🎧', s.title, songLines(s)));
    }),

    shazamCmd('shsearch', ['songsearch'], '.shsearch <song name>', async (c, usage) => {
        if (!c.text) return c.usage(usage);
        if (busy(c.chatId)) return c.react('⏳');
        const d = await getJSON(`${BASE()}/api/shazam/search`, { params: { key: KEY(), q: c.text, query: c.text }, timeout: 20000 });
        const list = songs(d).slice(0, 10);
        const lines = list.map((s, i) => `${i + 1}. ${s.title} — ${s.artist}${s.id ? ` (${s.id})` : ''}`);
        await c.reply(ui.card('🔎', 'Shazam search', lines.length ? lines : ['Nothing found.']));
    }),

    shazamCmd('shtrack', ['songinfo'], '.shtrack <track id>', async (c, usage) => {
        const id = c.argv[0];
        if (!id) return c.usage(usage);
        if (busy(c.chatId)) return c.react('⏳');
        const d = await getJSON(`${BASE()}/api/shazam/track/${encodeURIComponent(id)}`, { params: { key: KEY() }, timeout: 20000 });
        const s = songs(d)[0];
        await c.reply(s ? ui.card('🎵', s.title, songLines(s)) : ui.card('🤷', 'Not found', ['No track with that id.']));
    }),
];

module.exports = [...MODELS.map(chat), upload('catbox', false), upload('imgbb', true), ...shazam];
