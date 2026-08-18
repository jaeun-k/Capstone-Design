const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const engine = require('./gameEngine');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));

// ===================== 방 관리 =====================
// rooms: code -> { code, socketIds: [id1, id2], meta: {id: {nickname, job, deckCounts, maxHp, ready}}, match: null|{...} }
const rooms = new Map();

function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 문자 제외
    let code;
    do {
        code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (rooms.has(code));
    return code;
}

function publicPlayerState(p) {
    if (!p) return null;
    return {
        job: p.job, hp: p.hp, maxHp: p.maxHp, stamina: p.stamina, maxStamina: p.maxStamina,
        ki: p.ki, armor: p.armor, status: p.status, deckCount: p.deck.length, handCount: p.hand.length,
        usedCards: p.usedCards,
    };
}

function fullPlayerState(p) {
    if (!p) return null;
    return { ...publicPlayerState(p), hand: p.hand };
}

function roomLobbyState(room) {
    return {
        code: room.code,
        players: room.socketIds.map(id => ({
            id, nickname: room.meta[id].nickname, job: room.meta[id].job,
            ready: room.meta[id].ready, connected: room.meta[id].connected,
        })),
    };
}

// 강제 발동(무방비/채널캐스트 실제발동)이 필요한 상태인지 확인. 필요하면 그 선택을, 아니면 null(실제 입력 대기) 반환.
function computeForcedChoice(p) {
    if (p.status.incapTurns > 0) return { cardId: engine.DO_NOTHING_ID, source: 'forced' };
    if (p.forcedNextCardId) {
        const cid = p.forcedNextCardId;
        p.forcedNextCardId = null;
        return { cardId: cid, source: 'forced' };
    }
    return null;
}

function startMatch(room) {
    const [idA, idB] = room.socketIds;
    const metaA = room.meta[idA], metaB = room.meta[idB];
    const p1 = engine.createPlayerState(metaA.job, metaA.deckCounts, metaA.maxHp);
    const p2 = engine.createPlayerState(metaB.job, metaB.deckCounts, metaB.maxHp);
    room.match = { p1, p2, roundNumber: 0, history: [], pending: { [idA]: null, [idB]: null }, socketToSlot: { [idA]: 'p1', [idB]: 'p2' } };

    io.to(idA).emit('match_start', { you: fullPlayerState(p1), opponent: publicPlayerState(p2), youAre: 'p1' });
    io.to(idB).emit('match_start', { you: fullPlayerState(p2), opponent: publicPlayerState(p1), youAre: 'p2' });

    tryAutoFill(room);
}

// 행동불능/채널캐스트로 인해 입력 없이 자동으로 채워지는 선택지를 반영하고, 필요하면 라운드를 진행시킨다.
function tryAutoFill(room) {
    const m = room.match;
    if (!m) return;
    const [idA, idB] = room.socketIds;
    const slotOf = m.socketToSlot;

    [idA, idB].forEach(id => {
        const slot = slotOf[id];
        const p = m[slot];
        if (m.pending[id] === null) {
            const forced = computeForcedChoice(p);
            if (forced) m.pending[id] = forced;
        }
    });

    if (m.pending[idA] !== null && m.pending[idB] !== null) {
        const idOfP1 = Object.keys(slotOf).find(id => slotOf[id] === 'p1');
        const idOfP2 = Object.keys(slotOf).find(id => slotOf[id] === 'p2');
        const p1Choice = m.pending[idOfP1];
        const p2Choice = m.pending[idOfP2];
        const result = engine.resolveRound(m, p1Choice, p2Choice);

        m.pending[idA] = null;
        m.pending[idB] = null;

        const gameOver = result.gameOver; // 'p1' | 'p2' | null  (해당 슬롯이 승리)
        [idA, idB].forEach(id => {
            const mySlot = slotOf[id];
            const oppSlot = mySlot === 'p1' ? 'p2' : 'p1';
            io.to(id).emit('round_result', {
                round: m.roundNumber,
                you: fullPlayerState(m[mySlot]),
                opponent: publicPlayerState(m[oppSlot]),
                youPlayed: mySlot === 'p1' ? { icon: engine.cardData[p1Choice.cardId].icon, name: engine.cardData[p1Choice.cardId].name } : { icon: engine.cardData[p2Choice.cardId].icon, name: engine.cardData[p2Choice.cardId].name },
                oppPlayed: oppSlot === 'p1' ? { icon: engine.cardData[p1Choice.cardId].icon, name: engine.cardData[p1Choice.cardId].name } : { icon: engine.cardData[p2Choice.cardId].icon, name: engine.cardData[p2Choice.cardId].name },
                log: result.log.map(l => ({ text: l.text, color: l.color })),
                gameOver: gameOver ? (gameOver === mySlot ? 'win' : 'lose') : null,
            });
        });

        if (gameOver) {
            room.match = null; // 매치 종료, 로비로 복귀 가능하도록
            return;
        }

        // 다음 라운드도 강제발동이 이어질 수 있으므로 약간의 텀을 두고 재귀적으로 확인
        setTimeout(() => tryAutoFill(room), 1400);
    }
}

io.on('connection', (socket) => {
    socket.on('create_room', ({ nickname }, ack) => {
        const code = genCode();
        const room = { code, socketIds: [socket.id], meta: {}, match: null };
        room.meta[socket.id] = { nickname: nickname || '플레이어1', job: null, deckCounts: null, maxHp: 80, ready: false, connected: true };
        rooms.set(code, room);
        socket.join(code);
        socket.data.roomCode = code;
        ack && ack({ success: true, code });
        io.to(code).emit('room_update', roomLobbyState(room));
    });

    socket.on('join_room', ({ code, nickname }, ack) => {
        const room = rooms.get(code);
        if (!room) return ack && ack({ success: false, error: '존재하지 않는 방입니다' });
        if (room.socketIds.length >= 2) return ack && ack({ success: false, error: '방이 이미 가득 찼습니다' });
        room.socketIds.push(socket.id);
        room.meta[socket.id] = { nickname: nickname || '플레이어2', job: null, deckCounts: null, maxHp: 80, ready: false, connected: true };
        socket.join(code);
        socket.data.roomCode = code;
        ack && ack({ success: true, code });
        io.to(code).emit('room_update', roomLobbyState(room));
    });

    socket.on('set_job', ({ job }) => {
        const room = rooms.get(socket.data.roomCode);
        if (!room) return;
        room.meta[socket.id].job = job;
        room.meta[socket.id].deckCounts = { ...engine.DEFAULT_DECK_COUNTS[job] };
        io.to(room.code).emit('room_update', roomLobbyState(room));
    });

    socket.on('set_deck', ({ counts }) => {
        const room = rooms.get(socket.data.roomCode);
        if (!room) return;
        room.meta[socket.id].deckCounts = counts;
    });

    socket.on('set_hp', ({ maxHp }) => {
        const room = rooms.get(socket.data.roomCode);
        if (!room) return;
        room.meta[socket.id].maxHp = Math.max(1, maxHp || 80);
    });

    socket.on('player_ready', (_, ack) => {
        const room = rooms.get(socket.data.roomCode);
        if (!room) return;
        const meta = room.meta[socket.id];
        if (!meta.job || !meta.deckCounts) return ack && ack({ success: false, error: '직업/덱을 먼저 선택하세요' });
        const total = Object.values(meta.deckCounts).reduce((a, b) => a + b, 0);
        if (total < engine.MIN_DECK_SIZE) return ack && ack({ success: false, error: `덱이 너무 적습니다 (최소 ${engine.MIN_DECK_SIZE}장)` });
        meta.ready = true;
        ack && ack({ success: true });
        io.to(room.code).emit('room_update', roomLobbyState(room));

        if (room.socketIds.length === 2 && room.socketIds.every(id => room.meta[id].ready)) {
            startMatch(room);
        }
    });

    // 재흡수 — 마법사 기본 특성. 카드/턴 소모 없이 언제든 호출 가능.
    socket.on('use_reabsorb', (_, ack) => {
        const room = rooms.get(socket.data.roomCode);
        if (!room || !room.match) return ack && ack(null);
        const m = room.match;
        const slot = m.socketToSlot[socket.id];
        const p = m[slot];
        const opp = m[slot === 'p1' ? 'p2' : 'p1'];
        if (p.job !== 'mage') return ack && ack(null);

        const total = opp.status.bleedTurns + opp.status.weakenTurns + opp.status.burnStacks + opp.status.frostStacks;
        if (total <= 0) return ack && ack({ you: fullPlayerState(p), opponent: publicPlayerState(opp), message: '🌊 재흡수 — 상대에게 걸린 상태이상이 없어 회수할 것이 없다' });

        const gain = Math.min(total, p.maxStamina);
        p.stamina += gain;
        opp.status.bleedTurns = 0;
        opp.status.weakenTurns = 0;
        opp.status.burnStacks = 0;
        opp.status.frostStacks = 0;
        opp.status.frozenActive = false;
        opp.status.incapTurns = 0;

        const oppSocketId = room.socketIds.find(id => id !== socket.id);
        io.to(oppSocketId).emit('opponent_reabsorbed', { opponent: publicPlayerState(p), you: publicPlayerState(opp) });

        ack && ack({ you: fullPlayerState(p), opponent: publicPlayerState(opp), message: `🌊 재흡수 → 상대 상태이상 전부 제거, 스태미나 +${gain}` });
    });

    socket.on('play_card', ({ cardId, source }) => {
        const room = rooms.get(socket.data.roomCode);
        if (!room || !room.match) return;
        const m = room.match;
        if (m.pending[socket.id] !== null) return; // 이미 제출함
        const slot = m.socketToSlot[socket.id];
        const p = m[slot];
        const card = engine.cardData[cardId];
        if (!card) return;
        const isBasic = cardId === engine.BASIC_CARD_ID;
        if (!isBasic && !p.hand.some(h => h.cardId === cardId)) return; // 손패에 없는 카드는 무시
        if (card.cost > p.stamina) return;
        if (card.requireLowHp && p.hp > card.requireLowHp) return;
        if (p.status.incapTurns > 0) return; // 행동불능 중엔 수동 제출 불가

        if (!isBasic) {
            const idx = p.hand.findIndex(h => h.cardId === cardId);
            p.hand.splice(idx, 1);
        }
        m.pending[socket.id] = { cardId, source: 'hand' };
        tryAutoFill(room);
    });

    socket.on('leave_room', () => cleanupSocket(socket));
    socket.on('disconnect', () => cleanupSocket(socket));

    function cleanupSocket(socket) {
        const code = socket.data.roomCode;
        if (!code) return;
        const room = rooms.get(code);
        if (!room) return;
        room.socketIds = room.socketIds.filter(id => id !== socket.id);
        delete room.meta[socket.id];
        if (room.socketIds.length === 0) {
            rooms.delete(code);
        } else {
            io.to(code).emit('opponent_left');
            io.to(code).emit('room_update', roomLobbyState(room));
            room.match = null;
        }
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`서버 실행중: http://localhost:${PORT}`);
});
