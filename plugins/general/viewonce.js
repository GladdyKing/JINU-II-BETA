const { fetchQuotedMedia, buildPayload, getContext, dmTarget } = require('../../lib/viewOnce');

const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];

const KIND = { image: ['🖼️', 'Photo'], video: ['🎥', 'Video'], audio: ['🎙️', 'Voice note'], text: ['💬', 'Text'] };

module.exports = {
    name: 'vv',
    aliases: ['vv2', 'viewonce', 'view', 'open'],
    category: 'Owner',
    desc: 'Unlock a view-once photo, video, voice note or text and send it to the owner DM',
    usage: '.vv (reply to a view-once)',
    owner: true,

    async run(c) {
        const { sock, chatId, message, senderId, isGroup } = c;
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

        const q = getContext(message);
        const from = q?.participant || q?.remoteJid;
        const mentions = from ? [from] : [];
        const [icon, kind] = KIND[res.type] || ['👁️', 'Media'];

        let where = 'Private chat';
        if (isGroup) {
            try {
                where = `${(await sock.groupMetadata(chatId)).subject}`;
            } catch {
                where = 'Group';
            }
        }
        const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: process.env.TZ || 'Africa/Nairobi' });
        const info =
            `🔓 *View-once unlocked*\n\n` +
            `${icon} Type: ${kind}\n` +
            (from ? `👤 From: @${num(from)}\n` : '') +
            `📍 Chat: ${where}\n` +
            `🕘 ${time}`;

        const dest = dmTarget(sock, message, senderId);
        if (res.type === 'text') {
            await sock.sendMessage(dest, { ...buildPayload(res, info), mentions });
        } else {
            // 1) details card, 2) the clean media itself (only its original caption, nothing added)
            await sock.sendMessage(dest, { text: info, mentions });
            await sock.sendMessage(dest, buildPayload(res, res.node?.caption || ''));
        }
        if (dest !== chatId) await c.card('✅', 'View once', ['Sent to the owner DM']);
    },
};
