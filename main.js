const fs = require('fs');
const path = require('path');

const customTemp = path.join(process.cwd(), 'temp');
if (!fs.existsSync(customTemp)) fs.mkdirSync(customTemp, { recursive: true });
process.env.TMPDIR = customTemp;
process.env.TEMP = customTemp;
process.env.TMP = customTemp;

setInterval(
    () => {
        fs.readdir(customTemp, (err, files) => {
            if (err) return;
            for (const file of files) {
                const filePath = path.join(customTemp, file);
                fs.stat(filePath, (err, stats) => {
                    if (!err && Date.now() - stats.mtimeMs > 3 * 60 * 60 * 1000) {
                        fs.unlink(filePath, () => {});
                    }
                });
            }
        });
        console.log('🧹 Temp folder auto-cleaned');
    },
    3 * 60 * 60 * 1000
);

const settings = require('./settings');
require('./config.js');
const { isBanned } = require('./lib/isBanned');
const yts = require('yt-search');
const { fetchBuffer } = require('./lib/myfunc');
const fetch = require('node-fetch');
const ytdl = require('ytdl-core');
const axios = require('axios');
const ffmpeg = require('fluent-ffmpeg');
const { isSudo } = require('./lib/index');
const isOwnerOrSudo = require('./lib/isOwner');

const ui = require('./lib/ui');
const plugin = (p) => require('./plugins/' + p);
const { handleAutotypingForMessage, showTypingAfterCommand } = plugin('owner/autotyping');
const { handleAutoread } = plugin('owner/autoread');
const { handleAntibotDetection } = plugin('admin/antibot');
const { handleTicTacToeMove } = plugin('games/tictactoe');
const { incrementMessageCount } = plugin('admin/topmembers');
const { handleTagDetection } = plugin('admin/antitag');
const { handleMentionDetection } = plugin('owner/mention');
const { handleChatbotResponse } = plugin('general/chatbot');
const { handleJoinEvent, handleLeaveEvent } = require('./lib/groupEvents');
const { handlePromotionEvent } = plugin('admin/promote');
const { handleDemotionEvent } = plugin('admin/demote');
const { handleStatusUpdate } = plugin('owner/autostatus');
const { autoSave: savestatusAutoSave } = plugin('owner/savestatus');
const { handleMessageRevocation, storeMessage } = plugin('owner/antidelete');
const { readState: readPmBlockerState } = plugin('owner/pmblocker');

const isAdmin = require('./lib/isAdmin');
const { Antilink } = require('./lib/antilink');
const { handleAntiBadwordCommand, handleBadwordDetection } = require('./lib/antibadword');
const { addCommandReaction, handleAreactCommand } = require('./lib/reactions');

global.packname = settings.packname;
global.author = settings.author;
global.channelLink = 'https://whatsapp.com/channel/0029VbAhyS28aKvMWmEiHt1M';
global.ytch = 'GLADDYTECH';

const channelInfo = {
    contextInfo: {
        forwardingScore: 1,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.short, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function handleMessages(sock, messageUpdate, printLog) {
    let chatId;
    try {
        const { messages, type } = messageUpdate;
        const message = messages[0];
        if (!message?.message) return;
        if (type !== 'notify') return;

        handleAutoread(sock, message).catch(() => {});

        if (message.message) {
            storeMessage(sock, message);
        }

        if (message.message?.protocolMessage?.type === 0) {
            await handleMessageRevocation(sock, message);
            return;
        }

        chatId = message.key.remoteJid;
        const senderId = message.key.participant || message.key.remoteJid;
        const isGroup = chatId.endsWith('@g.us');
        const [senderIsSudo, senderIsOwnerOrSudo] = await Promise.all([isSudo(senderId), isOwnerOrSudo(senderId, sock, chatId)]);

        if (message.message?.buttonsResponseMessage) {
            const buttonId = message.message.buttonsResponseMessage.selectedButtonId;
            const chatId = message.key.remoteJid;

            if (buttonId === 'channel') {
                await sock.sendMessage(chatId, { text: `📢 *Join our Channel:*\n${global.channelLink}` }, { quoted: message });
                return;
            } else if (buttonId === 'owner') {
                await require('./plugins/general/owner').run({ sock, chatId, message });
                return;
            } else if (buttonId === 'support') {
                await sock.sendMessage(chatId, { text: `🔗 *Support*\n\n${global.channelLink}` }, { quoted: message });
                return;
            }
        }

        try {
            require('./lib/prefix').normalize(message);
        } catch {}

        const userMessage = (
            message.message?.conversation?.trim() ||
            message.message?.extendedTextMessage?.text?.trim() ||
            message.message?.imageMessage?.caption?.trim() ||
            message.message?.videoMessage?.caption?.trim() ||
            message.message?.buttonsResponseMessage?.selectedButtonId?.trim() ||
            ''
        )
            .toLowerCase()
            .replace(/\.\s+/g, '.')
            .trim();

        const rawText =
            message.message?.conversation?.trim() ||
            message.message?.extendedTextMessage?.text?.trim() ||
            message.message?.imageMessage?.caption?.trim() ||
            message.message?.videoMessage?.caption?.trim() ||
            '';

        if (userMessage.startsWith('.')) {
        }
        let isPublic = true;
        {
            const data = require('./lib/cache').readJSON('./data/messageCount.json', {});
            if (typeof data.isPublic === 'boolean') isPublic = data.isPublic;
        }
        const isOwnerOrSudoCheck = message.key.fromMe || senderIsOwnerOrSudo;
        if (isBanned(senderId) && !userMessage.startsWith('.unban')) {
            if (Math.random() < 0.1) {
                await sock.sendMessage(chatId, {
                    text: ui.card('⛔', 'Banned', ['You are banned from using the bot.', 'Contact an admin to get unbanned.']),
                    ...channelInfo,
                });
            }
            return;
        }

        if (/^[1-9]$/.test(userMessage) || userMessage.toLowerCase() === 'surrender') {
            await handleTicTacToeMove(sock, chatId, senderId, userMessage);
            return;
        }

        if (!message.key.fromMe) incrementMessageCount(chatId, senderId);

        if (isGroup) {
            if (userMessage) {
                await handleBadwordDetection(sock, chatId, message, userMessage, senderId);
            }
            await Antilink(message, sock);
        }

        if (!isGroup && !message.key.fromMe && !senderIsSudo) {
            try {
                const pmState = readPmBlockerState();
                if (pmState.enabled) {
                    await sock.sendMessage(chatId, {
                        text: pmState.message || 'Private messages are blocked. Please contact the owner in groups only.',
                    });
                    await new Promise((r) => setTimeout(r, 1500));
                    try {
                        await sock.updateBlockStatus(chatId, 'block');
                    } catch (e) {}
                    return;
                }
            } catch (e) {}
        }

        if (!userMessage.startsWith('.')) {
            handleAutotypingForMessage(sock, chatId, userMessage).catch(() => {});

            if (isGroup) {
                await handleTagDetection(sock, chatId, message, senderId);
                await handleMentionDetection(sock, chatId, message);
            }

            if (userMessage && (isPublic || isOwnerOrSudoCheck)) {
                await handleChatbotResponse(sock, chatId, message, userMessage, senderId, isGroup);
            }
            return;
        }
        if (!isPublic && !isOwnerOrSudoCheck) {
            return;
        }

        if (userMessage.startsWith('.')) {
            try {
                const loader = require('./lib/pluginLoader');
                const cmdName = (rawText.match(/^\.\s*([\w-]+)/) || [])[1]?.toLowerCase();
                const known = cmdName && loader.registry.has(cmdName);
                if (known) addCommandReaction(sock, message).catch(() => {});
                if (
                    await loader.handle(sock, message, {
                        chatId,
                        senderId,
                        isGroup,
                        rawText,
                        isOwner: isOwnerOrSudoCheck,
                        isSudo: senderIsSudo,
                    })
                ) {
                    showTypingAfterCommand(sock, chatId).catch(() => {});
                    return;
                }
            } catch (pluginErr) {
                console.error('plugin error:', pluginErr?.message || pluginErr);
            }
        }

        if (isGroup) {
            if (userMessage) {
                await handleChatbotResponse(sock, chatId, message, userMessage, senderId);
            }
            await handleTagDetection(sock, chatId, message, senderId);
            await handleMentionDetection(sock, chatId, message);
        }
    } catch (error) {
        console.error('❌ Error in message handler:', error.message);
        if (chatId) {
            await sock.sendMessage(chatId, { text: ui.error('Failed to process command.'), ...channelInfo });
        }
    }
}

async function handleGroupParticipantUpdate(sock, update) {
    try {
        const { id, participants, action, author } = update;

        if (!id.endsWith('@g.us')) return;

        let isPublic = true;
        {
            const modeData = require('./lib/cache').readJSON('./data/messageCount.json', {});
            if (typeof modeData.isPublic === 'boolean') isPublic = modeData.isPublic;
        }

        if (action === 'promote') {
            if (!isPublic) return;
            await handlePromotionEvent(sock, id, participants, author);
            return;
        }

        if (action === 'demote') {
            if (!isPublic) return;
            await handleDemotionEvent(sock, id, participants, author);
            return;
        }

        if (action === 'add') {
            await handleJoinEvent(sock, id, participants);
            try {
                await require('./plugins/admin/groupextra').onJoin(sock, id, participants);
            } catch (e) {
                console.error('[antiforeign]', e?.message || e);
            }
        }

        if (action === 'remove') {
            await handleLeaveEvent(sock, id, participants);
        }
    } catch (error) {
        console.error('Error in handleGroupParticipantUpdate:', error);
    }
}

module.exports = {
    handleMessages,
    handleGroupParticipantUpdate,
    handleStatus: async (sock, status) => {
        await handleStatusUpdate(sock, status);
        try {
            const msg = status.messages?.[0];
            if (msg?.message && msg.key?.remoteJid === 'status@broadcast') {
                await savestatusAutoSave(sock, msg);
            }
        } catch (e) {
            console.error('[savestatus] hook:', e?.message || e);
        }
    },
};
