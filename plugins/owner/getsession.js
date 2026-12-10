const sessionId = require('../../lib/sessionId');

module.exports = {
    name: 'getsession',
    aliases: ['sessionid'],
    category: 'Owner',
    desc: 'Send the bot SESSION_ID to the owner (private chat only)',
    usage: '.getsession',
    owner: true,
    async run(ctx) {
        if (ctx.isGroup) return ctx.reply('Use this command in a private chat. The session ID gives full access to the account.');
        const id = sessionId.encode();
        if (!id) return ctx.reply('No session found yet.');
        await ctx.reply(id);
        await ctx.reply('Set this as the SESSION_ID variable on your host. Never share it.');
    },
};
