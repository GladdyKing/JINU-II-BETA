const isAdmin = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'demote', category: 'Admin', use: '.demote @user', admin: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.demoteCommand(sock, chatId, mentioned, message);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function demoteCommand(sock, chatId, mentionedJids, message) {
    try {
        if (!chatId.endsWith('@g.us')) {
            await sock.sendMessage(chatId, {
                text: `🚫 Group only

This command can only be used in groups!

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const adminStatus = await isAdmin(sock, chatId, message.key.participant || message.key.remoteJid);

        if (!adminStatus.isBotAdmin) {
            await sock.sendMessage(chatId, {
                text: `❌ Bot not admin

Please make the bot an admin first.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        if (!adminStatus.isSenderAdmin) {
            await sock.sendMessage(chatId, {
                text: `🚫 Access denied

Only *group admins* can use *.demote*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        let userToDemote = [];

        if (mentionedJids && mentionedJids.length > 0) {
            userToDemote = mentionedJids;
        } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
            userToDemote = [message.message.extendedTextMessage.contextInfo.participant];
        }

        if (userToDemote.length === 0) {
            await sock.sendMessage(chatId, {
                text: `⚠️ Missing target

Please *mention* or *reply* to a user to demote.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        await new Promise((resolve) => setTimeout(resolve, 1000));
        await sock.groupParticipantsUpdate(chatId, userToDemote, 'demote');

        const usernames = await Promise.all(userToDemote.map((jid) => `@${jid.split('@')[0]}`));
        const demotedBy = message.key.participant ? `@${message.key.participant.split('@')[0]}` : `@${message.key.remoteJid.split('@')[0]}`;

        const demotionMessage = `🧨 Demotion executed

👤 Demoted user${userToDemote.length > 1 ? 's' : ''}:
${usernames.map((name) => `  • ${name}`).join('\n')}

👑 Demoted by: ${demotedBy}
📅 Date: ${new Date().toLocaleString()}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(chatId, {
            text: demotionMessage,
            mentions: [...userToDemote, message.key.participant || message.key.remoteJid],
            ...channelInfo,
        });
    } catch (error) {
        console.error('❌ Error in demote command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to demote user(s).
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

async function handleDemotionEvent(sock, groupId, participants, author) {
    try {
        if (!groupId || !participants) return;

        await new Promise((resolve) => setTimeout(resolve, 1000));

        const demotedUsernames = await Promise.all(participants.map((jid) => `@${jid.split('@')[0]}`));
        let demotedBy = 'System';
        let mentionList = [...participants];

        if (author && author.length > 0) {
            demotedBy = `@${author.split('@')[0]}`;
            mentionList.push(author);
        }

        const demotionMessage = `🧨 Demotion event

👤 Demoted user${participants.length > 1 ? 's' : ''}:
${demotedUsernames.map((name) => `  • ${name}`).join('\n')}

👑 Demoted by: ${demotedBy}
📅 Date: ${new Date().toLocaleString()}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(groupId, { text: demotionMessage, mentions: mentionList, ...channelInfo });
    } catch (error) {
        console.error('❌ Error handling demotion event:', error);
        if (error.data === 429) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
        }
    }
}

const _m = { demoteCommand, handleDemotionEvent };

module.exports = Object.assign({}, { handleDemotionEvent: _m.handleDemotionEvent });
