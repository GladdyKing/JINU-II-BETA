const TicTacToe = require('../../lib/tictactoe');

const games = {};

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function tictactoeCommand(sock, chatId, senderId, text) {
    try {
        const activeGame = Object.values(games).find(
            (room) => room.id.startsWith('tictactoe') && [room.game.playerX, room.game.playerO].includes(senderId)
        );

        if (activeGame) {
            await sock.sendMessage(chatId, {
                text: `❌ Active game detected

You are already in a game.
Type *surrender* to quit.
`,
                ...channelInfo,
            });
            return;
        }

        let room = Object.values(games).find((room) => room.state === 'WAITING' && (text ? room.name === text : true));

        if (room) {
            room.o = chatId;
            room.game.playerO = senderId;
            room.state = 'PLAYING';

            const arr = room.game
                .render()
                .map((v) => ({ X: '❎', O: '⭕', 1: '1️⃣', 2: '2️⃣', 3: '3️⃣', 4: '4️⃣', 5: '5️⃣', 6: '6️⃣', 7: '7️⃣', 8: '8️⃣', 9: '9️⃣' })[v]);

            const board = `${arr.slice(0, 3).join('')}
${arr.slice(3, 6).join('')}
${arr.slice(6).join('')}`;

            const str = `🎮 Tictactoe started

Turn: @${room.game.currentTurn.split('@')[0]}

${board}

*Room ID:* ${room.id}
*Rules:*
  • 3 In a row to win
  • Type 1-9 to place
  • *Surrender* to quit
`;

            await sock.sendMessage(chatId, {
                text: str,
                mentions: [room.game.currentTurn, room.game.playerX, room.game.playerO],
                ...channelInfo,
            });
        } else {
            room = { id: 'tictactoe-' + +new Date(), x: chatId, o: '', game: new TicTacToe(senderId, 'o'), state: 'WAITING' };

            if (text) room.name = text;

            await sock.sendMessage(chatId, {
                text: `⏳ Waiting for opponent

Type *.ttt ${text || ''}* to join
`,
                ...channelInfo,
            });

            games[room.id] = room;
        }
    } catch (error) {
        console.error('Error in tictactoe command:', error);
        await sock.sendMessage(chatId, {
            text: `❌ Error

Failed to start game. try again.
`,
            ...channelInfo,
        });
    }
}

async function handleTicTacToeMove(sock, chatId, senderId, text) {
    try {
        const room = Object.values(games).find(
            (room) =>
                room.id.startsWith('tictactoe') && [room.game.playerX, room.game.playerO].includes(senderId) && room.state === 'PLAYING'
        );

        if (!room) return;

        const isSurrender = /^(surrender|give up)$/i.test(text);
        if (!isSurrender && !/^[1-9]$/.test(text)) return;

        if (senderId !== room.game.currentTurn && !isSurrender) {
            await sock.sendMessage(chatId, {
                text: `❌ Not your turn

Please wait for your turn to play.
`,
                ...channelInfo,
            });
            return;
        }

        const ok = isSurrender ? true : room.game.turn(senderId === room.game.playerO, parseInt(text) - 1);

        if (!ok) {
            await sock.sendMessage(chatId, {
                text: `❌ Invalid move

That spot is already taken.
`,
                ...channelInfo,
            });
            return;
        }

        let winner = room.game.winner;
        let isTie = room.game.turns === 9;

        const arr = room.game
            .render()
            .map((v) => ({ X: '❎', O: '⭕', 1: '1️⃣', 2: '2️⃣', 3: '3️⃣', 4: '4️⃣', 5: '5️⃣', 6: '6️⃣', 7: '7️⃣', 8: '8️⃣', 9: '9️⃣' })[v]);

        if (isSurrender) {
            winner = senderId === room.game.playerX ? room.game.playerO : room.game.playerX;
            await sock.sendMessage(chatId, {
                text: `🏳️ Surrender detected

@${senderId.split('@')[0]} gave up!
@${winner.split('@')[0]} wins the game!
`,
                mentions: [senderId, winner],
                ...channelInfo,
            });

            delete games[room.id];
            return;
        }

        const board = `${arr.slice(0, 3).join('')}
${arr.slice(3, 6).join('')}
${arr.slice(6).join('')}`;

        const status = winner
            ? `🎉 @${winner.split('@')[0]} wins the game!`
            : isTie
              ? `🤝 Game ended in a draw!`
              : `🎲 Turn: @${room.game.currentTurn.split('@')[0]}`;

        const str = `🎮 Tictactoe update

${status}

${board}

❎: @${room.game.playerX.split('@')[0]}
⭕: @${room.game.playerO.split('@')[0]}

${!winner && !isTie ? 'Type 1-9 to place\n*Surrender* to quit' : ''}`;

        const mentions = [room.game.playerX, room.game.playerO, ...(winner ? [winner] : [room.game.currentTurn])];

        await sock.sendMessage(room.x, { text: str, mentions, ...channelInfo });

        if (room.o && room.o !== room.x) {
            await sock.sendMessage(room.o, { text: str, mentions, ...channelInfo });
        }

        if (winner || isTie) {
            delete games[room.id];
        }
    } catch (error) {
        console.error('Error in tictactoe move:', error);
    }
}

const _m = { tictactoeCommand, handleTicTacToeMove };

module.exports = Object.assign(
    [
        {
            name: 'tictactoe',
            aliases: ['ttt'],
            category: 'Games',
            usage: '.tictactoe @user',
            async run(ctx) {
                const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                    ctx;
                await _m.tictactoeCommand(sock, chatId, senderId, userMessage.split(' ').slice(1).join(' '));
            },
        },
        {
            name: 'move',
            category: 'Games',
            usage: '.move <1-9>',
            hidden: true,
            async run(ctx) {
                const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                    ctx;
                const position = parseInt(userMessage.split(' ')[1]);
                if (isNaN(position)) return ctx.reply('⚠️ *Tic-Tac-Toe*\n\nProvide a valid position number for your move.');
                await _m.handleTicTacToeMove(sock, chatId, senderId, String(position));
            },
        },
        {
            name: 'surrender',
            category: 'Games',
            usage: '.surrender',
            hidden: true,
            async run(ctx) {
                const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                    ctx;
                await _m.handleTicTacToeMove(sock, chatId, senderId, 'surrender');
            },
        },
    ],
    { handleTicTacToeMove: _m.handleTicTacToeMove }
);
