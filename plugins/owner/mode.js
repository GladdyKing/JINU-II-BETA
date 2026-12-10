const fs = require('fs');
const { Gladdy } = require('../../lib/command');

Gladdy(
    {
        pattern: 'mode',
        category: 'Owner',
        desc: 'Switch the bot between public and private',
        use: '.mode <public/private>',
        owner: true,
        filename: __filename,
    },
    async (_sock, _message, ctx) => {
        const file = './data/messageCount.json';
        let data;
        try {
            data = JSON.parse(fs.readFileSync(file));
        } catch (error) {
            console.error('Error reading access mode:', error);
            return ctx.card('⚠️', 'Error', ['Failed to read bot mode status.']);
        }

        const action = ctx.argv[0]?.toLowerCase();
        if (!action) {
            return ctx.card('⚙️', 'Mode status', [
                `🤖 *Current mode:* ${data.isPublic ? 'public' : 'private'}`,
                '',
                '🔧 *Usage:* .mode public / private',
            ]);
        }
        if (action !== 'public' && action !== 'private') {
            return ctx.card('⚙️', 'Mode command', [
                '🔧 *Usage:* .mode public / private',
                '',
                '🌐 *public* – everyone can use the bot',
                '🔐 *private* – only the owner can use the bot',
            ]);
        }

        try {
            data.isPublic = action === 'public';
            fs.writeFileSync(file, JSON.stringify(data, null, 2));
            await ctx.panel('✅', 'Mode updated', [`Bot is now in *${action}* mode`]);
        } catch (error) {
            console.error('Error updating access mode:', error);
            await ctx.card('⚠️', 'Error', ['Failed to update bot access mode.']);
        }
    }
);
