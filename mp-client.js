// ===================== mp-client.js =====================
// 온라인 대전 클라이언트. game.js의 순수 헬퍼(cardData, gradeClass, kiMarkHtml, getRoleLabel,
// ROLE_COLORS, renderRevealedCard, playCardSound 등)는 재사용하되, game.js의 상태 변수나
// resolveRound()/selectCard() 등 싱글플레이 전용 함수는 절대 호출하지 않는다 (완전히 독립된 레이어).

let mpSocket = null;
let mpRoomCode = null;
let mpMyJob = null;
let mpYouAre = null; // 'p1' | 'p2' (서버 로그 매핑용, 클라이언트 로직에선 크게 안 씀)
let mpMe = null;      // 내 전체 상태 (hand 포함)
let mpOpp = null;     // 상대 공개 상태 (hand 개수만)
let mpWaitingForResult = false;
let mpSelectedUid = null;

function mpConnect() {
    if (mpSocket) return;
    mpSocket = io();

    mpSocket.on('room_update', (state) => mpRenderRoom(state));
    mpSocket.on('match_start', (data) => mpStartBattle(data));
    mpSocket.on('round_result', (data) => mpHandleRoundResult(data));
    mpSocket.on('opponent_reabsorbed', (data) => {
        if (!mpMe) return;
        mpMe = { ...mpMe, ...data.you };
        mpOpp = { ...mpOpp, ...data.opponent };
        mpAddLog('🌊 상대가 재흡수를 사용해 내 상태이상이 전부 제거됐습니다', '#4aa3f0');
        mpUpdateUI();
    });
    mpSocket.on('opponent_left', () => {
        mpAddLog('상대방이 나갔습니다.', '#e94560');
        setTimeout(() => {
            alert('상대방이 방을 나갔습니다. 로비로 돌아갑니다.');
            mpReturnToLobbyEntry();
        }, 300);
    });
}

// ===================== 로비 =====================
document.getElementById('openMpLobbyBtn').addEventListener('click', () => {
    mpConnect();
    document.getElementById('jobSelectScreen').style.display = 'none';
    document.getElementById('mpLobbyScreen').style.display = 'flex';
    document.getElementById('mpEntryPanel').style.display = 'flex';
    document.getElementById('mpRoomPanel').style.display = 'none';
});

document.getElementById('mpBackToJobSelect').addEventListener('click', () => {
    if (mpRoomCode) mpSocket.emit('leave_room');
    mpRoomCode = null;
    document.getElementById('mpLobbyScreen').style.display = 'none';
    document.getElementById('jobSelectScreen').style.display = 'flex';
});

function mpReturnToLobbyEntry() {
    mpRoomCode = null;
    document.getElementById('mpBattleScreen').style.display = 'none';
    document.getElementById('mpGameOverOverlay').style.display = 'none';
    document.getElementById('mpLobbyScreen').style.display = 'flex';
    document.getElementById('mpEntryPanel').style.display = 'flex';
    document.getElementById('mpRoomPanel').style.display = 'none';
}

document.getElementById('mpCreateRoomBtn').addEventListener('click', () => {
    const nickname = document.getElementById('mpNicknameInput').value.trim() || '플레이어';
    mpSocket.emit('create_room', { nickname }, (res) => {
        if (!res.success) return;
        mpRoomCode = res.code;
        mpEnterRoomPanel();
    });
});

document.getElementById('mpJoinRoomBtn').addEventListener('click', () => {
    const nickname = document.getElementById('mpNicknameInput').value.trim() || '플레이어';
    const code = document.getElementById('mpJoinCodeInput').value.trim().toUpperCase();
    if (!code) return;
    mpSocket.emit('join_room', { code, nickname }, (res) => {
        const errEl = document.getElementById('mpEntryError');
        if (!res.success) { errEl.innerText = res.error; return; }
        errEl.innerText = '';
        mpRoomCode = res.code;
        mpEnterRoomPanel();
    });
});

function mpEnterRoomPanel() {
    document.getElementById('mpEntryPanel').style.display = 'none';
    document.getElementById('mpRoomPanel').style.display = 'flex';
    document.getElementById('mpRoomCodeText').innerText = mpRoomCode;
}

document.getElementById('mpCopyCodeBtn').addEventListener('click', () => {
    navigator.clipboard && navigator.clipboard.writeText(mpRoomCode);
});

document.querySelectorAll('.mp-job-pick').forEach(el => {
    el.addEventListener('click', () => {
        mpMyJob = el.dataset.job;
        document.querySelectorAll('.mp-job-pick').forEach(x => x.classList.remove('selected'));
        el.classList.add('selected');
        mpSocket.emit('set_job', { job: mpMyJob });
        document.getElementById('mpReadyBtn').disabled = false;
        document.getElementById('mpReadyBtn').innerText = '준비 완료';
    });
});

document.getElementById('mpHpInput').addEventListener('change', (e) => {
    mpSocket.emit('set_hp', { maxHp: parseInt(e.target.value, 10) || 80 });
});

document.getElementById('mpReadyBtn').addEventListener('click', () => {
    mpSocket.emit('player_ready', {}, (res) => {
        if (!res.success) {
            document.getElementById('mpRoomStatus').innerText = res.error;
            return;
        }
        document.getElementById('mpReadyBtn').disabled = true;
        document.getElementById('mpReadyBtn').innerText = '상대방 기다리는 중...';
    });
});

function mpRenderRoom(state) {
    const list = document.getElementById('mpPlayerList');
    list.innerHTML = '';
    state.players.forEach(p => {
        const row = document.createElement('div');
        row.className = 'mp-player-row';
        row.innerHTML = `
            <span>${p.nickname} ${p.job ? (p.job === 'knight' ? '⚔️기사' : '🔮마법사') : '(직업 미선택)'}</span>
            <span class="${p.ready ? 'ready-badge' : 'not-ready-badge'}">${p.ready ? '✓ 준비완료' : '대기중'}</span>
        `;
        list.appendChild(row);
    });
    if (state.players.length < 2) {
        document.getElementById('mpRoomStatus').innerText = '상대방을 기다리는 중... 방 코드를 공유하세요.';
    }
}

// ===================== 대전 시작/진행 =====================
function mpStartBattle(data) {
    mpMe = data.you;
    mpOpp = data.opponent;
    mpYouAre = data.youAre;
    mpWaitingForResult = false;

    document.getElementById('mpLobbyScreen').style.display = 'none';
    document.getElementById('mpBattleScreen').style.display = 'flex';
    document.getElementById('mpBattleLog').innerHTML = '';

    document.getElementById('mpMyNameLabel').innerText = mpMe.job === 'knight' ? '기사' : '마법사';
    document.getElementById('mpMyImage').innerText = mpMe.job === 'knight' ? '🛡️' : '🔮';
    document.getElementById('mpOppNameLabel').innerText = mpOpp.job === 'knight' ? '상대(기사)' : '상대(마법사)';
    document.getElementById('mpOppImage').innerText = mpOpp.job === 'knight' ? '⚔️' : '🔥';

    mpAddLog('대전 시작!', '#c9a84c');
    mpUpdateUI();
}

function mpAddLog(text, color = '#ccc') {
    const log = document.getElementById('mpBattleLog');
    const el = document.createElement('div');
    el.style.color = color;
    el.innerText = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
}

function mpStatusIconsHtml(status) {
    const META = {
        bleed: { icon: '🩸' }, weaken: { icon: '💢' }, burn: { icon: '🔥' },
        frost: { icon: '❄️' }, frozen: { icon: '🥶' },
    };
    const chips = [];
    if (status.bleedTurns > 0) chips.push({ icon: META.bleed.icon, count: status.bleedTurns });
    if (status.weakenTurns > 0) chips.push({ icon: META.weaken.icon, count: status.weakenTurns });
    if (status.burnStacks > 0) chips.push({ icon: META.burn.icon, count: status.burnStacks });
    if (status.frozenActive) chips.push({ icon: META.frozen.icon, count: '' });
    else if (status.frostStacks > 0) chips.push({ icon: META.frost.icon, count: status.frostStacks });
    return chips.map(c => `
        <div class="status-chip">
            <span class="status-chip-icon">${c.icon}</span>
            ${c.count !== '' ? `<span class="status-chip-count">${c.count}</span>` : ''}
        </div>
    `).join('');
}

function mpUpdateUI() {
    document.getElementById('mpMyHp').innerText = Math.max(0, mpMe.hp);
    document.getElementById('mpMyHpMax').innerText = mpMe.maxHp;
    document.getElementById('mpMyHpBar').style.width = Math.max(0, (mpMe.hp / mpMe.maxHp) * 100) + '%';
    document.getElementById('mpMyStamina').innerText = mpMe.stamina;
    document.getElementById('mpMyStaminaMax').innerText = mpMe.maxStamina;
    document.getElementById('mpMyArmor').innerText = mpMe.armor;
    document.getElementById('mpMyKiRow').style.display = mpMe.job === 'knight' ? 'inline-flex' : 'none';
    if (mpMe.job === 'knight') document.getElementById('mpMyKi').innerText = mpMe.ki;

    document.getElementById('mpOppHp').innerText = Math.max(0, mpOpp.hp);
    document.getElementById('mpOppHpMax').innerText = mpOpp.maxHp;
    document.getElementById('mpOppHpBar').style.width = Math.max(0, (mpOpp.hp / mpOpp.maxHp) * 100) + '%';
    document.getElementById('mpOppArmor').innerText = mpOpp.armor;

    document.getElementById('mpMyStatusIcons').innerHTML = mpStatusIconsHtml(mpMe.status);
    document.getElementById('mpOppStatusIcons').innerHTML = mpStatusIconsHtml(mpOpp.status);

    const reabsorbBtn = document.getElementById('mpReabsorbBtn');
    if (mpMe.job === 'mage') {
        reabsorbBtn.style.display = 'flex';
        const total = mpOpp.status.bleedTurns + mpOpp.status.weakenTurns + mpOpp.status.burnStacks + mpOpp.status.frostStacks;
        reabsorbBtn.classList.toggle('disabled', total <= 0 || mpWaitingForResult);
        reabsorbBtn.querySelector('.reabsorb-amount').innerText = total > 0 ? `+${Math.min(total, mpMe.maxStamina)}` : '';
    } else {
        reabsorbBtn.style.display = 'none';
    }

    mpRenderHand();
    mpRenderBasicCard();
}

// 재흡수는 서버 검증 없이 클라이언트에서 즉시 반영하기엔 동기화가 애매하므로,
// 우선은 로컬에서 스태미나만 반영하고 서버에는 다음 라운드 제출 시 함께 알리는 대신
// 여기서는 단순화를 위해 '내 카드 제출 없이' 즉시 서버에 알리는 전용 이벤트로 처리한다.
document.getElementById('mpReabsorbBtn').addEventListener('click', () => {
    if (mpMe.job !== 'mage' || mpWaitingForResult) return;
    mpSocket.emit('use_reabsorb', {}, (res) => {
        if (res && res.you) {
            mpMe = res.you;
            mpOpp = res.opponent;
            mpAddLog(res.message, '#4aa3f0');
            mpUpdateUI();
        }
    });
});

function mpRenderHand() {
    const handArea = document.getElementById('mpHandArea');
    handArea.innerHTML = '';
    mpMe.hand.forEach((entry, index) => {
        const card = cardData[entry.cardId];
        const notEnough = card.cost > mpMe.stamina || mpWaitingForResult || mpMe.status.incapTurns > 0;
        const el = document.createElement('div');
        el.className = `card${gradeClass(card)}${notEnough ? ' disabled' : ''}`;
        el.innerHTML = `
            <div class="card-cost">${card.cost}</div>
            <div class="card-icon">${card.icon}</div>
            <div class="card-name">${card.name}</div>
            <div class="card-role" style="color:${ROLE_COLORS[getRoleLabel(card)] || '#aaa'}">${getRoleLabel(card)}</div>
            ${kiMarkHtml(card)}
            <div class="card-desc">${card.desc}</div>
        `;
        if (!notEnough) el.addEventListener('click', () => mpSubmitCard(entry.cardId));
        handArea.appendChild(el);
    });
}

function mpRenderBasicCard() {
    const basicArea = document.getElementById('mpBasicCardArea');
    const card = cardData['guard'];
    const notEnough = mpWaitingForResult || mpMe.status.incapTurns > 0;
    const el = document.createElement('div');
    el.className = `card basic${gradeClass(card)}${notEnough ? ' disabled' : ''}`;
    el.innerHTML = `
        <div class="card-cost">${card.cost}</div>
        <div class="card-icon">${card.icon}</div>
        <div class="card-name">${card.name}</div>
        <div class="card-role" style="color:${ROLE_COLORS[getRoleLabel(card)] || '#aaa'}">${getRoleLabel(card)}</div>
        <div class="card-desc">${card.desc}</div>
    `;
    if (!notEnough) el.addEventListener('click', () => mpSubmitCard('guard'));
    basicArea.innerHTML = '';
    basicArea.appendChild(el);
}

function mpSubmitCard(cardId) {
    if (mpWaitingForResult) return;
    mpWaitingForResult = true;
    mpUpdateUI();
    mpSocket.emit('play_card', { cardId });
    mpAddLog('카드를 제출했습니다. 상대를 기다리는 중...', '#888');
}

function mpHandleRoundResult(data) {
    mpMe = data.you;
    mpOpp = data.opponent;
    mpWaitingForResult = false;

    renderRevealedCard('mpMyCardArea', data.youPlayed, false);
    renderRevealedCard('mpOppCardArea', data.oppPlayed, true);
    playCardSound();

    data.log.forEach(l => mpAddLog(l.text, l.color));
    mpUpdateUI();

    setTimeout(() => {
        document.getElementById('mpOppCardArea').innerHTML = '<div class="card-slot">?</div>';
        document.getElementById('mpMyCardArea').innerHTML = '<div class="card-slot">?</div>';
    }, 1200);

    if (data.gameOver) {
        setTimeout(() => mpShowGameOver(data.gameOver), 800);
    }
}

function mpShowGameOver(result) {
    document.getElementById('mpGameOverText').innerText = result === 'win' ? '🏆 승리!' : '💀 패배...';
    document.getElementById('mpGameOverOverlay').style.display = 'flex';
}

document.getElementById('mpGameOverExitBtn').addEventListener('click', () => {
    mpReturnToLobbyEntry();
});

document.getElementById('mpExitBattleBtn').addEventListener('click', () => {
    if (!confirm('대전을 나가시겠습니까?')) return;
    mpSocket.emit('leave_room');
    mpReturnToLobbyEntry();
});
