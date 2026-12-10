const fetch = require('node-fetch');

const KEYWORDS = {
    china: 'china,landscape',
    indonesia: 'indonesia,landscape',
    japan: 'japan,landscape',
    korea: 'korea,landscape',
    hijab: 'hijab,fashion',
    india: 'india,landscape',
    malaysia: 'malaysia,landscape',
    thailand: 'thailand,landscape',
};
const VALID_COUNTRIES = ['china', 'indonesia', 'japan', 'korea', 'hijab'];

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function fetchPiesImageBuffer(country) {
    const kw = KEYWORDS[country] || country;
    const urls = [
        `https://loremflickr.com/900/1200/${kw}?lock=${Math.floor(Math.random() * 99999)}`,
        `https://picsum.photos/900/1200?random=${Math.floor(Math.random() * 99999)}`,
    ];
    let last;
    for (const url of urls) {
        try {
            const res = await fetch(url, { redirect: 'follow' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            if (!(res.headers.get('content-type') || '').includes('image')) throw new Error('API did not return an image');
            return res.buffer();
        } catch (e) {
            last = e;
        }
    }
    throw last;
}

async function piesCommand(sock, chatId, message, args) {
    const sub = (args && args[0] ? args[0] : '').toLowerCase();
    if (!sub) {
        await sock.sendMessage(
            chatId,
            {
                text: `ℹ️ Usage

Usage: .pies <country>
Countries: ${VALID_COUNTRIES.join(', ')}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            },
            { quoted: message }
        );
        return;
    }

    if (!VALID_COUNTRIES.includes(sub)) {
        await sock.sendMessage(
            chatId,
            {
                text: `❌ Unsupported

Country: ${sub}
Try: ${VALID_COUNTRIES.join(', ')}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            },
            { quoted: message }
        );
        return;
    }

    try {
        const imageBuffer = await fetchPiesImageBuffer(sub);
        const caption = `🍰 Pies image

🌍 Country: *${sub}*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { image: imageBuffer, caption, ...channelInfo }, { quoted: message });
    } catch (err) {
        console.error('❌ Error in pies command:', err);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error

Failed to fetch image.
Please try again later.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

async function piesAlias(sock, chatId, message, country) {
    try {
        const imageBuffer = await fetchPiesImageBuffer(country);
        const caption = `🍰 Pies image

🌍 Country: *${country}*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { image: imageBuffer, caption, ...channelInfo }, { quoted: message });
    } catch (err) {
        console.error(`❌ Error in pies alias (${country}) command:`, err);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Error

Failed to fetch image.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { piesCommand, piesAlias, VALID_COUNTRIES };

module.exports = [
    {
        name: 'pies',
        category: 'Pies',
        usage: '.pies <country>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesCommand(sock, chatId, message, rawText.trim().split(/\s+/).slice(1));
        },
    },
    {
        name: 'china',
        category: 'Pies',
        usage: '.china',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'china');
        },
    },
    {
        name: 'indonesia',
        category: 'Pies',
        usage: '.indonesia',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'indonesia');
        },
    },
    {
        name: 'japan',
        category: 'Pies',
        usage: '.japan',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'japan');
        },
    },
    {
        name: 'korea',
        category: 'Pies',
        usage: '.korea',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'korea');
        },
    },
    {
        name: 'india',
        category: 'Pies',
        usage: '.india',
        hidden: true,
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'india');
        },
    },
    {
        name: 'malaysia',
        category: 'Pies',
        usage: '.malaysia',
        hidden: true,
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'malaysia');
        },
    },
    {
        name: 'thailand',
        category: 'Pies',
        usage: '.thailand',
        hidden: true,
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'thailand');
        },
    },
    {
        name: 'hijab',
        category: 'Pies',
        usage: '.hijab',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.piesAlias(sock, chatId, message, 'hijab');
        },
    },
];
