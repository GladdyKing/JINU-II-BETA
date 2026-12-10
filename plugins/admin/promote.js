const { isAdmin } = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'promote', category: 'Admin', use: '.promote @user', admin: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.promoteCommand(sock, chatId, mentioned, message);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return '🌅 Good morning';
    if (hour < 18) return '🌞 Good afternoon';
    return '🌙 Good evening';
}

async function promoteCommand(sock, chatId, mentionedJids, message) {
    let userToPromote = [];

    if (mentionedJids && mentionedJids.length > 0) {
        userToPromote = mentionedJids;
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToPromote = [message.message.extendedTextMessage.contextInfo.participant];
    }

    if (userToPromote.length === 0) {
        await sock.sendMessage(chatId, {
            text: `⚠️ Missing target

Please *mention* or *reply* to a user to promote.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    try {
        await sock.groupParticipantsUpdate(chatId, userToPromote, 'promote');

        const metadata = await sock.groupMetadata(chatId);
        const groupName = metadata.subject;
        const memberCount = metadata.participants.length;
        const greeting = getGreeting();

        const usernames = await Promise.all(userToPromote.map((jid) => `👤 @${jid.split('@')[0]}`));

        const promoterJid = sock.user.id;

        const promotionMessage = `👑 Group promotion

${greeting}, team!
🏷️ Group: ${groupName}
👥 Members: ${memberCount}

🎉 Promoted user${userToPromote.length > 1 ? 's' : ''}:
${usernames.map((name) => `  • ${name}`).join('\n')}

🧑‍💼 Promoted by: @${promoterJid.split('@')[0]}
📅 Date: ${new Date().toLocaleString()}
_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(chatId, { text: promotionMessage, mentions: [...userToPromote, promoterJid], ...channelInfo });
    } catch (error) {
        console.error('❌ Error in promote command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error

Failed to promote user(s).
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

async function handlePromotionEvent(sock, groupId, participants, author) {
    try {
        const metadata = await sock.groupMetadata(groupId);
        const groupName = metadata.subject;
        const memberCount = metadata.participants.length;
        const greeting = getGreeting();

        const promotedUsernames = await Promise.all(participants.map((jid) => `👤 @${jid.split('@')[0]}`));

        let promotedBy = 'System';
        let mentionList = [...participants];

        if (author && author.length > 0) {
            const authorJid = author;
            promotedBy = `🧑‍💼 @${authorJid.split('@')[0]}`;
            mentionList.push(authorJid);
        }

        const promotionMessage = `👑 Group promotion

${greeting}, team!
🏷️ Group: ${groupName}
👥 Members: ${memberCount}

🎉 Promoted user${participants.length > 1 ? 's' : ''}:
${promotedUsernames.map((name) => `  • ${name}`).join('\n')}

🧑‍💼 Promoted by: ${promotedBy}
📅 Date: ${new Date().toLocaleString()}
_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(groupId, { text: promotionMessage, mentions: mentionList, ...channelInfo });
    } catch (error) {
        console.error('❌ Error handling promotion event:', error);
    }
}

const _m = { promoteCommand, handlePromotionEvent };

module.exports = Object.assign({}, { handlePromotionEvent: _m.handlePromotionEvent });
