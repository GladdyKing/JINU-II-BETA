const fs = require('fs');

const words = ['javascript', 'bot', 'hangman', 'whatsapp', 'nodejs'];
let hangmanGames = {};

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

function startHangman(sock, chatId) {
    const word = words[Math.floor(Math.random() * words.length)];
    const maskedWord = '_ '.repeat(word.length).trim();

    hangmanGames[chatId] = { word, maskedWord: maskedWord.split(' '), guessedLetters: [], wrongGuesses: 0, maxWrongGuesses: 6 };

    sock.sendMessage(chatId, {
        text: `🎯 Hangman game started

The word is: ${maskedWord}
Type *.guess a* to try a letter

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        ...channelInfo,
    });
}

function guessLetter(sock, chatId, letter) {
    if (!hangmanGames[chatId]) {
        sock.sendMessage(chatId, {
            text: `❌ No game in progress

Start a new game with *.hangman*

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    const game = hangmanGames[chatId];
    const { word, guessedLetters, maskedWord, maxWrongGuesses } = game;

    if (guessedLetters.includes(letter)) {
        sock.sendMessage(chatId, {
            text: `⚠️ Already guessed

You already tried "${letter}". try another.

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
        return;
    }

    guessedLetters.push(letter);

    if (word.includes(letter)) {
        for (let i = 0; i < word.length; i++) {
            if (word[i] === letter) {
                maskedWord[i] = letter;
            }
        }

        sock.sendMessage(chatId, {
            text: `✅ Good guess!

${maskedWord.join(' ')}

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });

        if (!maskedWord.includes('_')) {
            sock.sendMessage(chatId, {
                text: `🎉 Congrats!

You guessed the word: *${word}*

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            delete hangmanGames[chatId];
        }
    } else {
        game.wrongGuesses += 1;
        const triesLeft = maxWrongGuesses - game.wrongGuesses;

        sock.sendMessage(chatId, {
            text: `❌ Wrong guess

You have *${triesLeft}* tries left.

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });

        if (game.wrongGuesses >= maxWrongGuesses) {
            sock.sendMessage(chatId, {
                text: `💀 Game over

The correct word was: *${word}*

_🕹 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            delete hangmanGames[chatId];
        }
    }
}

const _m = { startHangman, guessLetter };

module.exports = [
    {
        name: 'hangman',
        category: 'Games',
        usage: '.hangman',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            _m.startHangman(sock, chatId);
        },
    },
    {
        name: 'guess',
        category: 'Games',
        usage: '.guess <letter>',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            const letter = userMessage.split(' ')[1];
            if (!letter) return ctx.reply('⚠️ *Hangman*\n\nGuess a letter using *.guess <letter>*');
            _m.guessLetter(sock, chatId, letter);
        },
    },
];
