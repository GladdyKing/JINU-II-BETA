const settings = require('../../settings');
const { addSudo, removeSudo, getSudoList } = require('../../lib/index');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'sudo', category: 'Owner', use: '.sudo add|del|list @user', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

function extractMentionedJid(message) {
    const mentioned = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length > 0) return mentioned[0];
    const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
    const match = text.match(/\b(\d{7,15})\b/);
    if (match) return match[1] + '@s.whatsapp.net';
    return null;
}

async function sudoCommand(sock, chatId, message) {
    const senderJid = message.key.participant || message.key.remoteJid;
    const ownerJid = settings.ownerNumber + '@s.whatsapp.net';
    const isOwner = message.key.fromMe || senderJid === ownerJid;

    const rawText = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
    const args = rawText.trim().split(' ').slice(1);
    const sub = (args[0] || '').toLowerCase();

    if (!sub || !['add', 'del', 'remove', 'list'].includes(sub)) {
        await sock.sendMessage(chatId, {
            text: `⚙️ Sudo control

*.sudo add <@user|number>*
*.sudo del <@user|number>*
*.sudo list*

_🔐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    if (sub === 'list') {
        const list = await getSudoList();
        if (list.length === 0) {
            await sock.sendMessage(chatId, {
                text: `📋 Sudo list

No sudo users set.

_🔐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const text = list.map((j, i) => `${i + 1}. ${j}`).join('\n');
        await sock.sendMessage(chatId, {
            text: `📋 Sudo users
${text}
_🔐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    if (!isOwner) {
        await sock.sendMessage(chatId, {
            text: `❌ Access denied

Only *owner* can add/remove sudo users.
  Use *.sudo list* to view current status.

_🔐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    const targetJid = extractMentionedJid(message);
    if (!targetJid) {
        await sock.sendMessage(chatId, {
            text: `⚠️ Missing target

Please *mention* a user or provide a number.

_🔐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    if (sub === 'add') {
        const ok = await addSudo(targetJid);
        await sock.sendMessage(chatId, {
            text: ok ? `✅ *Added sudo:* @${targetJid.split('@')[0]}` : `❌ Failed to add sudo: @${targetJid.split('@')[0]}`,
            mentions: [targetJid],
            ...channelInfo,
        });
        return;
    }

    if (sub === 'del' || sub === 'remove') {
        if (targetJid === ownerJid) {
            await sock.sendMessage(chatId, {
                text: `⚠️ Protected user

The *owner* cannot be removed from sudo.

_🔐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const ok = await removeSudo(targetJid);
        await sock.sendMessage(chatId, {
            text: ok
                ? `✅ Sudo removed\n\n@${targetJid.split('@')[0]} has been removed from sudo.`
                : `❌ Remove failed\n\nCould not remove @${targetJid.split('@')[0]} from sudo.`,
            mentions: [targetJid],
            ...channelInfo,
        });
        return;
    }
}

const _m = sudoCommand;
