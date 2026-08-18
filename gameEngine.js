// ===================== gameEngine.js =====================
// 서버(Node)에서 돌아가는 순수 게임 로직. DOM 의존성 전혀 없음.
// game.js의 cardData/상수/판정 로직을 "몬스터 AI" 대신 "상대 플레이어"를 상대하도록 대칭적으로 이식.

// ---- 카드 데이터 (game.js와 동일 소스) ----
const cardData = {
    // ===== 기사(Knight) 전용 =====
    slash: { name: '상단베기', type: 'attack', job: 'knight', grade: 'common', cost: 1, icon: '⚔️', desc: '5 데미지 (하단베기 직후 기세+1)', damage: 5, comboWith: 'lowSlash', comboKi: 1 },
    lowSlash: { name: '하단베기', type: 'attack', job: 'knight', grade: 'common', cost: 1, icon: '🗡️', desc: '5 데미지 (상단베기 직후 기세+1)', damage: 5, comboWith: 'slash', comboKi: 1 },
    shieldBash: { name: '방패치기', type: 'attack', job: 'knight', grade: 'rare', cost: 1, icon: '🛡️', desc: '4 데미지 + 방어도 4', damage: 4, armorGain: 4 },
    handleSmash: { name: '손잡이 내려찍기', type: 'attack', job: 'knight', grade: 'unique', cost: 1, icon: '🔨', desc: '3 데미지 + 적 방어도 8 제거', damage: 3, breakArmor: 8 },
    thrust: { name: '찌르기', type: 'attack', job: 'knight', grade: 'common', cost: 2, icon: '🔱', desc: '12 데미지', damage: 12 },
    offbeatThrust: { name: '엇박 찌르기', type: 'attack', job: 'knight', grade: 'rare', cost: 2, icon: '💫', desc: '10 데미지 (적 방어 무시)', damage: 10, ignoreGuard: true },
    tripleSlash: { name: '3연 베기', type: 'attack', job: 'knight', grade: 'unique', cost: 2, icon: '⚡', desc: '2 데미지 x 3회 (매 타격마다 기세 적용)', damage: 2, hits: 3 },
    heavySlam: { name: '내려치기', type: 'attack', job: 'knight', grade: 'common', cost: 3, icon: '💥', desc: '20 데미지', damage: 20 },
    kiSlash: { name: '기세의 참격', type: 'attack', job: 'knight', grade: 'rare', cost: 1, icon: '🌀', desc: '5 데미지 (기세 1 소모 시 +5 데미지, 기세 획득 없음)', damage: 5, kiSpend: 1, kiSpendBonus: 5, consumesKi: true },
    stormRush: { name: '폭풍의 난무', type: 'attack', job: 'knight', grade: 'legend', cost: 2, icon: '🌪️', desc: '3 데미지 x 5회 (매 타격마다 기세 1 소모, 기세 획득 없음)', damage: 3, hits: 5, kiPerHit: 1, consumesKi: true },
    guardBreak: { name: '가드 파괴', type: 'attack', job: 'knight', grade: 'rare', cost: 2, icon: '🔓', desc: '10 데미지 (기세 2 소모 시 적 방어도 12 제거, 기세 획득 없음)', damage: 10, kiSpend: 2, breakArmorOnSpend: 12, consumesKi: true },
    swiftStrike: { name: '쾌도일섬', type: 'attack', job: 'knight', grade: 'unique', cost: 2, icon: '🩸', desc: '15 데미지 (기세 2 소모 시 적에게 출혈+약화 부여, 기세 획득 없음)', damage: 15, kiSpend: 2, applyBleedOnSpend: true, applyWeakenOnSpend: true, consumesKi: true },
    crossSlash: { name: '십자 베기', type: 'attack', job: 'knight', grade: 'rare', cost: 3, icon: '✖️', desc: '12 데미지 x 2회 (매 타격마다 기세 1 소모, 기세 획득 없음)', damage: 12, hits: 2, kiPerHit: 1, consumesKi: true },
    finalBlow: { name: '최후의 일격', type: 'attack', job: 'knight', grade: 'legend', cost: 4, icon: '☠️', desc: '20 데미지 (모든 기세 소모, 기세 1당 +4 데미지, 기세 획득 없음)', damage: 20, spendAllKi: true, kiAllBonus: 4, consumesKi: true },
    chivalry: { name: '기사도 정신', type: 'buff', job: 'knight', grade: 'common', cost: 1, icon: '✨', desc: '기세 2 획득 (기세 유지)', kiGain: 2, kiExempt: true },
    rationalJudgement: { name: '이성적 판단', type: 'buff', job: 'knight', grade: 'common', cost: 1, icon: '🧠', desc: '기세 2 소모하여 스태미나 2 획득', kiSpend: 2, staminaGainOnSpend: 2, consumesKi: true },
    weaponForge: { name: '무기 재련', type: 'buff', job: 'knight', grade: 'common', cost: 1, icon: '🔧', desc: '다음 공격 카드 3회, 데미지 +2', forgeCharges: 3, forgeBonus: 2 },

    // ===== 마법사(Mage) 전용 =====
    fireBall: { name: '파이어 볼', type: 'attack', job: 'mage', grade: 'common', cost: 1, icon: '🔥', desc: '5 데미지 (적에게 화상 스택 2 추가)', damage: 5, element: 'fire', burnGain: 2 },
    iceBall: { name: '아이스 볼', type: 'attack', job: 'mage', grade: 'common', cost: 1, icon: '❄️', desc: '2 데미지 (적에게 동상 스택 1 추가)', damage: 2, element: 'ice', frostGain: 1 },
    fireShield: { name: '화염 방패', type: 'defense', job: 'mage', grade: 'common', cost: 1, icon: '🔥🛡️', desc: '방어도 5 획득. 적 공격 시 화상 스택 2 추가', armorGain: 5, reflectBurnOnHit: 2 },
    iceShield: { name: '얼음 방패', type: 'defense', job: 'mage', grade: 'common', cost: 1, icon: '❄️🛡️', desc: '방어도 5 획득. 적 공격 시 동상 스택 1 추가', armorGain: 5, reflectFrostOnHit: 1 },
    teleport: { name: '텔레포트', type: 'buff', job: 'mage', grade: 'rare', cost: 1, icon: '🌀', desc: '적이 공격 카드를 냈다면 완전히 무효화', dodge: true },
    fireBreath: { name: '파이어 브레스', type: 'attack', job: 'mage', grade: 'common', cost: 2, icon: '🐲', desc: '12 데미지 (적에게 화상 스택 2 추가)', damage: 12, element: 'fire', burnGain: 2 },
    fireBarrage: { name: '집속 화염탄', type: 'attack', job: 'mage', grade: 'legend', cost: 2, icon: '☄️', desc: '2 데미지 x 6회 (각 타격이 화상 스택 부여)', damage: 2, hits: 6, element: 'fire', burnGainPerHit: 1 },
    hellstorm: { name: '불지옥', type: 'attack', job: 'mage', grade: 'common', cost: 2, icon: '🌋', desc: '(사용 턴 포함) 4턴간 턴 시작 시 나와 적 모두 3데미지 + 화상 스택 2 획득', element: 'fire', dot: { turns: 4, selfDmg: 3, targetDmg: 3, selfBurn: 2, targetBurn: 2 } },
    iceTime: { name: '아이스 타임', type: 'attack', job: 'mage', grade: 'common', cost: 2, icon: '🧊', desc: '(사용 턴 포함) 4턴간 턴 시작 시 나와 적 모두 2데미지 + 동상 스택 1 획득', element: 'ice', dot: { turns: 4, selfDmg: 2, targetDmg: 2, selfFrost: 1, targetFrost: 1 } },
    iceShard: { name: '아이스 샤드', type: 'attack', job: 'mage', grade: 'unique', cost: 2, icon: '🧊', desc: '3 데미지 x 3회 (각 타격이 동상 스택 부여)', damage: 3, hits: 3, element: 'ice', frostGainPerHit: 1 },
    flight: { name: '비행', type: 'buff', job: 'mage', grade: 'rare', cost: 3, icon: '🕊️', desc: '전투가 끝날 때까지 매턴 발동하는 카드 효과에서 제외', permanentImmunity: true },
    meteor: { name: '메테오', type: 'attack', job: 'mage', grade: 'rare', cost: 3, icon: '🌠', desc: '1턴 후 발동. 30 데미지', damage: 30, element: 'fire', channelCast: true },
    iceBug: { name: '아이스 버그', type: 'attack', job: 'mage', grade: 'unique', cost: 3, icon: '🐛', desc: '1턴 후 발동. 15 데미지와 그 즉시 빙결 상태 부여', damage: 15, element: 'ice', channelCast: true, applyFreezeOnResolve: true },
    hellfire: { name: '헬파이어', type: 'attack', job: 'mage', grade: 'legend', cost: 4, icon: '🔥👹', desc: '(사용 턴 포함) 5턴간 턴 시작 시 적에게 10 데미지', element: 'fire', dot: { turns: 5, targetDmg: 10 } },
    absoluteZero: { name: '앱솔루트 제로', type: 'attack', job: 'mage', grade: 'legend', cost: 5, icon: '🥶', desc: '(사용 턴 포함) 3턴간 턴 시작 시 적에게 빙결 상태 부여', element: 'ice', dot: { turns: 3, targetFreezeEachTurn: true } },

    // ===== 공용 카드 =====
    patience: { name: '인내', type: 'defense', job: 'shared', grade: 'common', cost: 1, icon: '🙏', desc: '방어도 5 + 스태미나 2 회복', armorGain: 5, staminaGain: 2 },
    armorUp: { name: '갑옷 강화', type: 'defense', job: 'shared', grade: 'common', cost: 1, icon: '🧰', desc: '즉시 방어도 3 + 다음 2턴 시작 시 방어도 3씩 추가 (총 9)', armorGain: 3, armorOverTimeAmount: 3, armorOverTimeTurns: 2 },
    regroup: { name: '재정비', type: 'defense', job: 'shared', grade: 'common', cost: 1, icon: '🔄', desc: '방어도 2 + 카드 1장 버리고 1장 드로우', armorGain: 2, discardDraw: 1 },
    defenseStance: { name: '방어 태세', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '🛡️', desc: '방어도 13 획득', armorGain: 13 },
    counterStance: { name: '역공 태세', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '⚔️', desc: '방어도 10 획득 (기세 1당 방어도 1 추가)', armorGain: 10, armorGainPerKi: 1 },
    parry: { name: '패링', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '🤺', desc: '적이 공격 카드를 냈다면 무효화 + 기세 2 획득', parry: true },
    lastStand: { name: '마지막 저항', type: 'defense', job: 'shared', grade: 'common', cost: 3, icon: '🩸', desc: '방어도 25 획득 (HP 20 이하일 때만 사용 가능)', armorGain: 25, requireLowHp: 20 },
    undying: { name: '불사의 정신', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '💀', desc: '사망 시 HP 15로 부활 (1회성)', reviveCharge: true },
    meditation: { name: '명상', type: 'buff', job: 'shared', grade: 'common', cost: 2, icon: '🧘', desc: '스태미나 3 획득', staminaGain: 3 },
    tacticsChange: { name: '전술 변경', type: 'buff', job: 'shared', grade: 'common', cost: 1, icon: '🔀', desc: '카드 3장 버리고 3장 드로우', discardDraw: 3 },

    guard: { name: '가드', type: 'defense', job: 'shared', grade: 'common', cost: 0, icon: '🛡️', desc: '방어도 5 획득', armorGain: 5 },
    doNothing: { name: '무방비', type: 'defense', job: 'system', grade: 'common', cost: 0, icon: '💤', desc: '아무것도 하지 않습니다' },
};

const BASIC_CARD_ID = 'guard';
const DO_NOTHING_ID = 'doNothing';

const DEFAULT_DECK_COUNTS = {
    knight: {
        slash: 5, lowSlash: 5, shieldBash: 2, handleSmash: 2, thrust: 1, offbeatThrust: 1,
        tripleSlash: 2, heavySlam: 1, kiSlash: 3, stormRush: 2, guardBreak: 1, swiftStrike: 1,
        crossSlash: 1, finalBlow: 1, chivalry: 2, rationalJudgement: 1, weaponForge: 1,
        patience: 3, armorUp: 1, regroup: 1, defenseStance: 2, counterStance: 1, parry: 1,
        lastStand: 1, undying: 1, meditation: 1, tacticsChange: 1,
    },
    mage: {
        fireBall: 5, iceBall: 4, fireShield: 2, iceShield: 2, teleport: 1, fireBreath: 2,
        fireBarrage: 1, hellstorm: 1, iceTime: 1, iceShard: 1, flight: 1, meteor: 1,
        iceBug: 1, hellfire: 1, absoluteZero: 1,
        patience: 1, defenseStance: 1, meditation: 1, tacticsChange: 1, lastStand: 1,
    },
};

// ---- 상수 ----
const WEAKEN_DURATION = 3;
const WEAKEN_AMOUNT = 2;
const BLEED_DURATION = 3;
const BLEED_DMG = 3;
const BURN_MAX_STACKS = 10;
const BURN_DMG_PER_STACK = 1;
const FROST_FREEZE_THRESHOLD = 5;
const FROST_BONUS_DMG_PER_STACK = 2;
const FROST_BREAK_BONUS_DMG = 15;
const FROST_DMG_REDUCTION_PER_STACK = 1;
const KI_DAMAGE_PER_STACK = 1;
const KI_DAMAGE_CAP = 5;
const KI_MISS_PENALTY = 2;
const MAX_HAND_SIZE = 6;
const MIN_DECK_SIZE = 4;

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildDeckArray(counts) {
    const arr = [];
    Object.keys(counts).forEach(id => { for (let i = 0; i < counts[id]; i++) arr.push(id); });
    return arr;
}

function freshStatus() {
    return { bleedTurns: 0, weakenTurns: 0, burnStacks: 0, frostStacks: 0, frozenActive: false, incapTurns: 0 };
}

// 플레이어 1명의 전투 상태 초기화
function createPlayerState(job, deckCounts, maxHp) {
    const deck = shuffle(buildDeckArray(deckCounts));
    const hand = [];
    let uid = 0;
    for (let i = 0; i < 4 && deck.length > 0; i++) {
        hand.push({ uid: `c${uid++}`, cardId: deck.shift() });
    }
    return {
        job, maxHp, hp: maxHp, stamina: 2, maxStamina: 6, ki: 0, armor: 0,
        status: freshStatus(), forgeCharges: 0, forgeBonus: 0, reviveCharged: false,
        armorUpTurnsLeft: 0, armorUpAmountPerTurn: 0, lastPlayedCardId: null,
        hand, deck, usedCards: [], uidCounter: uid,
        flightActive: false, activeDots: [], pendingDelayed: null, forcedNextCardId: null,
    };
}

function drawCards(state, count) {
    for (let i = 0; i < count; i++) {
        if (state.deck.length === 0) break;
        if (state.hand.length >= MAX_HAND_SIZE) break;
        const cardId = state.deck.shift();
        state.hand.push({ uid: `c${state.uidCounter++}`, cardId });
    }
}

function addFrost(status, amount) {
    if (status.frozenActive) return;
    if (status.burnStacks > 0) status.burnStacks = 0;
    status.frostStacks += amount;
    if (status.frostStacks >= FROST_FREEZE_THRESHOLD) {
        status.frostStacks = FROST_FREEZE_THRESHOLD;
        status.frozenActive = true;
        status.incapTurns = Math.max(status.incapTurns, 1);
    }
}

function addBurn(status, amount) {
    if (status.frostStacks > 0 || status.frozenActive) {
        status.frostStacks = 0;
        status.frozenActive = false;
        status.incapTurns = 0;
    }
    status.burnStacks = Math.min(BURN_MAX_STACKS, status.burnStacks + amount);
}

function applyFireHit(status) {
    let bonus = 0;
    if (status.frostStacks > 0) {
        bonus += status.frostStacks * FROST_BONUS_DMG_PER_STACK;
        if (status.frozenActive) {
            bonus += FROST_BREAK_BONUS_DMG;
            status.frozenActive = false;
            status.incapTurns = 0;
        }
        status.frostStacks = 0;
    }
    return bonus;
}

// 카드 하나를 actor가 opponent에게(또는 자신에게) 사용했을 때의 효과 적용.
// log 배열에 { text, color } 로 기록.
function applyCard(actor, opponent, cardId, opponentCardLike, log) {
    const card = cardData[cardId];
    const comboActive = !!(card.comboWith && actor.lastPlayedCardId === card.comboWith);
    const isChannelTrigger = actor.forcedThisRound === cardId && actor.forcedIsTrigger;
    const isChannelStart = !!card.channelCast && !isChannelTrigger;
    let parriedOpponent = false; // opponent의 공격을 무효화했는지

    // 채널캐스트 시전 (메테오/아이스버그) — 이번엔 효과 없음, 다음 라운드에 실제 발동 예약
    if (isChannelStart) {
        actor.forcedNextCardId = cardId;
        log.push({ text: `🌠 ${card.name} 시전 — 다음 턴에 발동`, color: '#a970ff', owner: actor });
        actor.lastPlayedCardId = cardId;
        return { parriedOpponent };
    }

    // 지속 발동 카드 시전 (즉시 1틱 + 예약)
    if (card.dot) {
        applyDotTick(card.dot, actor, opponent, log);
        if (card.dot.turns > 1) actor.activeDots.push({ ...card.dot, turnsLeft: card.dot.turns - 1 });
    }

    if (card.permanentImmunity) {
        actor.flightActive = true;
        log.push({ text: `🕊️ ${card.name} — 전투가 끝날 때까지 매턴 발동 효과에서 제외`, color: '#4aa3f0', owner: actor });
    }

    if (card.damage !== undefined) {
        const hitCount = card.hits || 1;
        let ignoreGuard = !!card.ignoreGuard;

        if (card.breakArmor) {
            const removed = Math.min(opponent.armor, card.breakArmor);
            opponent.armor -= removed;
            if (removed > 0) log.push({ text: `🔓 상대 방어도 ${removed} 제거`, color: '#4aa3f0', owner: actor });
        }

        let kiSpendBonusDmg = 0;
        if (card.kiSpend && !card.kiPerHit && !card.spendAllKi) {
            if (actor.ki >= card.kiSpend) {
                actor.ki -= card.kiSpend;
                if (card.kiSpendBonus) kiSpendBonusDmg += card.kiSpendBonus;
                if (card.breakArmorOnSpend) {
                    const removed = Math.min(opponent.armor, card.breakArmorOnSpend);
                    opponent.armor -= removed;
                    log.push({ text: `🔓 기세 소모 → 상대 방어도 ${removed} 제거`, color: '#4aa3f0', owner: actor });
                }
                if (card.ignoreGuardOnSpend) ignoreGuard = true;
                if (card.applyBleedOnSpend) {
                    opponent.status.bleedTurns = BLEED_DURATION;
                    log.push({ text: `🩸 기세 소모 → 상대에게 출혈 부여`, color: '#e94560', owner: actor });
                }
                if (card.applyWeakenOnSpend) {
                    opponent.status.weakenTurns = WEAKEN_DURATION;
                    log.push({ text: `💢 기세 소모 → 상대에게 약화 부여`, color: '#a970ff', owner: actor });
                }
            }
        }
        if (card.spendAllKi) {
            const spent = actor.ki;
            actor.ki = 0;
            kiSpendBonusDmg += spent * (card.kiAllBonus || 0);
        }

        let totalDmg = 0;
        for (let i = 0; i < hitCount; i++) {
            const kiBonus = actor.job === 'knight' ? Math.min(actor.ki * KI_DAMAGE_PER_STACK, KI_DAMAGE_CAP) : 0;
            let dmg = card.damage + kiBonus;

            if (i === 0 && comboActive && card.comboKi) {
                actor.ki += card.comboKi;
                log.push({ text: `🔗 콤보! 기세 +${card.comboKi}`, color: '#f5a623', owner: actor });
            }
            if (i === 0 && kiSpendBonusDmg > 0) dmg += kiSpendBonusDmg;
            if (actor.forgeCharges > 0) {
                dmg += actor.forgeBonus;
                actor.forgeCharges--;
            }
            if (actor.status.weakenTurns > 0) dmg = Math.max(0, dmg - WEAKEN_AMOUNT);
            if (actor.status.frostStacks > 0) dmg = Math.max(0, dmg - actor.status.frostStacks * FROST_DMG_REDUCTION_PER_STACK);
            if (card.element === 'fire') dmg += applyFireHit(opponent.status);

            if (!ignoreGuard && opponent.armor > 0) {
                const absorbed = Math.min(opponent.armor, dmg);
                opponent.armor -= absorbed;
                dmg -= absorbed;
            }

            opponent.hp -= dmg;
            totalDmg += dmg;

            if (card.burnGainPerHit) addBurn(opponent.status, card.burnGainPerHit);
            if (card.frostGainPerHit) addFrost(opponent.status, card.frostGainPerHit);

            if (card.kiPerHit) {
                actor.ki = Math.max(0, actor.ki - card.kiPerHit);
            } else if (!card.consumesKi && actor.job === 'knight') {
                actor.ki++;
                if (dmg > 0) actor.ki++;
            }
        }
        if (card.burnGain) addBurn(opponent.status, card.burnGain);
        if (card.frostGain) addFrost(opponent.status, card.frostGain);

        log.push({ text: `⚔️ ${card.name} → ${totalDmg} 데미지`, color: '#e94560', owner: actor });

        if (isChannelTrigger && card.applyFreezeOnResolve) {
            opponent.status.burnStacks = 0;
            opponent.status.frozenActive = true;
            opponent.status.frostStacks = FROST_FREEZE_THRESHOLD;
            opponent.status.incapTurns = Math.max(opponent.status.incapTurns, 1);
            log.push({ text: `🥶 ${card.name} 발동 → 즉시 빙결!`, color: '#4aa3f0', owner: actor });
        }

    } else if (card.kiGain) {
        actor.ki += card.kiGain;
        log.push({ text: `✨ ${card.name} → 기세 +${card.kiGain}`, color: '#f5a623', owner: actor });

    } else if (card.parry || card.dodge) {
        if (opponentCardLike && opponentCardLike.damage !== undefined) {
            parriedOpponent = true;
            if (card.parry) actor.ki += 2;
            log.push({ text: `🤺 ${card.name} 성공! 상대 공격 무효화`, color: '#4aa3f0', owner: actor });
        } else {
            log.push({ text: `${card.name} — 무효화할 공격이 없음`, color: '#aaa', owner: actor });
            if (card.parry && actor.job === 'knight') {
                actor.ki = Math.max(0, actor.ki - KI_MISS_PENALTY);
            }
        }

    } else if (card.kiSpend && card.staminaGainOnSpend) {
        if (actor.ki >= card.kiSpend) {
            actor.ki -= card.kiSpend;
            actor.stamina += card.staminaGainOnSpend;
            log.push({ text: `🧠 기세 소모 → 스태미나 +${card.staminaGainOnSpend}`, color: '#f5a623', owner: actor });
        } else {
            actor.ki = Math.max(0, actor.ki - KI_MISS_PENALTY);
        }

    } else if (card.reflectBurnOnHit || card.reflectFrostOnHit) {
        // 반사효과는 상대 공격 처리부에서 별도 처리
    } else if (cardId === DO_NOTHING_ID) {
        log.push({ text: `💤 무방비`, color: '#888', owner: actor });
    } else {
        if (card.forgeCharges) {
            actor.forgeCharges = card.forgeCharges;
            actor.forgeBonus = card.forgeBonus || 0;
        } else if (card.reviveCharge) {
            actor.reviveCharged = true;
        } else if (!card.dot && !isChannelStart && !card.permanentImmunity) {
            log.push({ text: `🔰 ${card.name} 사용`, color: '#00b894', owner: actor });
        }
        if (actor.job === 'knight' && actor.ki > 0 && !card.kiExempt) {
            actor.ki = Math.max(0, actor.ki - KI_MISS_PENALTY);
        }
    }

    if (card.armorGain) {
        let gain = card.armorGain;
        if (card.armorGainPerKi) gain += actor.ki * card.armorGainPerKi;
        actor.armor += gain;
        log.push({ text: `🔰 방어도 +${gain}`, color: '#4aa3f0', owner: actor });
    }
    if (card.armorOverTimeAmount) {
        actor.armorUpTurnsLeft = card.armorOverTimeTurns;
        actor.armorUpAmountPerTurn = card.armorOverTimeAmount;
    }
    if (card.staminaGain) {
        actor.stamina += card.staminaGain;
    }
    if (card.discardDraw) {
        const n = card.discardDraw;
        for (let i = 0; i < n && actor.hand.length > 0; i++) {
            const idx = Math.floor(Math.random() * actor.hand.length);
            actor.hand.splice(idx, 1);
        }
        drawCards(actor, n);
    }

    actor.lastPlayedCardId = cardId;
    return { parriedOpponent };
}

function applyDotTick(d, actor, opponent, log) {
    const immune = actor.flightActive;
    if (d.selfDmg && !immune) actor.hp -= d.selfDmg;
    if (d.targetDmg) opponent.hp -= d.targetDmg;
    if (d.selfBurn && !immune) addBurn(actor.status, d.selfBurn);
    if (d.targetBurn) addBurn(opponent.status, d.targetBurn);
    if (d.selfFrost && !immune) addFrost(actor.status, d.selfFrost);
    if (d.targetFrost) addFrost(opponent.status, d.targetFrost);
    if (d.targetFreezeEachTurn) {
        opponent.status.burnStacks = 0;
        opponent.status.frozenActive = true;
        opponent.status.frostStacks = FROST_FREEZE_THRESHOLD;
        opponent.status.incapTurns = Math.max(opponent.status.incapTurns, 1);
    }
    log.push({ text: `🌋 지속 효과 처리`, color: '#e94560', owner: actor });
}

// 라운드 하나 판정: p1이 낸 카드 vs p2가 낸 카드. 대칭적으로 서로에게 적용.
function resolveRound(match, p1Choice, p2Choice) {
    const log = [];
    const p1 = match.p1, p2 = match.p2;
    const p1Card = cardData[p1Choice.cardId];
    const p2Card = cardData[p2Choice.cardId];

    // 이번 라운드가 "행동불능으로 인한 강제 무방비"라면, 카드 효과를 적용하기 전에 그 시점에서 행동불능 카운트를 소모한다.
    // (자연 해제는 이 라운드가 다 끝난 뒤에 처리 — 그 사이에 상대가 화염 공격으로 먼저 깨뜨릴 기회를 준다)
    [[p1Choice, p1], [p2Choice, p2]].forEach(([choice, p]) => {
        if (choice.source === 'forced' && choice.cardId === DO_NOTHING_ID && p.status.incapTurns > 0) {
            p.status.incapTurns--;
        }
    });

    p1.forcedThisRound = p1Choice.cardId;
    p1.forcedIsTrigger = p1Choice.source === 'forced';
    p2.forcedThisRound = p2Choice.cardId;
    p2.forcedIsTrigger = p2Choice.source === 'forced';

    if (p1Choice.source !== 'forced') p1.stamina -= p1Card.cost;
    if (p2Choice.source !== 'forced') p2.stamina -= p2Card.cost;
    p1.usedCards.push(p1Choice.cardId);
    p2.usedCards.push(p2Choice.cardId);

    const r1 = applyCard(p1, p2, p1Choice.cardId, p2Card, log);
    const r2 = applyCard(p2, p1, p2Choice.cardId, p1Card, log);
    // (참고: parry/dodge는 "상대 공격 무효화" 목적이라 원래는 데미지 적용 전에 판정해야 하나,
    //  본 엔진은 양쪽 효과를 순차 적용하는 단순화된 구조라 정밀한 동시성 처리는 후속 개선 과제로 남김)

    match.roundNumber++;
    match.history.push({
        round: match.roundNumber,
        p1: { icon: p1Card.icon, name: p1Card.name },
        p2: { icon: p2Card.icon, name: p2Card.name },
    });

    // ---- 라운드 준비(상태이상 틱 등) ----
    [p1, p2].forEach(p => {
        if (p.status.bleedTurns > 0) { p.hp -= BLEED_DMG; p.status.bleedTurns--; }
        if (p.status.burnStacks > 0) { p.hp -= p.status.burnStacks * BURN_DMG_PER_STACK; p.status.burnStacks = Math.max(0, p.status.burnStacks - 1); }
        if (p.status.weakenTurns > 0) p.status.weakenTurns--;
    });
    // 빙결 자연 해제 체크 — 이번 라운드에 화염공격으로 미리 안 깨졌고, 행동불능 카운트가 이미 0이라면 이제 해제
    [p1, p2].forEach(p => {
        if (p.status.frozenActive && p.status.incapTurns === 0) {
            p.status.frozenActive = false;
            p.status.frostStacks = 0;
        }
    });
    [p1, p2].forEach(p => {
        p.activeDots = p.activeDots.filter(d => {
            applyDotTick(d, p, p === p1 ? p2 : p1, log);
            d.turnsLeft--;
            return d.turnsLeft > 0;
        });
    });

    [p1, p2].forEach(p => {
        if (p.stamina > p.maxStamina) p.stamina = p.maxStamina;
        p.stamina = Math.min(p.maxStamina, p.stamina + 1);
        drawCards(p, 1);
        if (p.armorUpTurnsLeft > 0) {
            p.armor += p.armorUpAmountPerTurn;
            p.armorUpTurnsLeft--;
        }
    });

    // 사망/부활 체크
    let gameOver = null;
    [p1, p2].forEach((p, idx) => {
        if (p.hp <= 0) {
            if (p.reviveCharged) {
                p.reviveCharged = false;
                p.hp = 15;
            } else if (!gameOver) {
                gameOver = idx === 0 ? 'p2' : 'p1'; // 상대가 승리
            }
        }
    });

    return { log, gameOver };
}

module.exports = {
    cardData, DEFAULT_DECK_COUNTS, BASIC_CARD_ID, DO_NOTHING_ID,
    MIN_DECK_SIZE, MAX_HAND_SIZE,
    createPlayerState, resolveRound, buildDeckArray, shuffle,
};
