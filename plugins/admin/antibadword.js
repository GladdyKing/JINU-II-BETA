const { handleAntiBadwordCommand } = require('../../lib/antibadword');
const isAdminHelper = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'antibadword', category: 'Admin', use: '.antibadword', group: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message, senderId, ctx.isSenderAdmin);
    }
);

async function antibadwordCommand(sock, chatId, message, senderId, isSenderAdmin) {
    try {
        if (!isSenderAdmin) {
            await sock.sendMessage(chatId, { text: '⚠️ Admin only!\n👮‍♂️ This command is for admins only!' });
            return;
        }

        const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const match = text.split(' ').slice(1).join(' ');

        await handleAntiBadwordCommand(sock, chatId, message, match);
    } catch (error) {
        console.error('Error in antibadword command:', error);
        await sock.sendMessage(chatId, { text: '⚠️ Error\n🤖 Error processing antibadword command!' });
    }
}

const _m = antibadwordCommand;
