const { isJidGroup } = require('@whiskeysockets/baileys');
const { getAntilink, incrementWarningCount, resetWarningCount, isSudo } = require('../lib/index');
const isAdmin = require('../lib/isAdmin');
const config = require('../config');

const WARN_COUNT = config.WARN_COUNT || 3;

function containsURL(str) {
    const urlRegex = /(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/[^\s]*)?/i;
    return urlRegex.test(str);
}

async function Antilink(msg, sock) {
    const jid = msg.key.remoteJid;
    if (!isJidGroup(jid)) return;

    const SenderMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
    if (!SenderMessage || typeof SenderMessage !== 'string') return;

    const sender = msg.key.participant;
    if (!sender) return;

    if (!containsURL(SenderMessage.trim())) return;
    const antilinkConfig = await getAntilink(jid, 'on');
    if (!antilinkConfig) return;

    try {
        const { isSenderAdmin } = await isAdmin(sock, jid, sender);
        if (isSenderAdmin) return;
    } catch (_) {}
    const senderIsSudo = await isSudo(sender);
    if (senderIsSudo) return;

    const action = antilinkConfig.action;

    try {
        await sock.sendMessage(jid, { delete: msg.key });

        switch (action) {
            case 'delete':
                await sock.sendMessage(jid, {
                    text: `⚠️ Link detected

@${sender.split('@')[0]} links are not allowed in this group.
  Message has been removed.
`,
                    mentions: [sender],
                });
                break;

            case 'kick':
                await sock.groupParticipantsUpdate(jid, [sender], 'remove');
                await sock.sendMessage(jid, {
                    text: `🚫 User kicked

@${sender.split('@')[0]} has been removed for sending links.
`,
                    mentions: [sender],
                });
                break;

            case 'warn':
                const warningCount = await incrementWarningCount(jid, sender);
                if (warningCount >= WARN_COUNT) {
                    await sock.groupParticipantsUpdate(jid, [sender], 'remove');
                    await resetWarningCount(jid, sender);
                    await sock.sendMessage(jid, {
                        text: `🚫 User removed

@${sender.split('@')[0]} received ${WARN_COUNT} warnings for sending links.
  User has been removed from the group.
`,
                        mentions: [sender],
                    });
                } else {
                    await sock.sendMessage(jid, {
                        text: `⚠️ Warning issued

@${sender.split('@')[0]} warning ${warningCount}/${WARN_COUNT} for sending links.
`,
                        mentions: [sender],
                    });
                }
                break;
        }
    } catch (error) {
        console.error('Error in Antilink:', error);
    }
}

module.exports = { Antilink };
