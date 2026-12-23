const { fetchQuotedMedia, buildPayload, getContext, dmTarget } = require('../../lib/viewOnce');

const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];

module.exports = {
    name: 'vv',
    aliases: ['vv2', 'viewonce', 'view', 'open'],
    category: 'Owner',
    desc: 'Unlock a view-once photo, video, voice note or text (sent to your DM)',
    usage: '.vv (reply to a view-once)',
    owner: true,

    async run(c) {
        const { sock, chatId, message, senderId } = c;
        const res = await fetchQuotedMedia(sock, chatId, message);

        if (res.error === 'noquote') return c.card('🥺', 'View once', ['Reply to a view-once photo, video, voice note or text with *.vv*']);
        if (res.error === 'nomedia') return c.card('❌', 'View once', ['That message is not a view-once (no photo, video, voice note or text found).']);
        if (res.error === 'nokey')
            return c.card('⚠️', 'View once', [
                'WhatsApp did not send this media to the bot — it is linked as a web device.',
                'Restart the bot so it re-announces itself as Android, then try again on a NEW view-once. Old ones cannot be recovered.',
            ]);
        if (res.error)
            return c.card('⚠️', 'View once', [
                'Media expired or was opened before the bot saw it.',
                'The bot must be online when it arrives — ask them to resend.',
            ]);

        const quotedCtx = getContext(message);
        const from = quotedCtx?.participant || quotedCtx?.remoteJid;
        const who = from ? `\n👤 From: @${num(from)}` : '';
        const mentions = from ? [from] : [];

        const icon = { image: '🖼️', video: '🎥', audio: '🎙️', text: '💬' }[res.type] || '👁️';
        const caption = res.type === 'text' ? `${icon} *View-once text*${who}` : `${icon}${res.node?.caption ? ` ${res.node.caption}` : ''}${who}`;

        const dest = dmTarget(sock, message, senderId);
        await sock.sendMessage(dest, { ...buildPayload(res, caption), mentions });
        if (res.type === 'audio') await sock.sendMessage(dest, { text: caption, mentions }); // voice notes cannot carry a caption
        if (dest !== chatId) await c.card('✅', 'View once', ['Sent to your DM']);
    },
};
