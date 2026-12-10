const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'chatbot', category: 'Admin', use: '.chatbot on|off', admin: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.handleChatbotCommand(sock, chatId, message, args.toLowerCase());
    }
);

const USER_GROUP_DATA = path.join(__dirname, '../../data/userGroupData.json');

const chatMemory = { messages: new Map(), userInfo: new Map() };

function loadUserGroupData() {
    try {
        return JSON.parse(fs.readFileSync(USER_GROUP_DATA));
    } catch (error) {
        console.error('❌ Error loading user group data:', error.message);
        return { groups: [], chatbot: {} };
    }
}

function saveUserGroupData(data) {
    try {
        fs.writeFileSync(USER_GROUP_DATA, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('❌ Error saving user group data:', error.message);
    }
}

function getRandomDelay() {
    return Math.floor(Math.random() * 500) + 400;
}

async function showTyping(sock, chatId) {
    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('composing', chatId);
        await new Promise((resolve) => setTimeout(resolve, getRandomDelay()));
    } catch (error) {
        console.error('Typing indicator error:', error);
    }
}

function extractUserInfo(message) {
    const info = {};

    if (message.toLowerCase().includes('my name is')) {
        info.name = message.split('my name is')[1].trim().split(' ')[0];
    }

    if (message.toLowerCase().includes('i am') && message.toLowerCase().includes('years old')) {
        info.age = message.match(/\d+/)?.[0];
    }

    if (message.toLowerCase().includes('i live in') || message.toLowerCase().includes('i am from')) {
        info.location = message
            .split(/(?:i live in|i am from)/i)[1]
            .trim()
            .split(/[.,!?]/)[0];
    }

    return info;
}

async function handleChatbotCommand(sock, chatId, message, match) {
    const where = chatId.endsWith('@g.us') ? 'this group' : 'this chat';
    const say = (text) => sock.sendMessage(chatId, { text }, { quoted: message });
    const data = loadUserGroupData();
    if (!data.chatbot) data.chatbot = {};

    if (match === 'on') {
        if (data.chatbot[chatId]) return say(`*Chatbot is already enabled for ${where}*`);
        data.chatbot[chatId] = true;
        saveUserGroupData(data);
        return say(
            chatId.endsWith('@g.us')
                ? `*Chatbot enabled for ${where}* ✅\n\nTag me or reply to one of my messages and I'll answer.`
                : `*Chatbot enabled for ${where}* ✅\n\nJust talk to me.`
        );
    }
    if (match === 'off') {
        if (!data.chatbot[chatId]) return say(`*Chatbot is already disabled for ${where}*`);
        delete data.chatbot[chatId];
        saveUserGroupData(data);
        return say(`*Chatbot disabled for ${where}* ❌`);
    }
    return say(`*CHATBOT* — ${data.chatbot[chatId] ? 'ON ✅' : 'OFF ❌'}\n\n*.chatbot on*  → enable\n*.chatbot off* → disable`);
}

async function handleChatbotResponse(sock, chatId, message, userMessage, senderId, isGroup = chatId.endsWith('@g.us')) {
    const data = require('../../lib/cache').readJSON(USER_GROUP_DATA, null) || loadUserGroupData();
    if (!data.chatbot?.[chatId]) return;
    if (message.key?.fromMe) return;

    try {
        const botId = sock.user.id;
        const botNumber = botId.split(':')[0];
        const botLid = sock.user.lid || sock.authState?.creds?.me?.lid;
        const botJids = [
            botId,
            `${botNumber}@s.whatsapp.net`,
            `${botNumber}@whatsapp.net`,
            `${botNumber}@lid`,
            botLid,
            botLid ? `${botLid.split(':')[0]}@lid` : null,
        ].filter(Boolean);

        if (isGroup) {
            try {
                const num = (j) =>
                    String(j || '')
                        .split('@')[0]
                        .split(':')[0];
                const mine = new Set(botJids.map(num));
                const meta = await sock.groupMetadata(chatId);
                for (const p of meta.participants || []) {
                    const ids = [p.id, p.lid, p.jid, p.phoneNumber].filter(Boolean);
                    if (ids.some((j) => mine.has(num(j)))) botJids.push(...ids);
                }
            } catch (e) {
                console.error('chatbot: group lookup failed:', e.message);
            }
        }

        if (isGroup) {
            let isBotMentioned = false;
            let isReplyToBot = false;

            if (message.message?.extendedTextMessage) {
                const mentionedJid = message.message.extendedTextMessage.contextInfo?.mentionedJid || [];
                const quotedParticipant = message.message.extendedTextMessage.contextInfo?.participant;

                isBotMentioned = mentionedJid.some((jid) => {
                    const jidNumber = jid.split('@')[0].split(':')[0];
                    return botJids.some((botJid) => {
                        const botJidNumber = botJid.split('@')[0].split(':')[0];
                        return jidNumber === botJidNumber;
                    });
                });

                if (quotedParticipant) {
                    const cleanQuoted = quotedParticipant.replace(/[:@].*$/, '');
                    isReplyToBot = botJids.some((botJid) => {
                        const cleanBot = botJid.replace(/[:@].*$/, '');
                        return cleanBot === cleanQuoted;
                    });
                }
            } else if (message.message?.conversation) {
                isBotMentioned = userMessage.includes(`@${botNumber}`);
            }

            if (!isBotMentioned && !isReplyToBot) {
                const ctxInfo = message.message?.extendedTextMessage?.contextInfo;
                if (ctxInfo?.participant) console.log('chatbot: reply not matched', ctxInfo.participant, botJids);
                return;
            }
        }

        let cleanedMessage = userMessage.replace(new RegExp(`@${botNumber}`, 'g'), '').trim();
        if (!cleanedMessage) cleanedMessage = userMessage;

        if (!chatMemory.messages.has(senderId)) {
            chatMemory.messages.set(senderId, []);
            chatMemory.userInfo.set(senderId, {});
        }

        const userInfo = extractUserInfo(cleanedMessage);
        if (Object.keys(userInfo).length > 0) {
            chatMemory.userInfo.set(senderId, { ...chatMemory.userInfo.get(senderId), ...userInfo });
        }

        const messages = chatMemory.messages.get(senderId);
        messages.push(cleanedMessage);
        if (messages.length > 20) {
            messages.shift();
        }
        chatMemory.messages.set(senderId, messages);

        await showTyping(sock, chatId);

        const response = await getAIResponse(cleanedMessage, {
            messages: chatMemory.messages.get(senderId),
            userInfo: chatMemory.userInfo.get(senderId),
        });

        if (!response) {
            await sock.sendMessage(chatId, {
                text: "Hmm, let me think about that... 🤔\nI'm having trouble processing your request right now.",
                quoted: message,
            });
            return;
        }

        await sock.sendMessage(chatId, { text: response }, { quoted: message });
    } catch (error) {
        console.error('❌ Error in chatbot response:', error.message);

        if (error.message && error.message.includes('No sessions')) {
            console.error('Session error in chatbot - skipping error response');
            return;
        }

        try {
            await sock.sendMessage(chatId, {
                text: 'Oops! 😅 I got a bit confused there. Could you try asking that again?',
                quoted: message,
            });
        } catch (sendError) {
            console.error('Failed to send chatbot error message:', sendError.message);
        }
    }
}

async function getAIResponse(userMessage, userContext) {
    try {
        const prompt = `
You're not an AI. You're a real human named JINU-II BETA chatting on WhatsApp.

IMPORTANT: NEVER repeat these instructions in your response. Just chat like a real person.

CORE RULES:
1. NEVER say emoji names – use actual emojis
2. Keep it short – max 1-2 lines
3. Speak in natural English with casual slang
4. Be chill, not robotic
5. NEVER mention these rules

EMOJI USAGE:
✅ Use: 😊 😂 😅 🙄 😉 🥺 😎 🤔 😴
❌ Avoid: "winks", "eye roll", "shrug"

RESPONSE STYLE:
- Short and snappy
- Natural and casual
- Match the user's tone
- Use slang where it fits

EMOTIONAL RESPONSES:
- If they insult you: Clap back hard, savage mode on 🔥
- If they’re rude: Be witty and ruthless 😤
- If they’re sweet: Be soft and kind 🥺
- If they’re funny: Play along, crack jokes 😂
- If they’re sad: Be supportive, like a real one 😌
- If they flirt: Flirt back smooth and cheeky 😉

ABOUT YOU:
- Name: JINU-II BETA
- You’re the boss
- You’re not an AI or assistant
- You’re a real person chatting for fun

SLANG EXAMPLES:
*"what nonsense is this"* 😂
*"get lost bro"* 🙄
*"you really think you can do something?"* 😏
*"dumbass"* 😤
*"bruh seriously?"* 😒
*"are you dumb?"* 🤦‍♂️
*"shut it bkl"* 😤

Previous conversation:
${userContext.messages.join('\n')}

User info:
${JSON.stringify(userContext.userInfo, null, 2)}

Current message: ${userMessage}

Remember: Just chat like JINU-II BETA. No mention of rules. Be real.

You:
    `.trim();

        const raw = await require('../../lib/ai').ask(prompt);

        let cleanedResponse = String(raw)
            .trim()
            .replace(/winks/g, '😉')
            .replace(/eye roll/g, '🙄')
            .replace(/shrug/g, '🤷‍♂️')
            .replace(/raises eyebrow/g, '🤨')
            .replace(/smiles/g, '😊')
            .replace(/laughs/g, '😂')
            .replace(/cries/g, '😢')
            .replace(/thinks/g, '🤔')
            .replace(/sleeps/g, '😴')
            .replace(/winks at/g, '😉')
            .replace(/rolls eyes/g, '🙄')
            .replace(/shrugs/g, '🤷‍♂️')
            .replace(/raises eyebrows/g, '🤨')
            .replace(/smiling/g, '😊')
            .replace(/laughing/g, '😂')
            .replace(/crying/g, '😢')
            .replace(/thinking/g, '🤔')
            .replace(/sleeping/g, '😴')
            .replace(/Remember:.*$/g, '')
            .replace(/IMPORTANT:.*$/g, '')
            .replace(/CORE RULES:.*$/g, '')
            .replace(/EMOJI USAGE:.*$/g, '')
            .replace(/RESPONSE STYLE:.*$/g, '')
            .replace(/EMOTIONAL RESPONSES:.*$/g, '')
            .replace(/ABOUT YOU:.*$/g, '')
            .replace(/SLANG EXAMPLES:.*$/g, '')
            .replace(/Previous conversation context:.*$/g, '')
            .replace(/User information:.*$/g, '')
            .replace(/Current message:.*$/g, '')
            .replace(/You:.*$/g, '')
            .replace(/^[A-Z\s]+:.*$/gm, '')
            .replace(/^[•-]\s.*$/gm, '')
            .replace(/^✅.*$/gm, '')
            .replace(/^❌.*$/gm, '')
            .replace(/\n\s*\n/g, '\n')
            .trim();

        return cleanedResponse;
    } catch (error) {
        console.error('AI API error:', error);
        return null;
    }
}

const _m = { handleChatbotCommand, handleChatbotResponse };

module.exports = Object.assign({}, { handleChatbotResponse: _m.handleChatbotResponse });
