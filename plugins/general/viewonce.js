const { fetchQuotedMedia, sendReveal, getContext, dmTarget } = require('../../lib/viewOnce');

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

        let where = 'Private chat';
        if (isGroup) {
            try {
                where = `${(await sock.groupMetadata(chatId)).subject}`;
            } catch {
                where = 'Group';
            }
        }

        const dest = dmTarget(sock);
        await sendReveal(sock, dest, res, { from, where });
        if (dest !== chatId) await c.card('✅', 'View once', ['Sent to your linked-session DM']);
    },
};
