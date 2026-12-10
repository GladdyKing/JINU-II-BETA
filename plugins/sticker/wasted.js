const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'wasted', alias: ['waste'], category: 'Fun', use: '.wasted @user', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function wastedCommand(sock, chatId, message) {
    let userToWaste;

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
        userToWaste = message.message.extendedTextMessage.contextInfo.mentionedJid[0];
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToWaste = message.message.extendedTextMessage.contextInfo.participant;
    }

    if (!userToWaste) {
        await sock.sendMessage(chatId, {
            text: `⚠️ Missing target

Please *mention* someone or *reply* to their message.
I need a soul to waste! 💀

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    try {
        let profilePic;
        try {
            profilePic = await sock.profilePictureUrl(userToWaste, 'image');
        } catch {
            profilePic = 'https://i.imgur.com/2wzGhpF.jpeg';
        }

        const wastedResponse = await axios.get(
            `https://some-random-api.com/canvas/overlay/wasted?avatar=${encodeURIComponent(profilePic)}`,
            { responseType: 'arraybuffer' }
        );

        await sock.sendMessage(chatId, {
            image: Buffer.from(wastedResponse.data),
            caption: `⚰️ Wasted moment

👤 Target: @${userToWaste.split('@')[0]}
📍 Status: *WASTED* 💀

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            mentions: [userToWaste],
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in wasted command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Failure

Couldn't generate wasted image.
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = wastedCommand;
