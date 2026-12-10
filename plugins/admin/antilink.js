const { bots } = require('../../lib/antilink');
const { setAntilink, getAntilink, removeAntilink } = require('../../lib/index');
const isAdmin = require('../../lib/isAdmin');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'antilink', category: 'Admin', use: '.antilink', group: true, botAdmin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.handleAntilinkCommand(sock, chatId, userMessage, senderId, ctx.isSenderAdmin, message);
    }
);

async function handleAntilinkCommand(sock, chatId, userMessage, senderId, isSenderAdmin) {
    try {
        if (!isSenderAdmin) {
            await sock.sendMessage(chatId, {
                text: `❌ Access denied

This command is for *group admins only!*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            });
            return;
        }

        const prefix = '.';
        const args = userMessage.slice(9).toLowerCase().trim().split(' ');
        const action = args[0];

        if (!action) {
            await sock.sendMessage(chatId, {
                text: `🔐 Antilink setup

${prefix}antilink on
${prefix}antilink set delete | kick | warn
${prefix}antilink off

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            });
            return;
        }

        switch (action) {
            case 'on':
                const existingConfig = await getAntilink(chatId, 'on');
                if (existingConfig?.enabled) {
                    await sock.sendMessage(chatId, {
                        text: `⚠️ Notice

Antilink is *already on*.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    });
                    return;
                }

                const result = await setAntilink(chatId, 'on', 'delete');
                await sock.sendMessage(chatId, {
                    text: result
                        ? `✅ Success\n\nAntilink has been *turned on*.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`
                        : `❌ Failure\n\nFailed to enable antilink.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                });
                break;

            case 'off':
                await removeAntilink(chatId, 'on');
                await sock.sendMessage(chatId, {
                    text: `✅ Success

Antilink has been *turned off*.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                });
                break;

            case 'set':
                if (args.length < 2) {
                    await sock.sendMessage(chatId, {
                        text: `⚠️ Missing argument

Specify an action:
${prefix}antilink set delete | kick | warn

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    });
                    return;
                }

                const setAction = args[1];
                if (!['delete', 'kick', 'warn'].includes(setAction)) {
                    await sock.sendMessage(chatId, {
                        text: `❌ Invalid action

Choose one: delete, kick, or warn.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    });
                    return;
                }

                const setResult = await setAntilink(chatId, 'on', setAction);
                await sock.sendMessage(chatId, {
                    text: setResult
                        ? `✅ Updated\n\nAntilink action set to: *${setAction}*\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`
                        : `❌ Failure\n\nFailed to set antilink action.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                });
                break;

            case 'get':
                const status = await getAntilink(chatId, 'on');
                const actionConfig = await getAntilink(chatId, 'on');
                await sock.sendMessage(chatId, {
                    text: `📊 Antilink config

Status: ${status ? '✅ On' : '❌ Off'}
Action: ${actionConfig?.action || 'Not set'}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                });
                break;

            default:
                await sock.sendMessage(chatId, {
                    text: `ℹ️ Usage

Use ${prefix}antilink to configure antilink.
  Example: ${prefix}antilink on / off / set / get

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                });
        }
    } catch (error) {
        console.error('❌ Error in antilink command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error

Failed to process antilink command.
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        });
    }
}

async function handleLinkDetection(sock, chatId, message, userMessage, senderId) {
    const antilinkSetting = getAntilinkSetting(chatId);
    if (antilinkSetting === 'off') return;

    const linkPatterns = {
        whatsappGroup: /chat\.whatsapp\.com\/[A-Za-z0-9]{20,}/,
        whatsappChannel: /wa\.me\/channel\/[A-Za-z0-9]{20,}/,
        telegram: /t\.me\/[A-Za-z0-9_]+/,
        allLinks: /https?:\/\/[^\s]+/,
    };

    let shouldDelete = false;

    if (antilinkSetting === 'whatsappGroup' && linkPatterns.whatsappGroup.test(userMessage)) {
        shouldDelete = true;
    } else if (antilinkSetting === 'whatsappChannel' && linkPatterns.whatsappChannel.test(userMessage)) {
        shouldDelete = true;
    } else if (antilinkSetting === 'telegram' && linkPatterns.telegram.test(userMessage)) {
        shouldDelete = true;
    } else if (antilinkSetting === 'allLinks' && linkPatterns.allLinks.test(userMessage)) {
        shouldDelete = true;
    }

    if (shouldDelete) {
        const quotedMessageId = message.key.id;
        const quotedParticipant = message.key.participant || senderId;

        try {
            await sock.sendMessage(chatId, {
                delete: { remoteJid: chatId, fromMe: false, id: quotedMessageId, participant: quotedParticipant },
            });

            const mentionedJidList = [senderId];
            await sock.sendMessage(chatId, {
                text: `🚫 Link detected

@${senderId.split('@')[0]}, posting links is not allowed!
Action: *${antilinkSetting.toUpperCase()}*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                mentions: mentionedJidList,
            });
        } catch (error) {
            console.error('❌ Failed to delete message:', error);
            await sock.sendMessage(chatId, {
                text: `⚠️ Error deleting message

Could not remove link message.
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            });
        }
    } else {
        console.log('✅ No link detected or protection not enabled for this type.');
    }
}

function getAntilinkSetting(chatId) {
    const config = bots[chatId];
    return config?.enabled ? config.action : 'off';
}

const _m = { handleAntilinkCommand, handleLinkDetection };

module.exports = Object.assign({}, { handleLinkDetection: _m.handleLinkDetection, getAntilinkSetting: _m.getAntilinkSetting });
