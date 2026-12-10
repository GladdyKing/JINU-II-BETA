const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'lyrics', category: 'General', use: '.lyrics <song_title>', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.lyricsCommand(sock, chatId, args, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function lyricsCommand(sock, chatId, songTitle, message) {
    if (!songTitle) {
        await sock.sendMessage(chatId, {
            text: `🔍 Missing song title

Please enter a song name to fetch lyrics.
Example: *.lyrics Shape of You*

_🎶 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    try {
        const found = await require('../../lib/feeds')
            .lyrics(songTitle)
            .catch(() => null);

        if (!found || !found.lyrics) {
            await sock.sendMessage(chatId, {
                text: `❌ No lyrics found\n🔎 Couldn't find lyrics for: *${songTitle}*\n💡 Try: .lyrics artist - song\n_🎶 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const title = found.title || songTitle;
        const artist = found.artist || 'Unknown';
        const all = String(found.lyrics).split('\n');
        const lyrics = all.slice(0, 40).join('\n') + (all.length > 40 ? '\n…' : '');

        await sock.sendMessage(chatId, {
            text: `🎵 Song lyrics\n🎶 *Title*: ${title}\n🎤 *Artist*: ${artist}\n\n📜 *Lyrics*\n${lyrics}\n_🎧 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in lyrics command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred\n❌ Failed to fetch lyrics for: *${songTitle}*\n_🎶 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = { lyricsCommand };
