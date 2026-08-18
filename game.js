// ===================== 사운드 (외부 파일 없이 Web Audio API로 직접 합성) =====================
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

function createNoiseBuffer(ctx, duration) {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    return buffer;
}

function playCardSound() {
    const ctx = getAudioCtx();
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.1);
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(3000, ctx.currentTime);
    bandpass.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    noise.connect(bandpass).connect(gain).connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + 0.1);
}

function playHitSound() {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2000, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
    noise.stop(now + 0.12);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.1);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.25, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
}

function playBlockSound() {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.2, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    noise.connect(filter).connect(noiseGain).connect(ctx.destination);
    noise.start();
    noise.stop(now + 0.1);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.22);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.3, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
}

// ===================== 카드 데이터 =====================
// job: 'knight' | 'mage' | 'shared' — 어느 덱 편집 화면에 노출될지
// grade: 'common'(일반/갈색) | 'rare'(레어/파랑) | 'unique'(유니크/초록) | 'legend'(레전드/金주황)
// consumesKi: true면 카드 설명란 위에 빨간 동그라미 마커(기세 소모 표시)가 붙음 — 기사 전용 개념
// element: 'fire' | 'ice' — 마법사 카드의 속성 상호작용(동상 해제/빙결 해제 등) 판정용
const cardData = {
    // ===== 기사(Knight) 전용 =====
    slash: {
        name: '상단베기', type: 'attack', job: 'knight', grade: 'common', cost: 1, icon: '⚔️',
        desc: '5 데미지 (하단베기 직후 기세+1)',
        damage: 5, comboWith: 'lowSlash', comboKi: 1,
    },
    lowSlash: {
        name: '하단베기', type: 'attack', job: 'knight', grade: 'common', cost: 1, icon: '🗡️',
        desc: '5 데미지 (상단베기 직후 기세+1)',
        damage: 5, comboWith: 'slash', comboKi: 1,
    },
    shieldBash: {
        name: '방패치기', type: 'attack', job: 'knight', grade: 'rare', cost: 1, icon: '🛡️',
        desc: '4 데미지 + 방어도 4',
        damage: 4, armorGain: 4,
    },
    handleSmash: {
        name: '손잡이 내려찍기', type: 'attack', job: 'knight', grade: 'unique', cost: 1, icon: '🔨',
        desc: '3 데미지 + 적 방어도 8 제거',
        damage: 3, breakArmor: 8,
    },
    thrust: {
        name: '찌르기', type: 'attack', job: 'knight', grade: 'common', cost: 2, icon: '🔱',
        desc: '12 데미지',
        damage: 12,
    },
    offbeatThrust: {
        name: '엇박 찌르기', type: 'attack', job: 'knight', grade: 'rare', cost: 2, icon: '💫',
        desc: '10 데미지 (적 방어 무시)',
        damage: 10, ignoreGuard: true,
    },
    tripleSlash: {
        name: '3연 베기', type: 'attack', job: 'knight', grade: 'unique', cost: 2, icon: '⚡',
        desc: '2 데미지 x 3회 (매 타격마다 기세 적용)',
        damage: 2, hits: 3,
    },
    heavySlam: {
        name: '내려치기', type: 'attack', job: 'knight', grade: 'common', cost: 3, icon: '💥',
        desc: '20 데미지',
        damage: 20,
    },
    kiSlash: {
        name: '기세의 참격', type: 'attack', job: 'knight', grade: 'rare', cost: 1, icon: '🌀',
        desc: '5 데미지 (기세 1 소모 시 +5 데미지, 기세 획득 없음)',
        damage: 5, kiSpend: 1, kiSpendBonus: 5, consumesKi: true,
    },
    stormRush: {
        name: '폭풍의 난무', type: 'attack', job: 'knight', grade: 'legend', cost: 2, icon: '🌪️',
        desc: '3 데미지 x 5회 (매 타격마다 기세 1 소모, 기세 획득 없음)',
        damage: 3, hits: 5, kiPerHit: 1, consumesKi: true,
    },
    guardBreak: {
        name: '가드 파괴', type: 'attack', job: 'knight', grade: 'rare', cost: 2, icon: '🔓',
        desc: '10 데미지 (기세 2 소모 시 적 방어도 12 제거, 기세 획득 없음)',
        damage: 10, kiSpend: 2, breakArmorOnSpend: 12, consumesKi: true,
    },
    swiftStrike: {
        name: '쾌도일섬', type: 'attack', job: 'knight', grade: 'unique', cost: 2, icon: '🩸',
        desc: '15 데미지 (기세 2 소모 시 적에게 출혈+약화 부여, 기세 획득 없음)',
        damage: 15, kiSpend: 2, applyBleedOnSpend: true, applyWeakenOnSpend: true, consumesKi: true,
    },
    crossSlash: {
        name: '십자 베기', type: 'attack', job: 'knight', grade: 'rare', cost: 3, icon: '✖️',
        desc: '12 데미지 x 2회 (매 타격마다 기세 1 소모, 기세 획득 없음)',
        damage: 12, hits: 2, kiPerHit: 1, consumesKi: true,
    },
    finalBlow: {
        name: '최후의 일격', type: 'attack', job: 'knight', grade: 'legend', cost: 4, icon: '☠️',
        desc: '20 데미지 (모든 기세 소모, 기세 1당 +4 데미지, 기세 획득 없음)',
        damage: 20, spendAllKi: true, kiAllBonus: 4, consumesKi: true,
    },
    chivalry: {
        name: '기사도 정신', type: 'buff', job: 'knight', grade: 'common', cost: 1, icon: '✨',
        desc: '기세 2 획득 (기세 유지)',
        kiGain: 2, kiExempt: true,
    },
    rationalJudgement: {
        name: '이성적 판단', type: 'buff', job: 'knight', grade: 'common', cost: 1, icon: '🧠',
        desc: '기세 2 소모하여 스태미나 2 획득',
        kiSpend: 2, staminaGainOnSpend: 2, consumesKi: true,
    },
    weaponForge: {
        name: '무기 재련', type: 'buff', job: 'knight', grade: 'common', cost: 1, icon: '🔧',
        desc: '다음 공격 카드 3회, 데미지 +2',
        forgeCharges: 3, forgeBonus: 2,
    },

    // ===== 마법사(Mage) 전용 =====
    fireBall: {
        name: '파이어 볼', type: 'attack', job: 'mage', grade: 'common', cost: 1, icon: '🔥',
        desc: '5 데미지 (적에게 화상 스택 2 추가)',
        damage: 5, element: 'fire', burnGain: 2,
    },
    iceBall: {
        name: '아이스 볼', type: 'attack', job: 'mage', grade: 'common', cost: 1, icon: '❄️',
        desc: '2 데미지 (적에게 동상 스택 1 추가)',
        damage: 2, element: 'ice', frostGain: 1,
    },
    fireShield: {
        name: '화염 방패', type: 'defense', job: 'mage', grade: 'common', cost: 1, icon: '🔥🛡️',
        desc: '방어도 5 획득. 적 공격 시 화상 스택 2 추가',
        armorGain: 5, reflectBurnOnHit: 2,
    },
    iceShield: {
        name: '얼음 방패', type: 'defense', job: 'mage', grade: 'common', cost: 1, icon: '❄️🛡️',
        desc: '방어도 5 획득. 적 공격 시 동상 스택 1 추가',
        armorGain: 5, reflectFrostOnHit: 1,
    },
    teleport: {
        name: '텔레포트', type: 'buff', job: 'mage', grade: 'rare', cost: 1, icon: '🌀',
        desc: '적이 공격 카드를 냈다면 완전히 무효화',
        dodge: true,
    },
    fireBreath: {
        name: '파이어 브레스', type: 'attack', job: 'mage', grade: 'common', cost: 2, icon: '🐲',
        desc: '12 데미지 (적에게 화상 스택 2 추가)',
        damage: 12, element: 'fire', burnGain: 2,
    },
    fireBarrage: {
        name: '집속 화염탄', type: 'attack', job: 'mage', grade: 'legend', cost: 2, icon: '☄️',
        desc: '2 데미지 x 6회 (각 타격이 화상 스택 부여)',
        damage: 2, hits: 6, element: 'fire', burnGainPerHit: 1,
    },
    hellstorm: {
        name: '불지옥', type: 'attack', job: 'mage', grade: 'common', cost: 2, icon: '🌋',
        desc: '(사용 턴 포함) 4턴간 턴 시작 시 나와 적 모두 3데미지 + 화상 스택 2 획득',
        element: 'fire', dot: { turns: 4, selfDmg: 3, targetDmg: 3, selfBurn: 2, targetBurn: 2 },
    },
    iceTime: {
        name: '아이스 타임', type: 'attack', job: 'mage', grade: 'common', cost: 2, icon: '🧊',
        desc: '(사용 턴 포함) 4턴간 턴 시작 시 나와 적 모두 2데미지 + 동상 스택 1 획득',
        element: 'ice', dot: { turns: 4, selfDmg: 2, targetDmg: 2, selfFrost: 1, targetFrost: 1 },
    },
    iceShard: {
        name: '아이스 샤드', type: 'attack', job: 'mage', grade: 'unique', cost: 2, icon: '🧊',
        desc: '3 데미지 x 3회 (각 타격이 동상 스택 부여)',
        damage: 3, hits: 3, element: 'ice', frostGainPerHit: 1,
    },
    flight: {
        name: '비행', type: 'buff', job: 'mage', grade: 'rare', cost: 3, icon: '🕊️',
        desc: '전투가 끝날 때까지 매턴 발동하는 카드 효과에서 제외',
        permanentImmunity: true,
    },
    meteor: {
        name: '메테오', type: 'attack', job: 'mage', grade: 'rare', cost: 3, icon: '🌠',
        desc: '1턴 후 발동. 30 데미지',
        damage: 30, element: 'fire', channelCast: true,
    },
    iceBug: {
        name: '아이스 버그', type: 'attack', job: 'mage', grade: 'unique', cost: 3, icon: '🐛',
        desc: '1턴 후 발동. 15 데미지와 그 즉시 빙결 상태 부여',
        damage: 15, element: 'ice', channelCast: true, applyFreezeOnResolve: true,
    },
    hellfire: {
        name: '헬파이어', type: 'attack', job: 'mage', grade: 'legend', cost: 4, icon: '🔥👹',
        desc: '(사용 턴 포함) 5턴간 턴 시작 시 적에게 10 데미지',
        element: 'fire', dot: { turns: 5, targetDmg: 10 },
    },
    absoluteZero: {
        name: '앱솔루트 제로', type: 'attack', job: 'mage', grade: 'legend', cost: 5, icon: '🥶',
        desc: '(사용 턴 포함) 3턴간 턴 시작 시 적에게 빙결 상태 부여',
        element: 'ice', dot: { turns: 3, targetFreezeEachTurn: true },
    },

    // ===== 공용 카드 (기사/마법사 둘 다 편집 가능) =====
    patience: {
        name: '인내', type: 'defense', job: 'shared', grade: 'common', cost: 1, icon: '🙏',
        desc: '방어도 5 + 스태미나 2 회복',
        armorGain: 5, staminaGain: 2,
    },
    armorUp: {
        name: '갑옷 강화', type: 'defense', job: 'shared', grade: 'common', cost: 1, icon: '🧰',
        desc: '즉시 방어도 3 + 다음 2턴 시작 시 방어도 3씩 추가 (총 9)',
        armorGain: 3, armorOverTimeAmount: 3, armorOverTimeTurns: 2,
    },
    regroup: {
        name: '재정비', type: 'defense', job: 'shared', grade: 'common', cost: 1, icon: '🔄',
        desc: '방어도 2 + 카드 1장 버리고 1장 드로우',
        armorGain: 2, discardDraw: 1,
    },
    defenseStance: {
        name: '방어 태세', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '🛡️',
        desc: '방어도 13 획득',
        armorGain: 13,
    },
    counterStance: {
        name: '역공 태세', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '⚔️',
        desc: '방어도 10 획득 (기세 1당 방어도 1 추가)',
        armorGain: 10, armorGainPerKi: 1,
    },
    parry: {
        name: '패링', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '🤺',
        desc: '적이 공격 카드를 냈다면 무효화 + 기세 2 획득',
        parry: true,
    },
    lastStand: {
        name: '마지막 저항', type: 'defense', job: 'shared', grade: 'common', cost: 3, icon: '🩸',
        desc: '방어도 25 획득 (HP 20 이하일 때만 사용 가능)',
        armorGain: 25, requireLowHp: 20,
    },
    undying: {
        name: '불사의 정신', type: 'defense', job: 'shared', grade: 'common', cost: 2, icon: '💀',
        desc: '사망 시 HP 15로 부활 (1회성)',
        reviveCharge: true,
    },
    meditation: {
        name: '명상', type: 'buff', job: 'shared', grade: 'common', cost: 2, icon: '🧘',
        desc: '스태미나 3 획득',
        staminaGain: 3,
    },
    tacticsChange: {
        name: '전술 변경', type: 'buff', job: 'shared', grade: 'common', cost: 1, icon: '🔀',
        desc: '카드 3장 버리고 3장 드로우',
        discardDraw: 3,
    },

    // ===== 기본 카드 (덱 밖 고정 슬롯, 두 직업 공용) =====
    guard: {
        name: '가드', type: 'defense', job: 'shared', grade: 'common', cost: 0, icon: '🛡️',
        desc: '방어도 5 획득',
        armorGain: 5,
    },

    // ===== 시스템 전용 카드 (덱 편집 대상 아님, 행동불능 시 강제 발동) =====
    doNothing: {
        name: '무방비', type: 'defense', job: 'system', grade: 'common', cost: 0, icon: '💤',
        desc: '아무것도 하지 않습니다',
    },
};

const BASIC_CARD_IDS = { knight: 'guard', mage: 'guard' }; // 직업별 기본 카드 (덱 밖 고정 슬롯) — 현재는 둘 다 가드 공용
function getBasicCardId() { return BASIC_CARD_IDS[currentJob]; }
const DO_NOTHING_ID = 'doNothing';

// 직업별 기본(추천) 덱 구성 — 덱 편집 화면의 초기값이자 "기본값으로" 버튼이 복원하는 값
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

// 현재 플레이어가 편집 중인 덱 구성 (직업별로 독립적으로 보관)
let customDeckCounts = {
    knight: { ...DEFAULT_DECK_COUNTS.knight },
    mage: { ...DEFAULT_DECK_COUNTS.mage },
};

function buildDeckArray(counts) {
    const arr = [];
    Object.keys(counts).forEach(cardId => {
        for (let i = 0; i < counts[cardId]; i++) arr.push(cardId);
    });
    return arr;
}

// 몬스터 데이터 (종류별 HP + 패턴)
const monsterData = {
    goblin: {
        name: '고블린',
        emoji: '👺',
        hp: 60,
        patterns: [
            { name: '휘두르기', icon: '🪓', damage: 5, prob: 0.4, desc: '플레이어에게 5 데미지' },
            { name: '가드', icon: '🛡️', reduce: 3, prob: 0.3, desc: '받는 데미지 3 감소' },
            { name: '내려치기', icon: '⚔️', damage: 8, prob: 0.3, desc: '플레이어에게 8 데미지' },
        ],
    },
    orc: {
        name: '오크 전사',
        emoji: '🧌',
        hp: 90,
        patterns: [
            { name: '휘두르기', icon: '🪓', damage: 10, prob: 0.4, desc: '플레이어에게 10 데미지' },
            { name: '웅크리기', icon: '🛡️', armorGain: 5, prob: 0.4, desc: '방어도 5 획득' },
            { name: '사자후', icon: '🦁', damage: 15, applyWeaken: true, prob: 0.2, desc: '플레이어에게 15 데미지 + 약화 부여' },
        ],
        rageThreshold: 0.5,
        rageBonus: 4,
    },
};

// ===================== 상태이상 상수 =====================
const WEAKEN_DURATION = 3;      // 약화: 3턴동안 해당 진영이 주는 데미지 감소
const WEAKEN_AMOUNT = 2;
const BLEED_DURATION = 3;       // 출혈: 3턴동안 매 턴 시작 시 고정 데미지
const BLEED_DMG = 3;
const BURN_MAX_STACKS = 10;     // 화상: 스택당 매턴 시작시 2데미지, 틱 후 스택 1 감소
const BURN_DMG_PER_STACK = 1;
const FROST_FREEZE_THRESHOLD = 5; // 동상 5스택 -> 빙결
const FROST_BONUS_DMG_PER_STACK = 2; // 동상 상태에 화염공격 적중 시 스택당 추가데미지
const FROST_DMG_REDUCTION_PER_STACK = 1; // 동상 걸린 쪽이 주는 데미지, 스택 1당 -1
const FROST_BREAK_BONUS_DMG = 15;    // 빙결 상태에 화염공격 적중 시 추가데미지 + 즉시 해제

const KI_DAMAGE_PER_STACK = 1;
const KI_DAMAGE_CAP = 5;
const KI_MISS_PENALTY = 2;

const MAX_HAND_SIZE = 6;
const MIN_DECK_SIZE = 4;

// ===================== 게임 상태 =====================
let currentJob = 'knight'; // 'knight' | 'mage'
let playerHp = 80, playerMaxHp = 80;
let monsterHp = 60, monsterMaxHp = 60;
let stamina = 2, maxStamina = 6;
let ki = 0;                 // 기사 전용 자원
let playerArmor = 0;
let lastPlayedCardId = null;
let hand = [];
let deck = [];
let previousHandUids = [];
let uidCounter = 0;
let selected = null; // { source:'hand'|'basic'|'forced', index, cardId }
let isProcessing = false;
let monsterGuard = 0;
let monsterArmor = 0;
let currentMonsterId = 'goblin';
let forgeCharges = 0, forgeBonus = 0;
let playerReviveCharged = false;
let armorUpTurnsLeft = 0, armorUpAmountPerTurn = 0;
let usedCards = []; // 사용한 카드 더미(좌측 UI)

// 상태이상 — 플레이어/몬스터 양쪽 다 동일 구조로 관리
function freshStatus() {
    return {
        bleedTurns: 0,      // 출혈 남은 턴
        weakenTurns: 0,     // 약화 남은 턴 (본인이 주는 데미지 감소)
        burnStacks: 0,      // 화상 스택
        frostStacks: 0,     // 동상 스택
        frozenActive: false,// 빙결 상태 여부
        incapTurns: 0,      // 이번 다음 라운드에 행동 불능(무방비 강제)인지
    };
}
let playerStatus = freshStatus();
let monsterStatus = freshStatus();

let activeDots = [];      // 지속 발동 카드(불지옥/아이스타임/헬파이어/앱솔루트제로)의 "남은" 틱들
let forcedNextCardId = null; // 다음 라운드에 (선택 없이) 강제로 자동 발동할 카드 id
let flightActive = false;   // 비행 — 발동 시 전투가 끝날 때까지 매턴 발동 효과 영구 면역

let roundHistory = []; // [{round, player:{icon,name}, monster:{icon,name}}]
let roundNumber = 0;

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// ===================== 직업 선택 =====================
function selectJob(job) {
    currentJob = job;
    document.getElementById('jobSelectScreen').style.display = 'none';
    document.getElementById('startScreen').style.display = 'flex';
    const jobLabel = job === 'knight' ? '⚔️ 기사' : '🔮 마법사';
    document.getElementById('startScreenJobLabel').innerText = jobLabel;
    document.getElementById('playerNameLabel').innerText = job === 'knight' ? '기사' : '마법사';
    renderDeckEditor();
}

function backToJobSelect() {
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('jobSelectScreen').style.display = 'flex';
}

function init(monsterId) {
    currentMonsterId = monsterId;
    const monster = monsterData[currentMonsterId];
    isProcessing = false;
    selected = null;
    pendingSubmitRect = null;

    const hpInput = document.getElementById('playerHpInput');
    const customPlayerMaxHp = Math.max(1, parseInt(hpInput.value, 10) || playerMaxHp);
    playerMaxHp = customPlayerMaxHp;

    const monsterHpInput = document.querySelector(`.monster-hp-input[data-monster="${monsterId}"]`);
    const customMonsterMaxHp = Math.max(1, parseInt(monsterHpInput.value, 10) || monster.hp);

    playerHp = playerMaxHp;
    monsterHp = customMonsterMaxHp;
    monsterMaxHp = customMonsterMaxHp;
    stamina = 2;
    ki = 0;
    playerArmor = 0;
    lastPlayedCardId = null;
    monsterGuard = 0;
    monsterArmor = 0;
    forgeCharges = 0;
    forgeBonus = 0;
    playerReviveCharged = false;
    armorUpTurnsLeft = 0;
    armorUpAmountPerTurn = 0;
    usedCards = [];
    playerStatus = freshStatus();
    monsterStatus = freshStatus();
    activeDots = [];
    forcedNextCardId = null;
    flightActive = false;
    roundHistory = [];
    roundNumber = 0;

    deck = shuffle(buildDeckArray(customDeckCounts[currentJob]));
    hand = [];
    previousHandUids = [];
    drawCards(4);

    document.getElementById('monsterName').innerText = monster.name;
    document.getElementById('monsterImage').innerText = monster.emoji;
    document.getElementById('patternTooltip').innerText = `${monster.patterns.length}종류 패턴 (클릭해서 보기)`;

    updateUI();
    addLog(`${monster.name}과의 전투 시작!`, '#c9a84c');
}

function drawCards(count) {
    for (let i = 0; i < count; i++) {
        if (deck.length === 0) break;
        if (hand.length >= MAX_HAND_SIZE) break;
        const cardId = deck.shift();
        hand.push({ uid: `c${uidCounter++}`, cardId });
    }
}

// ===================== UI 업데이트 =====================
function updateUI() {
    updateHpBar('playerHpBar', 'playerHp', 'playerHpMax', playerHp, playerMaxHp);
    updateHpBar('monsterHpBar', 'monsterHp', 'monsterHpMax', monsterHp, monsterMaxHp);
    document.getElementById('staminaText').innerText = stamina;
    document.getElementById('staminaMaxText').innerText = maxStamina;
    document.getElementById('armorText').innerText = playerArmor;
    document.getElementById('deckCountText').innerText = deck.length;
    document.getElementById('usedCountText').innerText = usedCards.length;
    document.getElementById('monsterArmorText').innerText = monsterArmor;

    const kiRow = document.getElementById('kiResourceDisplay');
    if (currentJob === 'knight') {
        kiRow.style.display = 'inline-flex';
        document.getElementById('kiText').innerText = ki;
    } else {
        kiRow.style.display = 'none';
    }
    updateReabsorbButton();

    updateRageDisplay();
    renderStatusIcons();
    renderHistoryPile();
    renderHand();
    renderBasicCard();
}

// 재흡수 버튼 — 마법사일 때만 표시, 회수할 상태이상이 없으면 비활성 표시
function updateReabsorbButton() {
    const btn = document.getElementById('reabsorbBtn');
    if (!btn) return;
    if (currentJob !== 'mage') {
        btn.style.display = 'none';
        return;
    }
    btn.style.display = 'flex';
    const total = monsterStatusStackTotal();
    btn.classList.toggle('disabled', total <= 0 || isProcessing);
    btn.querySelector('.reabsorb-amount').innerText = total > 0 ? `+${Math.min(total, maxStamina)}` : '';
}

function monsterStatusStackTotal() {
    return monsterStatus.bleedTurns + monsterStatus.weakenTurns + monsterStatus.burnStacks + monsterStatus.frostStacks;
}

// 재흡수 — 카드/턴 소모 없이 언제든 누를 수 있는 마법사 기본 특성.
// 몬스터의 상태이상(출혈/약화/화상/동상, 구분없이 스택 1당 1)을 전부 걷어와 스태미나로 환산하고, 몬스터의 해당 상태이상은 전부 제거된다.
function useReabsorb() {
    if (currentJob !== 'mage' || isProcessing) return;
    const total = monsterStatusStackTotal();
    if (total <= 0) {
        addLog('🌊 재흡수 — 몬스터에게 걸린 상태이상이 없어 회수할 것이 없다', '#888');
        return;
    }
    const gain = Math.min(total, maxStamina);
    stamina += gain; // 초과분은 기존 스태미나 규칙대로 이번 라운드까지만 유지(다음 라운드 준비 시 최대치로 클램프)

    monsterStatus.bleedTurns = 0;
    monsterStatus.weakenTurns = 0;
    monsterStatus.burnStacks = 0;
    monsterStatus.frostStacks = 0;
    monsterStatus.frozenActive = false;
    monsterStatus.incapTurns = 0;

    addLog(`🌊 재흡수 → ${monsterData[currentMonsterId].name}의 상태이상 전부 제거, 스태미나 +${gain} (현재 ${stamina})`, '#4aa3f0');
    updateUI();
}

function updateRageDisplay() {
    const monster = monsterData[currentMonsterId];
    const rageEl = document.getElementById('rageDisplay');
    if (!rageEl) return;
    const isRaging = monster.rageThreshold && monsterHp > 0 && monsterHp <= monsterMaxHp * monster.rageThreshold;
    if (isRaging) {
        rageEl.style.display = 'inline-block';
        document.getElementById('rageTooltip').innerText =
            `HP ${Math.round(monster.rageThreshold * 100)}% 이하일 때 발동 — 모든 데미지 +${monster.rageBonus}`;
    } else {
        rageEl.style.display = 'none';
    }
}

function updateHpBar(barId, textId, maxTextId, current, max) {
    const pct = Math.max(0, (current / max) * 100);
    document.getElementById(barId).style.width = pct + '%';
    document.getElementById(textId).innerText = Math.max(0, current);
    document.getElementById(maxTextId).innerText = max;
}

function addLog(text, color = '#ccc') {
    const log = document.getElementById('battleLog');
    const el = document.createElement('div');
    el.style.color = color;
    el.innerText = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
}

// ===================== 상태 아이콘 (좌상단 플레이어 / 우상단 몬스터) =====================
const STATUS_META = {
    bleed: { icon: '🩸', label: '출혈' },
    weaken: { icon: '💢', label: '약화' },
    burn: { icon: '🔥', label: '화상' },
    frost: { icon: '❄️', label: '동상' },
    frozen: { icon: '🥶', label: '빙결' },
};

function statusIconsHtml(status) {
    const chips = [];
    if (status.bleedTurns > 0) chips.push({ ...STATUS_META.bleed, count: status.bleedTurns });
    if (status.weakenTurns > 0) chips.push({ ...STATUS_META.weaken, count: status.weakenTurns });
    if (status.burnStacks > 0) chips.push({ ...STATUS_META.burn, count: status.burnStacks });
    if (status.frozenActive) {
        chips.push({ ...STATUS_META.frozen, count: '' });
    } else if (status.frostStacks > 0) {
        chips.push({ ...STATUS_META.frost, count: status.frostStacks });
    }
    if (chips.length === 0) return '';
    return chips.map(c => `
        <div class="status-chip">
            <span class="status-chip-icon">${c.icon}</span>
            ${c.count !== '' ? `<span class="status-chip-count">${c.count}</span>` : ''}
        </div>
    `).join('');
}

function renderStatusIcons() {
    document.getElementById('playerStatusIcons').innerHTML = statusIconsHtml(playerStatus);
    document.getElementById('monsterStatusIcons').innerHTML = statusIconsHtml(monsterStatus);
}

// ===================== 카드/패턴 표시 헬퍼 =====================
function getRoleLabel(cardLike) {
    if (cardLike.type === 'attack') return '공격';
    if (cardLike.type === 'defense') return '방어';
    if (cardLike.type === 'buff') return '강화';
    if (cardLike.damage !== undefined) return '공격';
    if (cardLike.reduce !== undefined) return '방어';
    if (cardLike.armorGain !== undefined) return '방어';
    return '';
}
const ROLE_COLORS = { '공격': '#e94560', '방어': '#00b894', '강화': '#c9a84c', '패시브': '#ff6b6b' };

const GRADE_LABELS = { common: '일반', rare: '레어', unique: '유니크', legend: '레전드' };
function gradeClass(card) {
    return card.grade ? ` grade-${card.grade}` : ' grade-common';
}
// 기세 소모 카드 표시용 빨간 동그라미 마커 (설명란 맨 위)
function kiMarkHtml(card) {
    return card.consumesKi ? '<div class="ki-mark"></div>' : '';
}

function renderRevealedCard(containerId, cardLike, flip = true) {
    const { icon, name, desc } = cardLike;
    const role = getRoleLabel(cardLike);
    const container = document.getElementById(containerId);
    container.innerHTML = `
        <div class="card-slot revealed${flip ? ' flip-in' : ''}${gradeClass(cardLike)}">
            <div class="card-icon">${icon}</div>
            <div class="card-name">${name}</div>
            <div class="card-role" style="color:${ROLE_COLORS[role] || '#aaa'}">${role}</div>
            ${kiMarkHtml(cardLike)}
            <div class="card-desc">${desc}</div>
        </div>
    `;
}

function renderHand() {
    const handArea = document.getElementById('handArea');
    const currentUids = hand.map(entry => entry.uid);
    const newUids = currentUids.filter(uid => !previousHandUids.includes(uid));

    handArea.innerHTML = '';

    hand.forEach((entry, index) => {
        const card = cardData[entry.cardId];
        const notEnoughStamina = card.cost > stamina;
        const hpConditionFailed = card.requireLowHp && playerHp > card.requireLowHp;
        const notEnough = notEnoughStamina || hpConditionFailed;
        const isSelected = selected && selected.source === 'hand' && selected.index === index;
        const el = document.createElement('div');
        el.className = `card${gradeClass(card)}${notEnough ? ' disabled' : ''}${isSelected ? ' selected' : ''}`;
        el.innerHTML = `
            <div class="card-cost">${card.cost}</div>
            <div class="card-icon">${card.icon}</div>
            <div class="card-name">${card.name}</div>
            <div class="card-role" style="color:${ROLE_COLORS[getRoleLabel(card)] || '#aaa'}">${getRoleLabel(card)}</div>
            ${kiMarkHtml(card)}
            <div class="card-desc">${card.desc}</div>
        `;
        if (!notEnough && !isProcessing) {
            el.addEventListener('click', () => selectCard('hand', index, el));
        }
        handArea.appendChild(el);

        if (newUids.includes(entry.uid)) {
            animateCardDraw(el, newUids.indexOf(entry.uid) * 80);
        }
    });

    previousHandUids = currentUids;
}

function animateSlideIn(el, sourceRect, delayMs = 0) {
    const targetRect = el.getBoundingClientRect();
    const dx = (sourceRect.left + sourceRect.width / 2) - (targetRect.left + targetRect.width / 2);
    const dy = (sourceRect.top + sourceRect.height / 2) - (targetRect.top + targetRect.height / 2);

    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px) scale(0.3)`;
    el.style.opacity = '0';

    setTimeout(() => {
        playCardSound();
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                el.style.transition = 'transform 0.4s ease, opacity 0.4s ease';
                el.style.transform = 'translate(0px, 0px) scale(1)';
                el.style.opacity = '1';
            });
        });
        el.addEventListener('transitionend', () => {
            el.style.transition = '';
            el.style.transform = '';
            el.style.opacity = '';
        }, { once: true });
    }, delayMs);
}

function animateCardDraw(el, delayMs = 0) {
    const deckEl = document.getElementById('deckPile');
    if (!deckEl) return;
    animateSlideIn(el, deckEl.getBoundingClientRect(), delayMs);
}

function renderBasicCard() {
    const basicArea = document.getElementById('basicCardArea');
    const basicCardId = getBasicCardId();
    if (!basicArea || !basicCardId) return;

    const card = cardData[basicCardId];
    const isSelected = selected && selected.source === 'basic';
    const el = document.createElement('div');
    el.className = `card basic${gradeClass(card)}${isProcessing ? ' disabled' : ''}${isSelected ? ' selected' : ''}`;
    el.innerHTML = `
        <div class="card-cost">${card.cost}</div>
        <div class="card-icon">${card.icon}</div>
        <div class="card-name">${card.name}</div>
        <div class="card-role" style="color:${ROLE_COLORS[getRoleLabel(card)] || '#aaa'}">${getRoleLabel(card)}</div>
        ${kiMarkHtml(card)}
        <div class="card-desc">${card.desc}</div>
    `;
    if (!isProcessing) {
        el.addEventListener('click', () => selectCard('basic', 0, el));
    }
    basicArea.innerHTML = '';
    basicArea.appendChild(el);
}

// ===================== 카드 사용 기록 (하스스톤식 히스토리 파일) =====================
function renderHistoryPile() {
    const pile = document.getElementById('historyPile');
    if (!pile) return;
    const last = roundHistory[roundHistory.length - 1];
    const playerMini = document.getElementById('historyPlayerMini');
    const monsterMini = document.getElementById('historyMonsterMini');
    if (last) {
        playerMini.innerText = last.player.icon;
        monsterMini.innerText = last.monster.icon;
        pile.classList.remove('empty');
    } else {
        playerMini.innerText = '';
        monsterMini.innerText = '';
        pile.classList.add('empty');
    }
}

function openHistoryView() {
    const list = document.getElementById('historyViewList');
    list.innerHTML = '';
    if (roundHistory.length === 0) {
        list.innerHTML = '<div class="history-empty">아직 낸 카드가 없습니다</div>';
    } else {
        [...roundHistory].reverse().forEach(entry => {
            const row = document.createElement('div');
            row.className = 'history-row';
            row.innerHTML = `
                <span class="history-round">R${entry.round}</span>
                <span class="history-side history-player"><span class="history-side-icon">${entry.player.icon}</span>${entry.player.name}</span>
                <span class="history-vs">vs</span>
                <span class="history-side history-monster">${entry.monster.name}<span class="history-side-icon">${entry.monster.icon}</span></span>
            `;
            list.appendChild(row);
        });
    }
    document.getElementById('historyViewOverlay').style.display = 'flex';
}
function closeHistoryView() {
    document.getElementById('historyViewOverlay').style.display = 'none';
}

// ===================== 카드 선택 / 라운드 진행 =====================
let pendingSubmitRect = null;

function selectCard(source, index, el) {
    if (isProcessing) return;
    if (playerStatus.incapTurns > 0) return; // 행동불능 중엔 수동 선택 불가 (자동으로 무방비 처리됨)

    const cardId = source === 'basic' ? getBasicCardId() : hand[index].cardId;
    const card = cardData[cardId];
    if (card.cost > stamina) return;
    if (card.requireLowHp && playerHp > card.requireLowHp) return;

    selected = { source, index, cardId };
    if (el) pendingSubmitRect = el.getBoundingClientRect();

    renderHand();
    renderBasicCard();

    setTimeout(() => resolveRound(), 300);
}

// 강제 무방비가 실제로 발동하는 순간 호출 — 행동불능 카운트만 1 소모한다.
// 주의: 여기서 빙결을 바로 풀면 안 된다 — 이 함수는 라운드 맨 앞(몬스터 행동 결정 시점)에 호출되는데,
// 그 뒤에 플레이어가 화염 공격으로 빙결을 깨뜨릴 기회가 와야 하기 때문. 자연 만료로 인한 해제는
// checkNaturalUnfreeze()가 라운드가 다 끝난 뒤(startNextRoundPrep)에 처리한다.
function consumeIncap(status, label) {
    if (status.incapTurns > 0) {
        status.incapTurns--;
    }
}

// 라운드가 완전히 끝난 뒤(startNextRoundPrep) 호출 — 행동불능이 자연히 다 지나갔는데도
// 아직 빙결 상태로 남아있다면(=그 라운드에 화염 공격으로 미리 깨지지 않았다면) 이제 정식으로 해제한다.
function checkNaturalUnfreeze(status, label) {
    if (status.frozenActive && status.incapTurns === 0) {
        status.frozenActive = false;
        status.frostStacks = 0;
        addLog(`❄️ ${label}의 빙결이 풀렸다 (동상 스택 초기화)`, '#4aa3f0');
    }
}

// 몬스터 행동 패턴 선택 — 행동불능 상태면 무조건 무방비 (이 시점에 행동불능 카운트 소모)
function getMonsterAction() {
    if (monsterStatus.incapTurns > 0) {
        consumeIncap(monsterStatus, monsterData[currentMonsterId].name);
        return { name: '무방비', icon: '💤', desc: '아무것도 하지 않습니다' };
    }
    const patterns = monsterData[currentMonsterId].patterns;
    const rand = Math.random();
    let cumulative = 0;
    for (const pattern of patterns) {
        cumulative += pattern.prob;
        if (rand <= cumulative) return pattern;
    }
    return patterns[0];
}

// 화염 속성 공격이 적중했을 때의 동상/빙결 상호작용. 반환값은 추가 보너스 데미지.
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

// 화상과 동상은 공존할 수 없음 — 한쪽이 새로 걸리면 다른 쪽은 즉시 초기화된다.
function addFrost(status, amount) {
    if (status.frozenActive) return; // 이미 빙결 중이면 추가 스택은 무시
    if (status.burnStacks > 0) {
        status.burnStacks = 0; // 화상 → 동상으로 전환되며 화상은 사라짐
    }
    status.frostStacks += amount;
    if (status.frostStacks >= FROST_FREEZE_THRESHOLD) {
        status.frostStacks = FROST_FREEZE_THRESHOLD;
        status.frozenActive = true;
        status.incapTurns = Math.max(status.incapTurns, 1);
    }
}

function addBurn(status, amount) {
    if (status.frostStacks > 0 || status.frozenActive) {
        // 동상(빙결 포함) → 화상으로 전환되며 동상/빙결은 사라짐 (행동불능도 함께 해제)
        status.frostStacks = 0;
        status.frozenActive = false;
        status.incapTurns = 0;
    }
    status.burnStacks = Math.min(BURN_MAX_STACKS, status.burnStacks + amount);
}

function resolveRound() {
    if (selected === null || isProcessing) return;
    isProcessing = true;
    roundNumber++;

    const playerCardId = selected.cardId;
    const playerCard = cardData[playerCardId];
    const monsterAction = getMonsterAction();
    // 이번 라운드가 "채널캐스트 카드(메테오 등)를 시전한 후 무방비를 거쳐 실제로 발동되는" 라운드인지 여부.
    // forced 소스로 들어왔고 무방비가 아니라면, 그건 곧 채널캐스트의 실제 발동 라운드라는 뜻이다.
    const isChannelTrigger = selected.source === 'forced' && playerCardId !== DO_NOTHING_ID;
    const isChannelStart = !!playerCard.channelCast && !isChannelTrigger;

    usedCards.push(playerCardId);
    roundHistory.push({
        round: roundNumber,
        player: { icon: playerCard.icon, name: playerCard.name },
        monster: { icon: monsterAction.icon, name: monsterAction.name },
    });

    const comboActive = !!(playerCard.comboWith && lastPlayedCardId === playerCard.comboWith);

    renderRevealedCard('monsterCardArea', monsterAction, true);
    renderRevealedCard('playerCardArea', playerCard, false);

    if (pendingSubmitRect) {
        const playerCardEl = document.querySelector('#playerCardArea .card-slot');
        if (playerCardEl) animateSlideIn(playerCardEl, pendingSubmitRect);
        pendingSubmitRect = null;
    }

    if (selected.source !== 'forced') {
        stamina -= playerCard.cost; // 강제 발동(무방비/채널캐스트 실제 발동)은 이미 시전 시점에 코스트를 낸 것이므로 재차감하지 않음
    }
    if (selected.source === 'hand') {
        hand.splice(selected.index, 1);
    }
    selected = null;

    lastPlayedCardId = playerCardId;

    setTimeout(() => {
        const playerAttacking = playerCard.damage !== undefined && !isChannelStart;
        const monsterAttacking = monsterAction.damage !== undefined;
        setTimeout(() => {
            if (playerAttacking && monsterAttacking) {
                playHitSound();
                setTimeout(() => playHitSound(), 90);
            } else if (playerAttacking !== monsterAttacking) {
                playBlockSound();
            }
        }, 100);

        if (monsterAction.armorGain) {
            monsterArmor += monsterAction.armorGain;
            addLog(`🔰 ${monsterData[currentMonsterId].name} 방어도 +${monsterAction.armorGain} (현재 ${monsterArmor})`, '#4aa3f0');
        }

        let parriedThisRound = false;

        // ---- 채널캐스트 시전(메테오/아이스버그) — 이번 라운드엔 아무 효과 없음.
        //      무방비 같은 강제 유휴턴 없이, 바로 다음 라운드가 시작될 때 이 카드가 "그 라운드의 실제 카드"로 자동 제출되어
        //      정식으로 한 라운드를 소모하며 발동된다 (몬스터도 그 라운드에 평소처럼 정상 행동함). ----
        if (isChannelStart) {
            forcedNextCardId = playerCardId;
            addLog(`🌠 ${playerCard.name} 시전 — 다음 턴에 발동`, '#a970ff');
        }

        // ---- 지속 발동(불지옥/아이스타임/헬파이어/앱솔루트제로) 시전 : 시전 턴 즉시 1틱 + 이후 예약 ----
        if (playerCard.dot) {
            const d = playerCard.dot;
            applyDotTick(d, true);
            if (d.turns > 1) {
                activeDots.push({ ...d, turnsLeft: d.turns - 1 });
            }
        }

        // ---- 비행: 전투가 끝날 때까지 매턴효과 영구 면역 ----
        if (playerCard.permanentImmunity) {
            flightActive = true;
            addLog(`🕊️ 비행 — 이후 전투가 끝날 때까지 매턴 발동 효과에서 제외`, '#4aa3f0');
        }

        // ---- 플레이어 공격 카드 처리 ----
        if (playerCard.damage !== undefined && !isChannelStart) {
            const hitCount = playerCard.hits || 1;

            if (playerCard.breakArmor) {
                const removed = Math.min(monsterArmor, playerCard.breakArmor);
                monsterArmor -= removed;
                if (removed > 0) {
                    addLog(`🔓 ${monsterData[currentMonsterId].name}의 방어도 ${removed} 제거 (남은 방어도 ${monsterArmor})`, '#4aa3f0');
                }
            }

            if (monsterAction.reduce && !playerCard.ignoreGuard) {
                monsterGuard = monsterAction.reduce;
            }
            let ignoreGuardThisAttack = !!playerCard.ignoreGuard;

            let kiSpendBonusDmg = 0;
            if (playerCard.kiSpend && !playerCard.kiPerHit && !playerCard.spendAllKi) {
                if (ki >= playerCard.kiSpend) {
                    ki -= playerCard.kiSpend;
                    if (playerCard.kiSpendBonus) kiSpendBonusDmg += playerCard.kiSpendBonus;
                    if (playerCard.breakArmorOnSpend) {
                        const removed = Math.min(monsterArmor, playerCard.breakArmorOnSpend);
                        monsterArmor -= removed;
                        addLog(`🔓 기세 ${playerCard.kiSpend} 소모 → ${monsterData[currentMonsterId].name}의 방어도 ${removed} 제거 (남은 방어도 ${monsterArmor})`, '#4aa3f0');
                    }
                    if (playerCard.ignoreGuardOnSpend) {
                        ignoreGuardThisAttack = true;
                        addLog(`🌀 기세 ${playerCard.kiSpend} 소모 → 이번 공격은 적 방어 무시`, '#f5a623');
                    }
                    if (playerCard.applyBleedOnSpend) {
                        monsterStatus.bleedTurns = BLEED_DURATION;
                        addLog(`🩸 기세 ${playerCard.kiSpend} 소모 → ${monsterData[currentMonsterId].name}에게 출혈 부여 (${BLEED_DURATION}턴)`, '#e94560');
                    }
                    if (playerCard.applyWeakenOnSpend) {
                        monsterStatus.weakenTurns = WEAKEN_DURATION;
                        addLog(`💢 기세 ${playerCard.kiSpend} 소모 → ${monsterData[currentMonsterId].name}에게 약화 부여 (${WEAKEN_DURATION}턴)`, '#a970ff');
                    }
                    if (kiSpendBonusDmg > 0) {
                        addLog(`🌀 기세 ${playerCard.kiSpend} 소모 → 추가 데미지 +${kiSpendBonusDmg} (남은 기세 ${ki})`, '#f5a623');
                    }
                } else {
                    addLog(`⚠️ 기세가 부족해 추가 효과가 발동하지 않음 (기세 ${ki}/${playerCard.kiSpend})`, '#aaa');
                }
            }

            if (playerCard.spendAllKi) {
                const spent = ki;
                ki = 0;
                const bonus = spent * (playerCard.kiAllBonus || 0);
                kiSpendBonusDmg += bonus;
                addLog(`☠️ 기세 ${spent} 전부 소모 → 추가 데미지 +${bonus}`, '#f5a623');
            }

            const effectiveGuard = ignoreGuardThisAttack ? 0 : monsterGuard;
            let totalDmg = 0;

            for (let hitIndex = 0; hitIndex < hitCount; hitIndex++) {
                const kiBonus = currentJob === 'knight' ? Math.min(ki * KI_DAMAGE_PER_STACK, KI_DAMAGE_CAP) : 0;
                let dmg = playerCard.damage + kiBonus;

                if (hitIndex === 0 && comboActive && playerCard.comboKi) {
                    ki += playerCard.comboKi;
                    addLog(`🔗 콤보! 기세 +${playerCard.comboKi} (현재 ${ki})`, '#f5a623');
                }
                if (hitIndex === 0 && kiSpendBonusDmg > 0) {
                    dmg += kiSpendBonusDmg;
                }
                if (forgeCharges > 0) {
                    dmg += forgeBonus;
                    forgeCharges--;
                    addLog(`🔧 무기 재련 효과 +${forgeBonus} (남은 충전 ${forgeCharges})`, '#c9a84c');
                }
                if (playerStatus.weakenTurns > 0) {
                    dmg = Math.max(0, dmg - WEAKEN_AMOUNT);
                }
                if (playerStatus.frostStacks > 0) {
                    dmg = Math.max(0, dmg - playerStatus.frostStacks * FROST_DMG_REDUCTION_PER_STACK);
                }

                // 화염 속성 공격 — 동상/빙결 상호작용 (매 타격마다 판정)
                if (playerCard.element === 'fire') {
                    dmg += applyFireHit(monsterStatus);
                }

                dmg = Math.max(0, dmg - effectiveGuard);

                if (!ignoreGuardThisAttack && monsterArmor > 0) {
                    const monsterAbsorbed = Math.min(monsterArmor, dmg);
                    monsterArmor -= monsterAbsorbed;
                    dmg -= monsterAbsorbed;
                    if (monsterAbsorbed > 0) {
                        addLog(`🔰 ${monsterData[currentMonsterId].name}의 방어도로 ${monsterAbsorbed} 데미지 흡수 (남은 방어도 ${monsterArmor})`, '#4aa3f0');
                    }
                }

                monsterHp -= dmg;
                totalDmg += dmg;

                const hitTag = hitCount > 1 ? ` (${hitIndex + 1}/${hitCount}타)` : '';
                addLog(`⚔️ ${playerCard.name}${hitTag} → ${monsterData[currentMonsterId].name}에게 ${dmg} 데미지`, '#e94560');

                // 타격당 화상/동상 부여
                if (playerCard.burnGainPerHit) addBurn(monsterStatus, playerCard.burnGainPerHit);
                if (playerCard.frostGainPerHit) addFrost(monsterStatus, playerCard.frostGainPerHit);

                if (playerCard.kiPerHit) {
                    ki = Math.max(0, ki - playerCard.kiPerHit);
                } else if (!playerCard.consumesKi && currentJob === 'knight') {
                    ki++;
                    if (dmg > 0) ki++;
                }
            }

            // 카드 전체 1회성 화상/동상 부여 (파이어볼/파이어브레스/아이스볼 등)
            if (playerCard.burnGain) addBurn(monsterStatus, playerCard.burnGain);
            if (playerCard.frostGain) addFrost(monsterStatus, playerCard.frostGain);

            monsterGuard = 0;

            if (hitCount > 1) {
                addLog(`🗡️ ${playerCard.name} 총합 ${totalDmg} 데미지`, '#f5a623');
            }

            const playerEl = document.getElementById('playerImage');
            playerEl.classList.add('attack');
            setTimeout(() => playerEl.classList.remove('attack'), 300);
            const monsterEl = document.getElementById('monsterImage');
            monsterEl.classList.add('hit');
            setTimeout(() => monsterEl.classList.remove('hit'), 300);

            // 아이스 버그가 실제로 발동하는 라운드라면 그 즉시 빙결 부여
            if (isChannelTrigger && playerCard.applyFreezeOnResolve) {
                monsterStatus.burnStacks = 0; // 화상과 동상은 공존 불가
                monsterStatus.frozenActive = true;
                monsterStatus.incapTurns = Math.max(monsterStatus.incapTurns, 1);
                monsterStatus.frostStacks = FROST_FREEZE_THRESHOLD;
                addLog(`🥶 ${playerCard.name} 발동 → ${monsterData[currentMonsterId].name} 즉시 빙결!`, '#4aa3f0');
            }

        } else if (playerCard.kiGain) {
            ki += playerCard.kiGain;
            addLog(`✨ ${playerCard.name} → 기세 +${playerCard.kiGain} (현재 ${ki})`, '#f5a623');

        } else if (playerCard.parry) {
            if (monsterAction.damage !== undefined) {
                parriedThisRound = true;
                ki += 2;
                addLog(`🤺 패링 성공! ${monsterData[currentMonsterId].name}의 공격을 무효화하고 기세 +2 (현재 ${ki})`, '#4aa3f0');
            } else {
                addLog(`🤺 ${playerCard.name} — 무효화할 공격이 없어 실패`, '#aaa');
                if (currentJob === 'knight') {
                    ki = Math.max(0, ki - KI_MISS_PENALTY);
                    addLog(`🔥 기세 -${KI_MISS_PENALTY} (현재 ${ki})`, '#aaa');
                }
            }

        } else if (playerCard.dodge) {
            if (monsterAction.damage !== undefined) {
                parriedThisRound = true;
                addLog(`🌀 텔레포트로 회피! ${monsterData[currentMonsterId].name}의 공격이 완전히 무효화됨`, '#4aa3f0');
            } else {
                addLog(`🌀 ${playerCard.name} — 회피할 공격이 없어 그냥 스쳐감`, '#aaa');
            }

        } else if (playerCard.kiSpend && playerCard.staminaGainOnSpend) {
            if (ki >= playerCard.kiSpend) {
                ki -= playerCard.kiSpend;
                stamina += playerCard.staminaGainOnSpend;
                addLog(`🧠 기세 ${playerCard.kiSpend} 소모 → 스태미나 +${playerCard.staminaGainOnSpend} (현재 ${stamina})`, '#f5a623');
            } else {
                addLog(`⚠️ 기세가 부족해 효과가 발동하지 않음 (기세 ${ki}/${playerCard.kiSpend})`, '#aaa');
                ki = Math.max(0, ki - KI_MISS_PENALTY);
                addLog(`🔥 기세 -${KI_MISS_PENALTY} (현재 ${ki})`, '#aaa');
            }

        } else if (playerCard.reflectBurnOnHit || playerCard.reflectFrostOnHit) {
            // 화염/얼음 방패 — 방어도 획득은 아래 공통 블록에서 처리, 반사 부여는 몬스터의 공격 처리부에서 수행
            addLog(`🔰 ${playerCard.name} 사용`, '#00b894');

        } else if (playerCardId === DO_NOTHING_ID) {
            consumeIncap(playerStatus, '나');
            addLog('💤 무방비 — 아무것도 하지 않았다', '#888');

        } else {
            if (playerCard.forgeCharges) {
                forgeCharges = playerCard.forgeCharges;
                forgeBonus = playerCard.forgeBonus || 0;
                addLog(`🔧 ${playerCard.name} → 다음 공격 ${forgeCharges}회 데미지 +${forgeBonus}`, '#c9a84c');
            } else if (playerCard.reviveCharge) {
                playerReviveCharged = true;
                addLog(`💀 ${playerCard.name} → 사망 시 1회 부활 준비 완료`, '#a970ff');
            } else if (!playerCard.dot && !isChannelStart && !playerCard.permanentImmunity) {
                addLog(`🔰 ${playerCard.name} 사용`, '#00b894');
            }

            if (currentJob === 'knight' && ki > 0 && !playerCard.kiExempt) {
                ki = Math.max(0, ki - KI_MISS_PENALTY);
                addLog(`🔥 기세 -${KI_MISS_PENALTY} (현재 ${ki})`, '#aaa');
            }
        }

        if (playerCard.armorGain) {
            let totalArmorGain = playerCard.armorGain;
            if (playerCard.armorGainPerKi) {
                totalArmorGain += ki * playerCard.armorGainPerKi;
            }
            playerArmor += totalArmorGain;
            addLog(`🔰 방어도 +${totalArmorGain} (현재 ${playerArmor})`, '#4aa3f0');
        }

        if (playerCard.armorOverTimeAmount) {
            armorUpTurnsLeft = playerCard.armorOverTimeTurns;
            armorUpAmountPerTurn = playerCard.armorOverTimeAmount;
            addLog(`🧰 앞으로 ${armorUpTurnsLeft}턴 동안, 턴 시작 시마다 방어도 +${armorUpAmountPerTurn}`, '#4aa3f0');
        }

        if (playerCard.staminaGain) {
            stamina += playerCard.staminaGain;
            addLog(`⚡ ${playerCard.name} → 스태미나 +${playerCard.staminaGain} (현재 ${stamina})`, '#f5a623');
        }

        if (playerCard.discardDraw) {
            const n = playerCard.discardDraw;
            let discarded = 0;
            for (let i = 0; i < n && hand.length > 0; i++) {
                const idx = Math.floor(Math.random() * hand.length);
                hand.splice(idx, 1);
                discarded++;
            }
            drawCards(n);
            addLog(`🔀 카드 ${discarded}장 버리고 ${n}장 드로우`, '#c9a84c');
        }

        // ---- 몬스터 공격 처리 ----
        if (monsterAction.damage && !parriedThisRound) {
            let monsterDmg = monsterAction.damage;

            const monster = monsterData[currentMonsterId];
            if (monster.rageThreshold && monsterHp <= monsterMaxHp * monster.rageThreshold) {
                monsterDmg += monster.rageBonus;
            }
            if (monsterStatus.weakenTurns > 0) {
                monsterDmg = Math.max(0, monsterDmg - WEAKEN_AMOUNT);
            }
            if (monsterStatus.frostStacks > 0) {
                monsterDmg = Math.max(0, monsterDmg - monsterStatus.frostStacks * FROST_DMG_REDUCTION_PER_STACK);
            }

            const absorbed = Math.min(playerArmor, monsterDmg);
            if (absorbed > 0) {
                playerArmor -= absorbed;
                monsterDmg -= absorbed;
                addLog(`🔰 방어도로 ${absorbed} 데미지 흡수 (남은 방어도 ${playerArmor})`, '#4aa3f0');
            }

            playerHp -= monsterDmg;
            addLog(`👺 ${monster.name} ${monsterAction.name} → ${monsterDmg} 데미지`, '#aaa');

            if (monsterAction.applyWeaken) {
                playerStatus.weakenTurns = WEAKEN_DURATION;
                addLog(`💢 플레이어에게 약화 부여! (${WEAKEN_DURATION}턴간 데미지 -${WEAKEN_AMOUNT})`, '#a970ff');
            }

            // 화염/얼음 방패의 반사 효과 — 몬스터가 공격했을 때만 발동
            if (playerCard.reflectBurnOnHit) {
                addBurn(monsterStatus, playerCard.reflectBurnOnHit);
                addLog(`🔥 ${monsterData[currentMonsterId].name}에게 화상 스택 +${playerCard.reflectBurnOnHit}`, '#e94560');
            }
            if (playerCard.reflectFrostOnHit) {
                addFrost(monsterStatus, playerCard.reflectFrostOnHit);
                addLog(`❄️ ${monsterData[currentMonsterId].name}에게 동상 스택 +${playerCard.reflectFrostOnHit}`, '#4aa3f0');
            }

            const monsterEl = document.getElementById('monsterImage');
            monsterEl.classList.add('attack');
            setTimeout(() => monsterEl.classList.remove('attack'), 300);
        }

        updateUI();

        if (checkGameOver()) return;

        setTimeout(() => {
            startNextRoundPrep();
        }, 800);

    }, 500);
}

// 지속효과(불지옥 등) 한 틱 적용. isCastTurn이면 로그 문구를 다르게 표기.
function applyDotTick(d, isCastTurn) {
    const playerImmune = currentJob === 'mage' && flightActive;
    if (d.selfDmg && !playerImmune) {
        playerHp -= d.selfDmg;
        addLog(`🌋 지속 효과 → 나에게 ${d.selfDmg} 데미지`, '#e94560');
    }
    if (d.targetDmg) {
        monsterHp -= d.targetDmg;
        addLog(`🌋 지속 효과 → ${monsterData[currentMonsterId].name}에게 ${d.targetDmg} 데미지`, '#e94560');
    }
    if (d.selfBurn && !playerImmune) addBurn(playerStatus, d.selfBurn);
    if (d.targetBurn) addBurn(monsterStatus, d.targetBurn);
    if (d.selfFrost && !playerImmune) addFrost(playerStatus, d.selfFrost);
    if (d.targetFrost) addFrost(monsterStatus, d.targetFrost);
    if (d.targetFreezeEachTurn) {
        monsterStatus.burnStacks = 0; // 화상과 동상은 공존 불가
        monsterStatus.frozenActive = true;
        monsterStatus.frostStacks = FROST_FREEZE_THRESHOLD;
        monsterStatus.incapTurns = Math.max(monsterStatus.incapTurns, 1);
        addLog(`🥶 지속 효과 → ${monsterData[currentMonsterId].name}에게 빙결 부여`, '#4aa3f0');
    }
}

function checkGameOver() {
    if (monsterHp <= 0) {
        setTimeout(() => showGameOver('🏆 승리!'), 500);
        return true;
    }
    if (playerHp <= 0) {
        if (playerReviveCharged) {
            playerReviveCharged = false;
            playerHp = 15;
            addLog('💀✨ 불사의 정신 발동! HP 15로 부활', '#a970ff');
            updateUI();
            return false;
        }
        setTimeout(() => showGameOver('💀 패배...'), 500);
        return true;
    }
    return false;
}

// 라운드 종료 후 다음 라운드 준비 — 상태이상 틱 처리를 여기서 전부 수행
function startNextRoundPrep() {
    if (stamina > maxStamina) stamina = maxStamina;
    stamina = Math.min(maxStamina, stamina + 1);

    // 출혈 틱
    tickBleed(playerStatus, '나');
    tickBleed(monsterStatus, monsterData[currentMonsterId].name);
    // 화상 틱
    tickBurn(playerStatus, '나');
    tickBurn(monsterStatus, monsterData[currentMonsterId].name);
    // 약화 지속시간 감소
    tickWeaken(playerStatus);
    tickWeaken(monsterStatus);
    // 행동불능이 자연히 끝났는데 그 라운드 동안 화염 공격으로 미리 깨지지 않은 빙결은 이제 해제
    checkNaturalUnfreeze(playerStatus, '나');
    checkNaturalUnfreeze(monsterStatus, monsterData[currentMonsterId].name);

    // 지속 발동 카드(불지옥 등) 예약된 틱 처리
    activeDots = activeDots.filter(d => {
        applyDotTick(d, false);
        d.turnsLeft--;
        return d.turnsLeft > 0;
    });

    updateUI();
    if (checkGameOver()) return;

    // 카드 1장 드로우
    drawCards(1);

    if (armorUpTurnsLeft > 0) {
        playerArmor += armorUpAmountPerTurn;
        armorUpTurnsLeft--;
        addLog(`🧰 갑옷 강화 → 방어도 +${armorUpAmountPerTurn} (남은 지속 ${armorUpTurnsLeft}턴, 현재 방어도 ${playerArmor})`, '#4aa3f0');
    }

    document.getElementById('monsterCardArea').innerHTML = '<div class="card-slot">?</div>';
    document.getElementById('playerCardArea').innerHTML = '<div class="card-slot">?</div>';

    isProcessing = false;
    updateUI();

    // 플레이어가 행동불능이면 무방비를 강제로 자동 발동
    if (playerStatus.incapTurns > 0) {
        isProcessing = false;
        setTimeout(() => {
            selected = { source: 'forced', index: -1, cardId: DO_NOTHING_ID };
            resolveRound();
        }, 500);
    } else if (forcedNextCardId) {
        // 무방비 턴을 다 거친 채널캐스트 카드(메테오 등)를 이번 라운드에 실제로 발동시킨다
        const cid = forcedNextCardId;
        forcedNextCardId = null;
        isProcessing = false;
        setTimeout(() => {
            selected = { source: 'forced', index: -1, cardId: cid };
            resolveRound();
        }, 500);
    }
}

function tickBleed(status, label) {
    if (status.bleedTurns > 0) {
        if (status === playerStatus) playerHp -= BLEED_DMG; else monsterHp -= BLEED_DMG;
        addLog(`🩸 출혈 → ${label}에게 ${BLEED_DMG} 데미지`, '#e94560');
        status.bleedTurns--;
    }
}
function tickBurn(status, label) {
    if (status.burnStacks > 0) {
        const dmg = status.burnStacks * BURN_DMG_PER_STACK;
        if (status === playerStatus) playerHp -= dmg; else monsterHp -= dmg;
        addLog(`🔥 화상 → ${label}에게 ${dmg} 데미지 (스택 ${status.burnStacks})`, '#e94560');
        status.burnStacks = Math.max(0, status.burnStacks - 1);
    }
}
function tickWeaken(status) {
    if (status.weakenTurns > 0) status.weakenTurns--;
}

function showGameOver(text) {
    const el = document.createElement('div');
    el.className = 'game-over';
    el.innerHTML = `
        <div class="game-over-text">${text}</div>
        <button class="game-over-retry" id="gameOverRetry">다시 도전</button>
    `;
    document.body.appendChild(el);

    document.getElementById('gameOverRetry').addEventListener('click', () => {
        el.remove();
        isProcessing = false;
        init(currentMonsterId);
    });
}

document.querySelectorAll('.btn-start').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const total = Object.values(customDeckCounts[currentJob]).reduce((sum, n) => sum + n, 0);
        if (total < MIN_DECK_SIZE) {
            alert(`덱에 카드가 너무 적습니다. 최소 ${MIN_DECK_SIZE}장 이상 편성해주세요. (현재 ${total}장)`);
            return;
        }
        getAudioCtx();
        const monsterId = e.target.closest('.enemy-preview').dataset.monster;
        document.getElementById('startScreen').style.display = 'none';
        document.getElementById('gameScreen').style.display = 'flex';
        init(monsterId);
    });
});

// ===================== 덱 열람 모달 =====================
function openDeckView() {
    const counts = {};
    deck.forEach(cardId => { counts[cardId] = (counts[cardId] || 0) + 1; });
    const sortedIds = Object.keys(counts).sort((a, b) => {
        const costDiff = cardData[a].cost - cardData[b].cost;
        return costDiff !== 0 ? costDiff : cardData[a].name.localeCompare(cardData[b].name);
    });
    const grid = document.getElementById('deckViewGrid');
    grid.innerHTML = '';
    sortedIds.forEach(cardId => {
        const card = cardData[cardId];
        const el = document.createElement('div');
        el.className = `card${gradeClass(card)} deck-view-card`;
        el.innerHTML = `
            <div class="card-cost">${card.cost}</div>
            <div class="card-icon">${card.icon}</div>
            <div class="card-name">${card.name}</div>
            <div class="card-role" style="color:${ROLE_COLORS[getRoleLabel(card)] || '#aaa'}">${getRoleLabel(card)}</div>
            ${kiMarkHtml(card)}
            <div class="card-desc">${card.desc}</div>
            <div class="deck-view-qty">x${counts[cardId]}</div>
        `;
        grid.appendChild(el);
    });
    document.getElementById('deckViewCount').innerText = deck.length;
    document.getElementById('deckViewOverlay').style.display = 'flex';
}
function closeDeckView() {
    document.getElementById('deckViewOverlay').style.display = 'none';
}
document.getElementById('deckPile').addEventListener('click', openDeckView);
document.getElementById('deckViewClose').addEventListener('click', closeDeckView);
document.getElementById('deckViewOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'deckViewOverlay') closeDeckView();
});

// ===================== 사용한 카드 더미 열람 모달 =====================
function openUsedView() {
    const counts = {};
    usedCards.forEach(cardId => { counts[cardId] = (counts[cardId] || 0) + 1; });
    const sortedIds = Object.keys(counts).sort((a, b) => {
        const costDiff = cardData[a].cost - cardData[b].cost;
        return costDiff !== 0 ? costDiff : cardData[a].name.localeCompare(cardData[b].name);
    });
    const grid = document.getElementById('usedViewGrid');
    grid.innerHTML = '';
    sortedIds.forEach(cardId => {
        const card = cardData[cardId];
        const el = document.createElement('div');
        el.className = `card${gradeClass(card)} deck-view-card`;
        el.innerHTML = `
            <div class="card-cost">${card.cost}</div>
            <div class="card-icon">${card.icon}</div>
            <div class="card-name">${card.name}</div>
            <div class="card-role" style="color:${ROLE_COLORS[getRoleLabel(card)] || '#aaa'}">${getRoleLabel(card)}</div>
            ${kiMarkHtml(card)}
            <div class="card-desc">${card.desc}</div>
            <div class="deck-view-qty">x${counts[cardId]}</div>
        `;
        grid.appendChild(el);
    });
    document.getElementById('usedViewCount').innerText = usedCards.length;
    document.getElementById('usedViewOverlay').style.display = 'flex';
}
function closeUsedView() {
    document.getElementById('usedViewOverlay').style.display = 'none';
}
document.getElementById('usedPile').addEventListener('click', openUsedView);
document.getElementById('usedViewClose').addEventListener('click', closeUsedView);
document.getElementById('usedViewOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'usedViewOverlay') closeUsedView();
});

// ===================== 몬스터 패턴 풀 열람 모달 =====================
function openPatternView() {
    const monster = monsterData[currentMonsterId];
    const grid = document.getElementById('patternViewGrid');
    grid.innerHTML = '';
    monster.patterns.forEach(pattern => {
        const role = getRoleLabel(pattern);
        const el = document.createElement('div');
        el.className = 'card grade-common deck-view-card';
        el.innerHTML = `
            <div class="card-icon">${pattern.icon}</div>
            <div class="card-name">${pattern.name}</div>
            <div class="card-role" style="color:${ROLE_COLORS[role] || '#aaa'}">${role}</div>
            <div class="card-desc">${pattern.desc}</div>
            <div class="pattern-view-prob">${Math.round(pattern.prob * 100)}%</div>
        `;
        grid.appendChild(el);
    });
    if (monster.rageThreshold) {
        const el = document.createElement('div');
        el.className = 'card grade-common deck-view-card pattern-view-passive';
        el.innerHTML = `
            <div class="card-icon">🔥</div>
            <div class="card-name">광폭화</div>
            <div class="card-role" style="color:${ROLE_COLORS['패시브']}">패시브</div>
            <div class="card-desc">HP ${Math.round(monster.rageThreshold * 100)}% 이하일 때 데미지 패턴에 +${monster.rageBonus} 자동 적용</div>
        `;
        grid.appendChild(el);
    }
    document.getElementById('patternViewTitle').innerText = `${monster.name}의 패턴`;
    document.getElementById('patternViewOverlay').style.display = 'flex';
}
function closePatternView() {
    document.getElementById('patternViewOverlay').style.display = 'none';
}
document.getElementById('patternInfoBtn').addEventListener('click', openPatternView);
document.getElementById('patternViewClose').addEventListener('click', closePatternView);
document.getElementById('patternViewOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'patternViewOverlay') closePatternView();
});

// ===================== 카드 사용 기록 모달 =====================
document.getElementById('historyPile').addEventListener('click', openHistoryView);
document.getElementById('historyViewClose').addEventListener('click', closeHistoryView);
document.getElementById('historyViewOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'historyViewOverlay') closeHistoryView();
});

// ===================== 덱 편집 (시작 화면, 직업별로 필터링) =====================
function renderDeckEditor() {
    const list = document.getElementById('deckEditorList');
    list.innerHTML = '';

    const editableIds = Object.keys(cardData).filter(id =>
        cardData[id].cost > 0 && (cardData[id].job === currentJob || cardData[id].job === 'shared')
    );

    editableIds.forEach(cardId => {
        const card = cardData[cardId];
        const count = customDeckCounts[currentJob][cardId] || 0;

        const row = document.createElement('div');
        row.className = `deck-editor-row${gradeClass(card)}`;
        row.innerHTML = `
            <div class="deck-editor-cost">${card.cost}</div>
            <div class="deck-editor-icon">${card.icon}${card.consumesKi ? '<span class="ki-mark-mini"></span>' : ''}</div>
            <div class="deck-editor-info">
                <div class="deck-editor-name">${card.name} <span style="color:#777;font-weight:normal;">(${getRoleLabel(card)} · ${GRADE_LABELS[card.grade] || '일반'}${card.job === 'shared' ? ' · 공용' : ''})</span></div>
                <div class="deck-editor-desc">${card.desc}</div>
            </div>
            <div class="deck-editor-stepper">
                <button class="deck-minus" data-id="${cardId}">−</button>
                <span class="deck-editor-count">${count}</span>
                <button class="deck-plus" data-id="${cardId}">+</button>
            </div>
        `;
        list.appendChild(row);
    });

    list.querySelectorAll('.deck-minus').forEach(btn => {
        btn.addEventListener('click', () => changeDeckCount(btn.dataset.id, -1));
    });
    list.querySelectorAll('.deck-plus').forEach(btn => {
        btn.addEventListener('click', () => changeDeckCount(btn.dataset.id, 1));
    });

    updateDeckEditorTotal();
}

function changeDeckCount(cardId, delta) {
    const next = (customDeckCounts[currentJob][cardId] || 0) + delta;
    customDeckCounts[currentJob][cardId] = Math.max(0, next);
    renderDeckEditor();
}

function updateDeckEditorTotal() {
    const total = Object.values(customDeckCounts[currentJob]).reduce((sum, n) => sum + n, 0);
    document.getElementById('deckEditorTotal').innerText = total;
}

document.getElementById('deckEditorReset').addEventListener('click', () => {
    customDeckCounts[currentJob] = { ...DEFAULT_DECK_COUNTS[currentJob] };
    renderDeckEditor();
});

// ===================== 직업 선택 화면 바인딩 =====================
document.querySelectorAll('.job-select-card').forEach(el => {
    el.addEventListener('click', () => selectJob(el.dataset.job));
});
document.getElementById('backToJobSelect').addEventListener('click', backToJobSelect);

// ===================== 전투 중 로비(덱 편성 화면)로 나가기 =====================
document.getElementById('exitToLobbyBtn').addEventListener('click', () => {
    if (!confirm('전투를 종료하고 로비로 나가시겠습니까? 지금까지의 전투 진행 상황은 사라집니다.')) return;
    isProcessing = true; // 남아있을 수 있는 예약된 타이머(무방비 자동발동 등)가 화면 전환 후 UI를 건드리지 않도록 방지
    selected = null;
    document.getElementById('gameScreen').style.display = 'none';
    document.getElementById('startScreen').style.display = 'flex';
    renderDeckEditor();
});

// ===================== 재흡수 (마법사 기본 특성) =====================
document.getElementById('reabsorbBtn').addEventListener('click', useReabsorb);

// ===================== 능력치 설정 (내 HP / 몬스터 HP) =====================
const DEFAULT_PLAYER_HP = 80;
const DEFAULT_MONSTER_HP = { goblin: 60, orc: 90 };

document.getElementById('statEditorReset').addEventListener('click', () => {
    document.getElementById('playerHpInput').value = DEFAULT_PLAYER_HP;
    document.querySelectorAll('.monster-hp-input').forEach(input => {
        input.value = DEFAULT_MONSTER_HP[input.dataset.monster];
    });
});
