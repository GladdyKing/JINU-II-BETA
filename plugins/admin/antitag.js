const { setAntitag, getAntitag, removeAntitag } = require('../../lib/index');
const isAdmin = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'antitag', category: 'Admin', use: '.antitag <on/off>', group: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.handleAntitagCommand(sock, chatId, userMessage, senderId, ctx.isSenderAdmin, message);
    }
);

async function handleAntitagCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message) {
    try {
        if (!isSenderAdmin) {
            await sock.sendMessage(chatId, { text: '```For Group Admins Only!```' }, { quoted: message });
            return;
        }

        const prefix = '.';
        const args = userMessage.slice(9).toLowerCase().trim().split(' ');
        const action = args[0];

        if (!action) {
            const usage = `\`\`\`ANTITAG SETUP\n\n${prefix}antitag on\n${prefix}antitag set delete | kick\n${prefix}antitag off\n\`\`\``;
            await sock.sendMessage(chatId, { text: usage }, { quoted: message });
            return;
        }

        switch (action) {
            case 'on':
                const existingConfig = await getAntitag(chatId, 'on');
                if (existingConfig?.enabled) {
                    await sock.sendMessage(chatId, { text: '*_Antitag is already on_*' }, { quoted: message });
                    return;
                }
                const result = await setAntitag(chatId, 'on', 'delete');
                await sock.sendMessage(
                    chatId,
                    { text: result ? '*_Antitag has been turned ON_*' : '*_Failed to turn on Antitag_*' },
                    { quoted: message }
                );
                break;

            case 'off':
                await removeAntitag(chatId, 'on');
                await sock.sendMessage(chatId, { text: '*_Antitag has been turned OFF_*' }, { quoted: message });
                break;

            case 'set':
                if (args.length < 2) {
                    await sock.sendMessage(
                        chatId,
                        { text: `*_Please specify an action: ${prefix}antitag set delete | kick_*` },
                        { quoted: message }
                    );
                    return;
                }
                const setAction = args[1];
                if (!['delete', 'kick'].includes(setAction)) {
                    await sock.sendMessage(chatId, { text: '*_Invalid action. Choose delete or kick._*' }, { quoted: message });
                    return;
                }
                const setResult = await setAntitag(chatId, 'on', setAction);
                await sock.sendMessage(
                    chatId,
                    { text: setResult ? `*_Antitag action set to ${setAction}_*` : '*_Failed to set Antitag action_*' },
                    { quoted: message }
                );
                break;

            case 'get':
                const status = await getAntitag(chatId, 'on');
                const actionConfig = await getAntitag(chatId, 'on');
                await sock.sendMessage(
                    chatId,
                    {
                        text: `*_Antitag Configuration:_*\nStatus: ${status ? 'ON' : 'OFF'}\nAction: ${actionConfig ? actionConfig.action : 'Not set'}`,
                    },
                    { quoted: message }
                );
                break;

            default:
                await sock.sendMessage(chatId, { text: `*_Use ${prefix}antitag for usage._*` }, { quoted: message });
        }
    } catch (error) {
        console.error('Error in antitag command:', error);
        await sock.sendMessage(chatId, { text: '*_Error processing antitag command_*' }, { quoted: message });
    }
}

async function handleTagDetection(sock, chatId, message, senderId) {
    try {
        const antitagSetting = await getAntitag(chatId, 'on');
        if (!antitagSetting || !antitagSetting.enabled) return;

        const mentionedJids = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

        const messageText =
            message.message?.conversation ||
            message.message?.extendedTextMessage?.text ||
            message.message?.imageMessage?.caption ||
            message.message?.videoMessage?.caption ||
            '';

        const textMentions = messageText.match(/@[\d+\s\-()~.]+/g) || [];

        const numericMentions = messageText.match(/@\d{10,}/g) || [];

        const allMentions = [...new Set([...mentionedJids, ...textMentions, ...numericMentions])];

        const uniqueNumericMentions = new Set();
        numericMentions.forEach((mention) => {
            const numMatch = mention.match(/@(\d+)/);
            if (numMatch) uniqueNumericMentions.add(numMatch[1]);
        });

        const mentionedJidCount = mentionedJids.length;

        const numericMentionCount = uniqueNumericMentions.size;

        const totalMentions = Math.max(mentionedJidCount, numericMentionCount);

        if (totalMentions >= 3) {
            const groupMetadata = await sock.groupMetadata(chatId);
            const participants = groupMetadata.participants || [];

            const mentionThreshold = Math.ceil(participants.length * 0.5);

            const hasManyNumericMentions =
                numericMentionCount >= 10 || (numericMentionCount >= 5 && numericMentionCount >= mentionThreshold);

            if (totalMentions >= mentionThreshold || hasManyNumericMentions) {
                const action = antitagSetting.action || 'delete';

                if (action === 'delete') {
                    await sock.sendMessage(chatId, {
                        delete: { remoteJid: chatId, fromMe: false, id: message.key.id, participant: senderId },
                    });

                    await sock.sendMessage(chatId, { text: `⚠️ *Tagall Detected!*.` }, { quoted: message });
                } else if (action === 'kick') {
                    await sock.sendMessage(chatId, {
                        delete: { remoteJid: chatId, fromMe: false, id: message.key.id, participant: senderId },
                    });

                    await sock.groupParticipantsUpdate(chatId, [senderId], 'remove');

                    const usernames = [`@${senderId.split('@')[0]}`];
                    await sock.sendMessage(
                        chatId,
                        {
                            text: `🚫 *Antitag Detected!*\n\n${usernames.join(', ')} has been kicked for tagging all members.`,
                            mentions: [senderId],
                        },
                        { quoted: message }
                    );
                }
            }
        }
    } catch (error) {
        console.error('Error in tag detection:', error);
    }
}

const _m = { handleAntitagCommand, handleTagDetection };

module.exports = Object.assign({}, { handleTagDetection: _m.handleTagDetection });
