const fs = require('fs');
const path = require('path');
const isAdmin = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'warn', category: 'Admin', use: '.warn @user', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, senderId, mentioned, message);
});

const databaseDir = path.join(process.cwd(), 'data');
const warningsPath = path.join(databaseDir, 'warnings.json');

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

function initializeWarningsFile() {
    if (!fs.existsSync(databaseDir)) fs.mkdirSync(databaseDir, { recursive: true });
    if (!fs.existsSync(warningsPath)) fs.writeFileSync(warningsPath, JSON.stringify({}), 'utf8');
}

async function warnCommand(sock, chatId, senderId, mentionedJids, message) {
    try {
        initializeWarningsFile();

        if (!chatId.endsWith('@g.us')) {
            await sock.sendMessage(chatId, {
                text: `❌ Not a group

This command can only be used in groups.
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);

        if (!isBotAdmin) {
            await sock.sendMessage(chatId, {
                text: `❌ Bot not admin

Please make me an admin to use *.warn*
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        if (!isSenderAdmin) {
            await sock.sendMessage(chatId, {
                text: `❌ Access denied

Only group admins can warn members.
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        let userToWarn = mentionedJids?.[0] || message.message?.extendedTextMessage?.contextInfo?.participant;

        if (!userToWarn) {
            await sock.sendMessage(chatId, {
                text: `⚠️ Missing target

Please *mention* a user or *reply* to their message.
`,
                quoted: message,
                ...channelInfo,
            });
            return;
        }

        await new Promise((res) => setTimeout(res, 1000));

        let warnings = {};
        try {
            warnings = JSON.parse(fs.readFileSync(warningsPath, 'utf8'));
        } catch {
            warnings = {};
        }

        if (!warnings[chatId]) warnings[chatId] = {};
        if (!warnings[chatId][userToWarn]) warnings[chatId][userToWarn] = 0;

        warnings[chatId][userToWarn]++;
        fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));

        const count = warnings[chatId][userToWarn];
        const warningMessage = `⚠️ Warning alert

👤 *User:* @${userToWarn.split('@')[0]}
⚠️ *Warnings:* ${count}/3
👑 *By:* @${senderId.split('@')[0]}
📅 *Date:* ${new Date().toLocaleString()}
`;

        await sock.sendMessage(chatId, { text: warningMessage, mentions: [userToWarn, senderId], quoted: message, ...channelInfo });

        if (count >= 3) {
            await new Promise((res) => setTimeout(res, 1000));
            await sock.groupParticipantsUpdate(chatId, [userToWarn], 'remove');
            delete warnings[chatId][userToWarn];
            fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));

            const kickMessage = `🚫 Auto-kick

@${userToWarn.split('@')[0]} received 3 warnings.
User has been removed from the group.
`;

            await sock.sendMessage(chatId, { text: kickMessage, mentions: [userToWarn], quoted: message, ...channelInfo });
        }
    } catch (error) {
        console.error('Error in warn command:', error);
        await sock.sendMessage(chatId, {
            text: `❌ Error occurred

Failed to process warning. try again.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

const _m = warnCommand;
