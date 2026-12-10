const { fetchQuotedMedia, buildPayload } = require('../../lib/viewOnce');

const box = (title, lines) => `\u2063╭─「 ${title} 」\n${lines.map((l) => `│ ${l}`).join('\n')}\n╰──────────`;
const clean = (j) => String(j || '').replace(/:\d+@/, '@');

module.exports = {
    name: 'vv',
    aliases: ['viewonce', 'view'],
    category: 'Owner',
    desc: 'Unlock a view-once photo/video/voice note (sent to your DM)',
    usage: '.vv (reply to a view-once)',
    owner: true,

    async run(c) {
        const { sock, chatId, message, senderId, isGroup } = c;
        const res = await fetchQuotedMedia(sock, chatId, message);

        if (res.error === 'noquote') return c.reply(box('🥺 ᴠɪᴇᴡ ᴏɴᴄᴇ', ['Reply to a view-once photo/video/voice note with *.vv*']));
        if (res.error === 'nomedia') return c.reply(box('❌ ᴠɪᴇᴡ ᴏɴᴄᴇ', ['That message has no photo, video or voice note']));
        if (res.error)
            return c.reply(
                box('⚠️ ᴠɪᴇᴡ ᴏɴᴄᴇ', [
                    'Media expired or was opened before the bot saw it',
                    'The bot must be online when it arrives — ask them to resend',
                ])
            );

        const icon = res.type === 'image' ? '🖼️' : res.type === 'video' ? '🎥' : '🎙️';
        const cap = res.node?.caption ? `${icon} ${res.node.caption}` : icon;
        const dest = isGroup ? clean(message.key.participant || senderId) : chatId;

        await sock.sendMessage(dest, buildPayload(res, cap));
        if (dest !== chatId) await c.reply(box('✅ ᴠɪᴇᴡ ᴏɴᴄᴇ', ['Sent to your DM']));
    },
};
