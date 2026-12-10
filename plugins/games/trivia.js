const axios = require('axios');

let triviaGames = {};

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function startTrivia(sock, chatId, message) {
    if (triviaGames[chatId]) {
        await sock.sendMessage(chatId, {
            text: `❌ Game already running

A trivia game is already in progress.
Please answer or wait for it to end.
`,
            quoted: message,
            ...channelInfo,
        });
        return;
    }

    try {
        const response = await axios.get('https://opentdb.com/api.php?amount=1&type=multiple');
        const questionData = response.data.results[0];

        triviaGames[chatId] = {
            question: questionData.question,
            correctAnswer: questionData.correct_answer,
            options: [...questionData.incorrect_answers, questionData.correct_answer].sort(),
        };

        const formattedOptions = triviaGames[chatId].options.map((opt, i) => `${i + 1}. ${opt}`).join('\n');

        await sock.sendMessage(chatId, {
            text: `🎯 Trivia time

*${triviaGames[chatId].question}*

${formattedOptions}

Type your answer exactly as it appears.`,
            quoted: message,
            ...channelInfo,
        });
    } catch (error) {
        console.error('Trivia fetch error:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error

Failed to fetch trivia question.
`,
            quoted: message,
            ...channelInfo,
        });
    }
}

async function answerTrivia(sock, chatId, answer, message) {
    if (!triviaGames[chatId]) {
        await sock.sendMessage(chatId, {
            text: `❌ No game in progress

Start a new trivia with *.trivia*
`,
            quoted: message,
            ...channelInfo,
        });
        return;
    }

    const game = triviaGames[chatId];
    const correct = game.correctAnswer.toLowerCase();
    const userAnswer = answer.trim().toLowerCase();

    const resultText =
        userAnswer === correct
            ? `✅ *Correct!* The answer is *${game.correctAnswer}*`
            : `❌ *Wrong!* The correct answer was *${game.correctAnswer}*`;

    await sock.sendMessage(chatId, {
        text: `🧠 Trivia result

${resultText}
`,
        quoted: message,
        ...channelInfo,
    });

    delete triviaGames[chatId];
}

const _m = { startTrivia, answerTrivia };

module.exports = [
    {
        name: 'trivia',
        category: 'Games',
        usage: '.trivia',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.startTrivia(sock, chatId, message);
        },
    },
    {
        name: 'answer',
        category: 'Games',
        usage: '.answer <answer>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            const answer = userMessage.split(' ').slice(1).join(' ');
            if (!answer) return ctx.reply('⚠️ *Trivia*\n\nAnswer using *.answer <answer>*');
            await _m.answerTrivia(sock, chatId, answer, message);
        },
    },
];
