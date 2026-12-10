const fs = require('fs');
const isOwnerOrSudo = require('../../lib/isOwner');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'settings', category: 'Owner', use: '.settings', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

function readJsonSafe(path, fallback) {
    try {
        const txt = fs.readFileSync(path, 'utf8');
        return JSON.parse(txt);
    } catch (_) {
        return fallback;
    }
}

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function settingsCommand(sock, chatId, message) {
    try {
        const senderId = message.key.participant || message.key.remoteJid;
        const isOwner = await isOwnerOrSudo(senderId, sock, chatId);

        if (!message.key.fromMe && !isOwner) {
            await sock.sendMessage(
                chatId,
                {
                    text: `🔒 *Access denied*

Only the bot owner can use this command.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        const isGroup = chatId.endsWith('@g.us');
        const dataDir = './data';

        const mode = readJsonSafe(`${dataDir}/messageCount.json`, { isPublic: true });
        const autoStatus = readJsonSafe(`${dataDir}/autoStatus.json`, { enabled: false });
        const autoread = readJsonSafe(`${dataDir}/autoread.json`, { enabled: false });
        const autotyping = readJsonSafe(`${dataDir}/autotyping.json`, { enabled: false });
        const pmblocker = readJsonSafe(`${dataDir}/pmblocker.json`, { enabled: false });
        const anticall = readJsonSafe(`${dataDir}/anticall.json`, { enabled: false });
        const userGroupData = readJsonSafe(`${dataDir}/userGroupData.json`, {
            antilink: {},
            antibadword: {},
            welcome: {},
            goodbye: {},
            chatbot: {},
            antitag: {},
        });
        const autoReaction = Boolean(userGroupData.autoReaction);

        const groupId = isGroup ? chatId : null;
        const antilinkOn = groupId ? Boolean(userGroupData.antilink?.[groupId]) : false;
        const antibadwordOn = groupId ? Boolean(userGroupData.antibadword?.[groupId]) : false;
        const welcomeOn = groupId ? Boolean(userGroupData.welcome?.[groupId]) : false;
        const goodbyeOn = groupId ? Boolean(userGroupData.goodbye?.[groupId]) : false;
        const chatbotOn = groupId ? Boolean(userGroupData.chatbot?.[groupId]) : false;
        const antitagCfg = groupId ? userGroupData.antitag?.[groupId] : null;

        const lines = [];
        lines.push('⚙️ *Bot settings panel*');
        lines.push('');
        lines.push(`🌐 Mode: *${mode.isPublic ? 'Public' : 'Private'}*`);
        lines.push(`📝 Auto status: *${autoStatus.enabled ? 'ON' : 'OFF'}*`);
        lines.push(`📖 Autoread: *${autoread.enabled ? 'ON' : 'OFF'}*`);
        lines.push(`⌨️ Autotyping: *${autotyping.enabled ? 'ON' : 'OFF'}*`);
        lines.push(`🚫 PM blocker: *${pmblocker.enabled ? 'ON' : 'OFF'}*`);
        lines.push(`📵 Anticall: *${anticall.enabled ? 'ON' : 'OFF'}*`);
        lines.push(`💬 Auto reaction: *${autoReaction ? 'ON' : 'OFF'}*`);

        if (groupId) {
            lines.push('');
            lines.push(`👥 Group: *${groupId}*`);
            lines.push(`🔗 Antilink: *${antilinkOn ? `ON (action: ${userGroupData.antilink[groupId].action || 'delete'})` : 'OFF'}*`);
            lines.push(
                `🧼 Antibadword: *${antibadwordOn ? `ON (action: ${userGroupData.antibadword[groupId].action || 'delete'})` : 'OFF'}*`
            );
            lines.push(`👋 Welcome: *${welcomeOn ? 'ON' : 'OFF'}*`);
            lines.push(`📴 Goodbye: *${goodbyeOn ? 'ON' : 'OFF'}*`);
            lines.push(`🤖 Chatbot: *${chatbotOn ? 'ON' : 'OFF'}*`);
            lines.push(`🚫 Antitag: *${antitagCfg?.enabled ? `ON (action: ${antitagCfg.action || 'delete'})` : 'OFF'}*`);
        } else {
            lines.push('');
            lines.push('ℹ️ Per-group settings apply only inside groups.');
        }

        lines.push('');
        lines.push('_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_');

        await sock.sendMessage(chatId, { text: lines.join('\n'), ...channelInfo }, { quoted: message });
    } catch (error) {
        console.error('Error in settings command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ *Error occurred*

Failed to read settings files.
Please try again later.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = settingsCommand;
