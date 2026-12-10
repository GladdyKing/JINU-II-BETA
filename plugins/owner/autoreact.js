const { handleAreactCommand } = require('../../lib/reactions');
const { Gladdy } = require('../../lib/command');

Gladdy(
    {
        pattern: 'autoreact',
        alias: ['areact', 'autoreaction'],
        category: 'Owner',
        desc: 'Turn automatic reactions on or off',
        use: '.autoreact <on/off>',
        owner: true,
        filename: __filename,
    },
    async (_sock, _message, ctx) => {
        await handleAreactCommand(ctx.sock, ctx.chatId, ctx.message, ctx.isOwner);
    }
);
