const edits = require('../../lib/edits');
const { fetchQuotedMedia, buildPayload, getContext, dmTarget } = require('../../lib/viewOnce');

const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];

module.exports = {
    name: 'vvt',
    aliases: ['edits', 'edited', 'editlog', 'viewedit', 'ed'],
    category: 'Owner',
    desc: 'Reveal text: the original + every edit of an edited message, or a view-once text (sent to your DM)',
    usage: '.vvt (reply to an edited message or a view-once text) — or .vvt alone for the latest edits in this chat',
    owner: true,

    async run(c) {
        const { sock, chatId, message, senderId } = c;
        const ctx = getContext(message);
        const dest = dmTarget(sock, message, senderId);
        const mentions = [];

        let body;
        if (ctx?.stanzaId) {
            const h = edits.get(ctx.stanzaId);
            if (h) body = `✏️ *Edit history*\n\n${edits.format(h, mentions)}`;
            else {
                // not an edited message: maybe it is a view-once text
                const res = await fetchQuotedMedia(sock, chatId, message);
                if (res.type === 'text') {
                    const from = ctx.participant || ctx.remoteJid;
                    if (from) mentions.push(from);
                    body = buildPayload(res, `💬 *View-once text*${from ? `\n👤 From: @${num(from)}` : ''}`).text;
                } else {
                    return c.card('🔎', 'Reveal text', [
                        'Nothing to reveal: that message was not edited (while the bot was online) and is not a view-once text.',
                        'Edits are only tracked for text and captions.',
                    ]);
                }
            }
        } else {
            const list = edits.recent(chatId, 5);
            if (!list.length) return c.card('🔎', 'Reveal text', ['No edited messages seen in this chat yet.', 'Reply to an edited message or a view-once text with *.vvt*.']);
            body = `✏️ *Latest edits in this chat* (${list.length})\n\n${list.map((h) => edits.format(h, mentions)).join('\n\n──────────\n\n')}`;
        }

        await sock.sendMessage(dest, { text: body, mentions });
        if (dest !== chatId) await c.card('✅', 'Reveal text', ['Sent to the owner DM']);
    },
};
