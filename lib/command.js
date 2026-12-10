const queue = [];

function Gladdy(info, handler) {
    const def = handler
        ? { ...info, name: info.pattern, aliases: info.alias, usage: info.use, run: (ctx) => handler(ctx.sock, ctx.message, ctx) }
        : info;
    queue.push(def);
    return def;
}

module.exports = { Gladdy, queue };
