const axios = require('axios');
const settings = require('../../settings');
const { Gladdy } = require('../../lib/command');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

function mediaHost() {
    return require('../../lib/api').mediaBase();
}

function mediaToken() {
    return require('../../lib/api').mediaKey();
}

async function fetchAnimeImage(endpoint) {
    const url = `${mediaHost()}/api/anime/${endpoint}?apikey=${mediaToken()}`;
    const res = await axios.get(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        timeout: 45000,
    });
    const result = res.data?.result;
    const imageUrl = typeof result === 'string' ? result : result?.url || result?.image;
    if (!imageUrl || typeof imageUrl !== 'string') {
        throw new Error('Invalid image URL in API response');
    }
    const img = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        headers: { 'User-Agent': UA, Accept: 'image/*' },
        timeout: 45000,
    });
    const buffer = Buffer.from(img.data);
    if (!buffer.length) {
        throw new Error('Empty image response');
    }
    return buffer;
}

function animeCommand(name, aliases, endpoint, label) {
    Gladdy(
        {
            pattern: name,
            alias: aliases,
            category: 'Anime',
            desc: `Random ${label} anime image`,
            use: `.${name}`,
            filename: __filename,
        },
        async (sock, message, c) => {
            try {
                const image = await fetchAnimeImage(endpoint);
                await sock.sendMessage(c.chatId, { image }, { quoted: message });
            } catch (e) {
                const status = e?.response?.status;
                const why = status === 429 ? 'API limit reached, try again in a minute.' : String(e?.message || e);
                await c.reply(`❌ Could not fetch ${label} image. ${why}`);
            }
        }
    );
}

animeCommand('neko', ['nekosfw'], 'neko', 'neko');
animeCommand('waifu', ['waifusfw'], 'waifu', 'waifu');
animeCommand('konachan', ['konachansfw'], 'konachan', 'konachan');
animeCommand('animerandom', ['randomanime', 'animepic'], 'random', 'random anime');

Gladdy(
    {
        pattern: 'qr',
        alias: ['qrcode', 'makeqr'],
        category: 'Tools',
        desc: 'Generate a QR code from text',
        use: '.qr <text>',
        filename: __filename,
    },
    async (sock, message, c) => {
        const text = c.text;
        if (!text) {
            return c.usage('.qr https://google.com');
        }
        try {
            const qrcode = require('qrcode');
            const buffer = await qrcode.toBuffer(text, { type: 'png', width: 500, margin: 2 });
            await sock.sendMessage(c.chatId, { image: buffer, caption: `✅ QR code generated\n\n📝 ${text}` }, { quoted: message });
        } catch (e) {
            await c.reply(`❌ Error: ${e.message}`);
        }
    }
);

Gladdy(
    {
        pattern: 'calc',
        alias: ['calculate', 'math'],
        category: 'Tools',
        desc: 'Calculate a math expression',
        use: '.calc 5 + 3 * 2',
        filename: __filename,
    },
    async (_sock, _message, c) => {
        const expression = c.args.trim();
        if (!expression) {
            return c.usage('.calc 5 + 3 * 2');
        }
        if (!/^[0-9+\-*/%().\s]+$/.test(expression)) {
            return c.reply('❌ Only numbers and + - * / % ( ) are allowed.');
        }
        try {
            const result = Function(`"use strict"; return (${expression});`)();
            if (typeof result !== 'number' || !Number.isFinite(result)) {
                return c.reply('❌ Invalid mathematical expression.');
            }
            await c.reply(`🧮 *Calculator*\n\n📝 ${expression}\n✅ = ${result}`);
        } catch {
            await c.reply('❌ Invalid mathematical expression.');
        }
    }
);

function pickTarget(message, c) {
    const info = message.message?.extendedTextMessage?.contextInfo;
    if (info?.mentionedJid?.length) {
        return info.mentionedJid[0];
    }
    if (info?.participant && info?.quotedMessage) {
        return info.participant;
    }
    const digits = String(c.args || '').replace(/\D/g, '');
    if (digits.length >= 8) {
        return `${digits}@s.whatsapp.net`;
    }
    return null;
}

function blockCommand(name, action, done) {
    Gladdy(
        {
            pattern: name,
            category: 'Owner',
            owner: true,
            desc: `${name === 'block' ? 'Block' : 'Unblock'} a user on WhatsApp`,
            use: `.${name} @user (or reply / number)`,
            filename: __filename,
        },
        async (sock, message, c) => {
            const target = pickTarget(message, c);
            if (!target) {
                return c.reply(`❌ Mention, reply to, or give the number of the user to ${name}.`);
            }
            try {
                await sock.updateBlockStatus(target, action);
                await sock.sendMessage(c.chatId, { text: `✅ @${target.split('@')[0]} ${done}`, mentions: [target] }, { quoted: message });
            } catch (e) {
                await c.reply(`❌ Error: ${e.message}`);
            }
        }
    );
}

blockCommand('block', 'block', 'has been blocked.');
blockCommand('unblock', 'unblock', 'has been unblocked.');

Gladdy(
    {
        pattern: 'broadcast',
        alias: ['bc', 'bcgc'],
        category: 'Owner',
        owner: true,
        desc: 'Send a message to every group the bot is in',
        use: '.broadcast <message>',
        filename: __filename,
    },
    async (sock, _message, c) => {
        const text = c.args.trim();
        if (!text) {
            return c.usage('.broadcast Hello everyone!');
        }
        const groups = Object.values(await sock.groupFetchAllParticipating());
        let ok = 0;
        let fail = 0;
        for (const group of groups) {
            try {
                await sock.sendMessage(group.id, { text: `📢 *BROADCAST*\n\n${text}\n\n_Message from the bot owner_` });
                ok++;
            } catch {
                fail++;
            }
            await new Promise((r) => setTimeout(r, 1200));
        }
        await c.reply(`✅ Broadcast complete\n\n✅ Sent: ${ok}\n❌ Failed: ${fail}`);
    }
);

Gladdy(
    {
        pattern: 'coinflip',
        alias: ['flip', 'cf'],
        category: 'Games',
        desc: 'Flip a coin (heads or tails)',
        use: '.coinflip [heads|tails]',
        filename: __filename,
    },
    async (_sock, _message, c) => {
        const guess = c.args.trim().toLowerCase();
        const result = Math.random() < 0.5 ? 'heads' : 'tails';
        let line = `🪙 The coin landed on *${result.toUpperCase()}*`;
        if (guess === 'heads' || guess === 'tails') {
            line += guess === result ? '\n🎉 You guessed right!' : '\n😅 Wrong guess, try again.';
        }
        await c.reply(line);
    }
);

Gladdy(
    {
        pattern: 'bratgpt',
        alias: ['brat', 'bratvid'],
        category: 'Sticker',
        desc: 'Animated brat-style text sticker',
        use: '.bratgpt <text>',
        filename: __filename,
    },
    async (sock, message, c) => {
        const text = (c.text || '').trim();
        if (!text) {
            return c.usage('.bratgpt hello world');
        }
        if (text.length > 100) {
            return c.reply('❌ Text is too long (max 100 characters).');
        }
        try {
            const res = await axios.get('https://api.starlights.uk/api/maker/bratvid', {
                params: { text },
                responseType: 'arraybuffer',
                timeout: 60000,
                headers: { 'User-Agent': UA, Accept: 'video/*,application/json,*/*' },
            });
            const buffer = Buffer.from(res.data || []);
            if (!buffer.length || buffer.slice(0, 1).toString() === '{') {
                throw new Error('API did not return a video');
            }
            const { writeExifVid } = require('../../lib/exif');
            const webp = await writeExifVid(buffer, { packname: settings.packname || 'JINU-II' });
            await sock.sendMessage(c.chatId, { sticker: webp }, { quoted: message });
        } catch (e) {
            await c.reply(`❌ Failed to make the brat sticker. ${/timeout/i.test(e.message) ? 'Request timed out.' : e.message}`);
        }
    }
);
