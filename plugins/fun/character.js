const axios = require('axios');
const { channelInfo } = require('../../lib/messageConfig');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'character', category: 'Fun', use: '.character @user', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

async function characterCommand(sock, chatId, message) {
    let userToAnalyze;

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
        userToAnalyze = message.message.extendedTextMessage.contextInfo.mentionedJid[0];
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToAnalyze = message.message.extendedTextMessage.contextInfo.participant;
    }

    if (!userToAnalyze) {
        const menu = `⚠️ Missing target

Please *mention* someone or *reply* to their message.
I need a user to analyze! 🔍

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { text: menu, ...channelInfo });
        return;
    }

    try {
        let profilePic;
        try {
            profilePic = await sock.profilePictureUrl(userToAnalyze, 'image');
        } catch {
            profilePic = 'https://i.imgur.com/2wzGhpF.jpeg';
        }

        const traits = [
            'Intelligent',
            'Creative',
            'Determined',
            'Ambitious',
            'Caring',
            'Charismatic',
            'Confident',
            'Empathetic',
            'Energetic',
            'Friendly',
            'Generous',
            'Honest',
            'Humorous',
            'Imaginative',
            'Independent',
            'Intuitive',
            'Kind',
            'Logical',
            'Loyal',
            'Optimistic',
            'Passionate',
            'Patient',
            'Persistent',
            'Reliable',
            'Resourceful',
            'Sincere',
            'Thoughtful',
            'Understanding',
            'Versatile',
            'Wise',
        ];

        const numTraits = Math.floor(Math.random() * 3) + 3;
        const selectedTraits = [];
        while (selectedTraits.length < numTraits) {
            const trait = traits[Math.floor(Math.random() * traits.length)];
            if (!selectedTraits.includes(trait)) selectedTraits.push(trait);
        }

        const traitPercentages = selectedTraits.map((trait) => {
            const percentage = Math.floor(Math.random() * 41) + 60;
            return `${trait}: ${percentage}%`;
        });

        const overall = Math.floor(Math.random() * 21) + 80;

        const analysis = `🔮 Character analysis 🔮

👤 User: @${userToAnalyze.split('@')[0]}

✨ Key traits:
${traitPercentages.join('\n')}

🎯 Overall rating: ${overall}%

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_

*Note: This is a fun analysis and should not be taken seriously!*`;

        await sock.sendMessage(chatId, { image: { url: profilePic }, caption: analysis, mentions: [userToAnalyze], ...channelInfo });
    } catch (error) {
        console.error('❌ Error in character command:', error);
        const menu = `⚠️ Error

Failed to analyze character.
Try again later! 😔

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { text: menu, ...channelInfo });
    }
}

const _m = characterCommand;
