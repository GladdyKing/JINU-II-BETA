const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'getpp', category: 'General', use: '.getpp', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message, userMessage.split(' ').slice(1));
});

async function getppCommand(sock, chatId, message, args = []) {
    try {
        const isOwner = message.key.fromMe;
        if (!isOwner) {
            await sock.sendMessage(chatId, { text: '😡 Command only for the owner.' });
            return;
        }

        let userToAnalyze;

        if (args && args.length > 0) {
            const raw = args[0].replace(/[^0-9]/g, '');
            if (raw.length < 8 || raw.length > 15) {
                await sock.sendMessage(chatId, { text: '⚠️ Invalid phone number. Example: *.getpp 263771234567*' }, { quoted: message });
                return;
            }
            userToAnalyze = `${raw}@s.whatsapp.net`;
        } else if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
            userToAnalyze = message.message.extendedTextMessage.contextInfo.mentionedJid[0];
        } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
            userToAnalyze = message.message.extendedTextMessage.contextInfo.participant;
        }

        if (!userToAnalyze) {
            await sock.sendMessage(
                chatId,
                {
                    text: 'Please mention someone, reply to their message, or send a phone number (e.g. *.getpp 263771234567*) to get their profile picture!',
                },
                { quoted: message }
            );
            return;
        }

        try {
            let profilePic;
            try {
                profilePic = await sock.profilePictureUrl(userToAnalyze, 'image');
            } catch {
                profilePic = 'https://files.catbox.moe/lvcwnf.jpg';
            }

            await sock.sendMessage(chatId, {
                image: { url: profilePic },
                caption: `The profile picture of @${userToAnalyze.split('@')[0]}`,
                mentions: [userToAnalyze],
            });
        } catch (error) {
            console.error('Error in getpp command:', error);
            await sock.sendMessage(chatId, { text: 'Failed to retrieve profile picture. The user might not have one set.' });
        }
    } catch (error) {
        console.error('Unexpected error in getppCommand:', error);
    }
}

const _m = getppCommand;
