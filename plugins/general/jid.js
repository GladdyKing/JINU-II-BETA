const { Gladdy } = require('../../lib/command');

Gladdy(
    {
        pattern: 'jid',
        alias: ['cjid', 'channeljid'],
        category: 'General',
        desc: 'Show a chat JID, or a channel JID from its link',
        use: '.jid [channel link]',
        filename: __filename,
    },
    async (_sock, _message, ctx) => {
        const input = ctx.args || ctx.quotedText || '';
        const code = input.match(/whatsapp\.com\/channel\/([\w-]+)/i)?.[1];
        if (!code) {
            if (ctx.args) return ctx.reply('❌ Send a link like https://whatsapp.com/channel/xxxx');
            return ctx.reply(`✅ ${ctx.isGroup ? 'Group' : 'Chat'} JID: ${ctx.chatId}`);
        }
        try {
            const info = await ctx.sock.newsletterMetadata('invite', code);
            if (!info?.id) return ctx.reply('❌ Channel not found.');
            const name = info.name || info.thread_metadata?.name?.text || 'Unknown';
            return ctx.reply(`╭─〔 📢 CHANNEL JID 〕\n│ 🏷️ Name: ${name}\n│ 🆔 ${info.id}\n╰───────────`);
        } catch (e) {
            return ctx.reply(`❌ Could not fetch channel: ${e.message}`);
        }
    }
);
