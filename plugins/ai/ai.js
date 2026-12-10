const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'ai', alias: ['gpt', 'gemini'], category: 'AI Commands', use: '.ai | .gpt | .gemini <question>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

async function aiCommand(sock, chatId, message) {
    try {
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text;

        if (!text) {
            const menu = `🤖 AI command 🤖\n\n❗ Error: no query provided\n💡 Use: *.GPT* or *.gemini* followed by your query\n  • Example: *.GPT* write a basic html code\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
            return await sock.sendMessage(chatId, { text: menu });
        }

        const parts = text.split(' ');
        const command = parts[0].toLowerCase();
        const query = parts.slice(1).join(' ').trim();

        if (!query) {
            const menu = `🤖 AI command 🤖\n\n❗ Error: missing question\n💬 Use: *.GPT* or *.gemini* your_query_here\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
            return await sock.sendMessage(chatId, { text: menu });
        }

        await sock.sendMessage(chatId, { react: { text: '🤖', key: message.key } });

        if (command === '.gpt') {
            try {
                const answer = await require('../../lib/ai').ask(query);
                await sock.sendMessage(chatId, { text: answer }, { quoted: message });
                await sock.sendMessage(chatId, {
                    text: `🧠 GPT response 🧠\n\n📥 Prompt: ${query}\n✅ Status: response received\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                });
                return;
            } catch {}
            throw new Error('GPT providers failed');
        } else if (command === '.gemini') {
            if (require('../../settings').geminiApiKey) {
                try {
                    const answer = await require('../../lib/ai').askGemini(query);
                    await sock.sendMessage(chatId, { text: answer }, { quoted: message });
                    await sock.sendMessage(chatId, {
                        text: `🌟 Gemini response 🌟\n\n📥 Prompt: ${query}\n✅ Status: response received\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    });
                    return;
                } catch {}
            }
            const answer = await require('../../lib/ai').ask(query);
            await sock.sendMessage(chatId, { text: answer }, { quoted: message });
            await sock.sendMessage(chatId, {
                text: `🌟 Gemini response 🌟\n\n📥 Prompt: ${query}\n✅ Status: response received\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            });
            return;
        }
    } catch (error) {
        console.error('AI Command Error:', error);
        const menu = `❌ AI error ❌\n\n🧨 Status: something went wrong\n🛠️ Try again: please retry later\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
        await sock.sendMessage(chatId, { text: menu });
    }
}

const _m = aiCommand;
