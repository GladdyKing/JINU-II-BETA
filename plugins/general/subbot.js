const { Gladdy } = require('../../lib/command');
const subbot = require('../../lib/subbot');

const ownNumber = (ctx) =>
    [ctx.message.key.senderPn, ctx.message.key.remoteJidAlt, ctx.senderId, ctx.chatId]
        .find((j) => j?.endsWith('@s.whatsapp.net'))
        ?.split('@')[0]
        .split(':')[0];

Gladdy({ pattern: 'subbot', category: 'General', use: '.subbot', filename: __filename }, async (_sock, _message, ctx) => {
    if (ctx.isGroup) return ctx.reply('📩 DM me .subbot from the number you want to link.');
    const parts = ctx.args.toLowerCase().split(/\s+/).filter(Boolean);
    const given = parts.map((p) => p.replace(/\D/g, '')).find((d) => d.length >= 8);
    if (ctx.fromMe && !(ctx.isOwner && given))
        return ctx.reply('📩 DM me .subbot from the number you want to link, or send *.subbot <number>* from the bot account.');
    const num = (ctx.isOwner && given) || ownNumber(ctx);
    if (!num) return ctx.reply('❌ I could not read your phone number.');
    await subbot.pair(num, async (code) => {
        await ctx.reply(
            '🔗 *Pairing code incoming*\n\nWhatsApp > Linked devices > Link a device > Link with phone number.\nThe code expires in 3 minutes.'
        );
        await ctx.send({ text: String(code) }, { quoted: undefined });
    });
});

Gladdy({ pattern: 'stopsubbot', category: 'General', use: '.stopsubbot', filename: __filename }, async (_sock, _message, ctx) => {
    const num = ctx.isOwner && ctx.args ? ctx.args.replace(/\D/g, '') : ownNumber(ctx);
    if (!num) return ctx.reply('❌ No number found.');
    await subbot.remove(num);
    await ctx.reply('🗑️ Sub-bot unlinked and its session deleted.');
});

Gladdy(
    {
        pattern: 'subbots',
        alias: ['listsubbots', 'allsubbots'],
        category: 'Owner',
        owner: true,
        desc: 'See all linked sub-bots',
        use: '.subbots',
        filename: __filename,
    },
    async (_sock, _message, ctx) => {
        const rows = await subbot.listAll();
        const icon = { online: '🟢', connecting: '🟡', reconnecting: '🟠', pairing: '🔗', offline: '🔴' };
        const ago = (t) => {
            if (!t) return '';
            const m = Math.floor((Date.now() - t) / 60000);
            return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d`;
        };
        const lines = rows.map(
            (r, i) => `${i + 1}. ${icon[r.status] || '⚪'} wa.me/${r.num} - ${r.status}${r.since ? ` (${ago(r.since)})` : ''}`
        );
        await ctx.reply(
            `🤖 *Sub-bots (${rows.length}/${subbot.max})*\n\n${lines.join('\n') || 'None linked yet'}\n\n_Remove one: .stopsubbot <number>_`
        );
    }
);
