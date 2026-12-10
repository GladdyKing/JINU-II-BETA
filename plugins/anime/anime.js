const axios = require('axios');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const webp = require('node-webpmux');
const crypto = require('crypto');

const WAIFU_MAP = { 'face-palm': 'cringe' };
const NEKOS_MAP = { 'face-palm': 'facepalm' };
const FALLBACK_QUOTES = [
    '"A lesson without pain is meaningless." - Edward Elric',
    '"If you don\'t take risks, you can\'t create a future." - Monkey D. Luffy',
    '"Fear is not evil. It tells you what your weakness is." - Gildarts Clive',
    '"The world isn\'t perfect. But it\'s there for us, doing the best it can." - Roy Mustang',
];

async function fetchAnimu(type) {
    if (type === 'quote') {
        try {
            const r = await axios.get('https://api.animechan.io/v1/quotes/random', { timeout: 12000 });
            const q = r.data?.data;
            if (q?.content) return { quote: `"${q.content}"\n- ${q.character?.name || 'Unknown'} (${q.anime?.name || 'anime'})` };
        } catch {}
        return { quote: FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)] };
    }
    try {
        const r = await axios.get(`https://api.waifu.pics/sfw/${WAIFU_MAP[type] || type}`, { timeout: 12000 });
        if (r.data?.url) return { link: r.data.url };
    } catch {}
    try {
        const r = await axios.get(`https://nekos.best/api/v2/${NEKOS_MAP[type] || type}`, { timeout: 12000 });
        const url = r.data?.results?.[0]?.url;
        if (url) return { link: url };
    } catch {}
    return {};
}

function normalizeType(input) {
    const lower = (input || '').toLowerCase();
    if (lower === 'facepalm' || lower === 'face_palm') return 'face-palm';
    if (lower === 'quote' || lower === 'animu-quote' || lower === 'animuquote') return 'quote';
    return lower;
}

async function sendAnimu(sock, chatId, message, type) {
    const data = await fetchAnimu(type);

    async function convertMediaToSticker(mediaBuffer, isAnimated) {
        const tmpDir = path.join(process.cwd(), 'tmp');
        if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

        const inputExt = isAnimated ? 'gif' : 'jpg';
        const input = path.join(tmpDir, `animu_${Date.now()}.${inputExt}`);
        const output = path.join(tmpDir, `animu_${Date.now()}.webp`);
        fs.writeFileSync(input, mediaBuffer);

        const ffmpegCmd = isAnimated
            ? `ffmpeg -y -i "${input}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000,fps=15" -c:v libwebp -preset default -loop 0 -vsync 0 -pix_fmt yuva420p -quality 60 -compression_level 6 "${output}"`
            : `ffmpeg -y -i "${input}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000" -c:v libwebp -preset default -loop 0 -vsync 0 -pix_fmt yuva420p -quality 75 -compression_level 6 "${output}"`;

        await new Promise((resolve, reject) => {
            exec(ffmpegCmd, (err) => (err ? reject(err) : resolve()));
        });

        let webpBuffer = fs.readFileSync(output);

        const img = new webp.Image();
        await img.load(webpBuffer);

        const json = { 'sticker-pack-id': crypto.randomBytes(32).toString('hex'), 'sticker-pack-name': 'Anime Stickers', emojis: ['🎌'] };
        const exifAttr = Buffer.from([
            0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00,
            0x00,
        ]);
        const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
        const exif = Buffer.concat([exifAttr, jsonBuffer]);
        exif.writeUIntLE(jsonBuffer.length, 14, 4);
        img.exif = exif;

        const finalBuffer = await img.save(null);

        try {
            fs.unlinkSync(input);
        } catch {}
        try {
            fs.unlinkSync(output);
        } catch {}
        return finalBuffer;
    }

    if (data.link) {
        const link = data.link;
        const lower = link.toLowerCase();
        const isGifLink = lower.endsWith('.gif');
        const isImageLink = lower.match(/\.(jpg|jpeg|png|webp)$/);

        if (isGifLink || isImageLink) {
            try {
                const resp = await axios.get(link, {
                    responseType: 'arraybuffer',
                    timeout: 15000,
                    headers: { 'User-Agent': 'Mozilla/5.0' },
                });
                const mediaBuf = Buffer.from(resp.data);
                const stickerBuf = await convertMediaToSticker(mediaBuf, isGifLink);
                await sock.sendMessage(chatId, { sticker: stickerBuf }, { quoted: message });
                return;
            } catch (error) {
                console.error('Error converting media to sticker:', error);
            }
        }

        try {
            await sock.sendMessage(chatId, { image: { url: link }, caption: `anime: ${type}` }, { quoted: message });
            return;
        } catch {}
    }
    if (data.quote) {
        await sock.sendMessage(chatId, { text: data.quote }, { quoted: message });
        return;
    }

    await sock.sendMessage(chatId, { text: '❌ Failed to fetch animu.' }, { quoted: message });
}

async function animeCommand(sock, chatId, message, args) {
    const subArg = args && args[0] ? args[0] : '';
    const sub = normalizeType(subArg);
    if (/loli|shota/i.test(`${subArg} ${sub}`)) return;

    const supported = ['nom', 'poke', 'cry', 'kiss', 'pat', 'hug', 'wink', 'face-palm', 'quote'];

    try {
        if (!sub) {
            try {
                const apiTypes = supported.join(', ');
                await sock.sendMessage(chatId, { text: `Usage: .animu <type>\nTypes: ${apiTypes}` }, { quoted: message });
            } catch {
                await sock.sendMessage(chatId, { text: `Usage: .animu <type>\nTypes: ${supported.join(', ')}` }, { quoted: message });
            }
            return;
        }

        if (!supported.includes(sub)) {
            await sock.sendMessage(
                chatId,
                { text: `❌ Unsupported type: ${sub}. Try one of: ${supported.join(', ')}` },
                { quoted: message }
            );
            return;
        }

        await sendAnimu(sock, chatId, message, sub);
    } catch (err) {
        console.error('Error in animu command:', err);
        await sock.sendMessage(chatId, { text: '❌ An error occurred while fetching animu.' }, { quoted: message });
    }
}

const _m = { animeCommand };

module.exports = [
    {
        name: 'animu',
        category: 'Anime',
        usage: '.animu <type>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, userMessage.trim().split(/\s+/).slice(1));
        },
    },
    {
        name: 'nom',
        category: 'Anime',
        usage: '.nom',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['nom']);
        },
    },
    {
        name: 'poke',
        category: 'Anime',
        usage: '.poke',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['poke']);
        },
    },
    {
        name: 'cry',
        category: 'Anime',
        usage: '.cry',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['cry']);
        },
    },
    {
        name: 'kiss',
        category: 'Anime',
        usage: '.kiss',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['kiss']);
        },
    },
    {
        name: 'pat',
        category: 'Anime',
        usage: '.pat',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['pat']);
        },
    },
    {
        name: 'hug',
        category: 'Anime',
        usage: '.hug',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['hug']);
        },
    },
    {
        name: 'wink',
        category: 'Anime',
        usage: '.wink',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['wink']);
        },
    },
    {
        name: 'facepalm',
        category: 'Anime',
        usage: '.facepalm',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['facepalm']);
        },
    },
    {
        name: 'face-palm',
        category: 'Anime',
        usage: '.face-palm',
        hidden: true,
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['face-palm']);
        },
    },
    {
        name: 'animuquote',
        category: 'Anime',
        usage: '.animuquote',
        hidden: true,
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.animeCommand(sock, chatId, message, ['animuquote']);
        },
    },
];
