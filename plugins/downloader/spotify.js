const axios = require('axios');
const songCommand = require('./song').songCommand;
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'spotify', category: 'Downloader', use: '.spotify <query>', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function fallbackToSong(sock, chatId, message, query) {
    if (/spotify\.com|spotify:/i.test(query)) {
        await sock.sendMessage(
            chatId,
            {
                text: '⚠️ *Spotify*\n\nSpotify links are not supported right now.\nUse the song name instead:\n  `.spotify <song name>`\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_',
            },
            { quoted: message }
        );
        return;
    }
    await songCommand(sock, chatId, message);
}

async function spotifyCommand(sock, chatId, message) {
    try {
        const rawText =
            message.message?.conversation?.trim() ||
            message.message?.extendedTextMessage?.text?.trim() ||
            message.message?.imageMessage?.caption?.trim() ||
            message.message?.videoMessage?.caption?.trim() ||
            '';

        const used = (rawText || '').split(/\s+/)[0] || '.spotify';
        const query = rawText.slice(used.length).trim();

        if (!query) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🎧 *Spotify search*

Usage: \`${used} <song/artist/keywords>\`
Example: \`${used} con calma\`

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        let r = null;
        try {
            r = await require('../../lib/feeds').trackSearch(query);
        } catch (apiErr) {
            console.log('[SPOTIFY] search failed, using fallback:', apiErr?.message || apiErr);
        }
        if (!r) return await fallbackToSong(sock, chatId, message, query);

        const caption = `🎶 *Track found*\n🎵 *${r.title}*\n👤 *${r.artist || 'Unknown artist'}*\n💿 *${r.album || 'N/A'}*\n⏱ *${r.duration}*\n🔗 ${r.url}\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        if (r.cover) {
            await sock.sendMessage(chatId, { image: { url: r.cover }, caption, ...channelInfo }, { quoted: message });
        } else {
            await sock.sendMessage(chatId, { text: caption, ...channelInfo }, { quoted: message });
        }

        const fake = JSON.parse(JSON.stringify(message));
        const exact = `.song ${r.artist || ''} ${r.title}`.trim();
        if (fake.message?.conversation !== undefined) fake.message.conversation = exact;
        else fake.message = { conversation: exact };
        return await songCommand(sock, chatId, fake);
    } catch (error) {
        console.error('[SPOTIFY] error:', error?.message || error);
        try {
            return await fallbackToSong(
                sock,
                chatId,
                message,
                message.message?.conversation?.replace(/^\S+\s*/, '') ||
                    message.message?.extendedTextMessage?.text?.replace(/^\S+\s*/, '') ||
                    ''
            );
        } catch (e2) {
            console.error('[SPOTIFY] fallback error:', e2?.message || e2);
        }
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ *Error occurred*

Failed to fetch spotify data.
Please try again later.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = spotifyCommand;
