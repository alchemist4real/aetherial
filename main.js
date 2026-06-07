import { submitScore, getLeaderboard, signUpUser, signInUser, signOutUser, getCurrentUser, updateHighestPhase, checkUserRoles, deleteScore, promoteAdmin, banUser, wipeLeaderboard, getAnalytics, getLiveConfig, updateLiveConfig } from './supabase.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const levelEl = document.getElementById('level-el');
const livesEl = document.getElementById('lives-el');
const msgEl = document.getElementById('message-display');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const ui = document.getElementById('ui');

// New Screens
const loreScreen = document.getElementById('lore-screen');
const loreText = document.getElementById('lore-text');
const loreBtn = document.getElementById('lore-continue-btn');
const tutorialScreen = document.getElementById('tutorial-screen');
const tutorialTitle = document.getElementById('tutorial-title');
const tutorialDesc = document.getElementById('tutorial-desc');
const tutorialCanvas = document.getElementById('tutorial-canvas');
const tutorialBtn = document.getElementById('tutorial-btn');
const tutorialCtx = tutorialCanvas.getContext('2d');

const globalLeaderboardScreen = document.getElementById('global-leaderboard-screen');
const viewLeaderboardBtn = document.getElementById('view-leaderboard-btn');
const closeLeaderboardBtn = document.getElementById('close-leaderboard-btn');
const globalLeaderboardList = document.getElementById('global-leaderboard-list');

// Admin Elements
const adminBtn = document.getElementById('admin-btn');
const adminScreen = document.getElementById('admin-screen');
const closeAdminBtn = document.getElementById('close-admin-btn');
const adminPhaseInput = document.getElementById('admin-phase-input');
const adminPromoteInput = document.getElementById('admin-promote-input');
const adminPromoteBtn = document.getElementById('admin-promote-btn');
const adminPromoteMsg = document.getElementById('admin-promote-msg');
const adminLeaderboardList = document.getElementById('admin-leaderboard-list');

const adminStatTotal = document.getElementById('admin-stat-total');
const adminStatPhase = document.getElementById('admin-stat-phase');
const adminStatRt = document.getElementById('admin-stat-rt');

const adminTimeMult = document.getElementById('admin-time-mult');
const adminRotSpeed = document.getElementById('admin-rot-speed');
const adminSaveConfigBtn = document.getElementById('admin-save-config-btn');
const adminConfigMsg = document.getElementById('admin-config-msg');

const adminWipeBtn = document.getElementById('admin-wipe-btn');
const adminClairvoyanceToggle = document.getElementById('admin-clairvoyance-toggle');

const finalAnalytics = document.getElementById('final-analytics');

const leaderboardSubmit = document.getElementById('leaderboard-submit');
const nicknameInp = document.getElementById('nickname-input');
const submitScoreBtn = document.getElementById('submit-score-btn');
const leaderboardList = document.getElementById('leaderboard-list');

// Auth UI
const authNickname = document.getElementById('auth-nickname');
const authPassword = document.getElementById('auth-password');
const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const authError = document.getElementById('auth-error');
const loggedOutView = document.getElementById('logged-out-view');
const loggedInView = document.getElementById('logged-in-view');
const userNicknameDisplay = document.getElementById('user-nickname-display');
const highestPhaseDisplay = document.getElementById('highest-phase-display');
const logoutBtn = document.getElementById('logout-btn');
const startBtn = document.getElementById('start-btn');

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', () => { location.reload(); });

loreBtn.addEventListener('click', () => {
    loreScreen.classList.add('hidden');
    checkTutorial();
});

tutorialBtn.addEventListener('click', () => {
    tutorialScreen.classList.add('hidden');
    tutorialLoopActive = false;
    ui.classList.remove('hidden');
    startPhase();
});

viewLeaderboardBtn.addEventListener('click', async () => {
    startScreen.classList.add('hidden');
    globalLeaderboardScreen.classList.remove('hidden');
    globalLeaderboardList.innerHTML = "Fetching secure data...";
    
    const data = await getLeaderboard(15);
    if(data.length === 0) { globalLeaderboardList.innerHTML = "No entries yet."; return; }
    let html = `<table style="width:100%; border-collapse: collapse; text-align:center;"><tr style="border-bottom: 2px solid #880e4f; padding-bottom: 5px;"><th>RNK</th><th>NAME</th><th>PHS</th><th>RT</th></tr>`;
    data.forEach((row, i) => { html += `<tr style="border-bottom: 1px solid rgba(136,14,79,0.2);"><td>${i+1}</td><td>${row.nickname}</td><td>${row.phase}</td><td>${row.avg_reaction_time}s</td></tr>`; });
    html += `</table>`; 
    globalLeaderboardList.innerHTML = html;
});

closeLeaderboardBtn.addEventListener('click', () => {
    globalLeaderboardScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
});

// Admin UI Handlers
adminBtn.addEventListener('click', async () => {
    startScreen.classList.add('hidden');
    adminScreen.classList.remove('hidden');
    
    // Load Analytics
    const stats = await getAnalytics();
    adminStatTotal.innerText = stats.totalUsers;
    adminStatPhase.innerText = stats.avgPhase;
    adminStatRt.innerText = stats.avgRT + 's';

    // Load Config
    adminTimeMult.value = LIVE_TIME_MULT;
    adminRotSpeed.value = LIVE_ROT_SPEED;

    await loadAdminLeaderboard();
});

closeAdminBtn.addEventListener('click', () => {
    adminScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    adminPromoteMsg.innerText = '';
    adminConfigMsg.innerText = '';
    const parsedPhase = parseInt(adminPhaseInput.value);
    if(parsedPhase > 0) godModeStartingPhase = parsedPhase;
    clairvoyanceEnabled = adminClairvoyanceToggle.checked;
});

adminSaveConfigBtn.addEventListener('click', async () => {
    adminSaveConfigBtn.innerText = "SAVING...";
    const success = await updateLiveConfig(parseFloat(adminTimeMult.value), parseFloat(adminRotSpeed.value));
    adminSaveConfigBtn.innerText = "PUSH LIVE";
    if(success) {
        adminConfigMsg.style.color = '#39ff14';
        adminConfigMsg.innerText = "Configuration deployed globally.";
        LIVE_TIME_MULT = parseFloat(adminTimeMult.value);
        LIVE_ROT_SPEED = parseFloat(adminRotSpeed.value);
    } else {
        adminConfigMsg.style.color = '#ff0033';
        adminConfigMsg.innerText = "Failed to update configuration.";
    }
});

adminWipeBtn.addEventListener('click', async () => {
    if(confirm(`EXTREME DANGER: Are you sure you want to WIPE all non-admin scores? This starts a new season.`)) {
        adminWipeBtn.innerText = "WIPING...";
        await wipeLeaderboard();
        adminWipeBtn.innerText = "INITIATE SEASON RESET";
        await loadAdminLeaderboard();
    }
});

adminPromoteBtn.addEventListener('click', async () => {
    const target = adminPromoteInput.value.trim();
    if(target.length < 3) return;
    adminPromoteBtn.disabled = true;
    adminPromoteBtn.innerText = "GRANTING...";
    const success = await promoteAdmin(target);
    adminPromoteBtn.disabled = false;
    adminPromoteBtn.innerText = "GRANT ACCESS";
    if(success) {
        adminPromoteMsg.style.color = '#39ff14';
        adminPromoteMsg.innerText = `${target} has been granted Admin privileges.`;
        adminPromoteInput.value = '';
    } else {
        adminPromoteMsg.style.color = '#ff0033';
        adminPromoteMsg.innerText = `Failed to grant privileges to ${target}.`;
    }
});

async function loadAdminLeaderboard() {
    adminLeaderboardList.innerHTML = "Fetching secure data...";
    const data = await getLeaderboard(100);
    if(data.length === 0) { adminLeaderboardList.innerHTML = "No entries."; return; }
    
    let html = `<table style="width:100%; border-collapse: collapse; text-align:left;"><tr style="border-bottom: 2px solid #880e4f; padding-bottom: 5px;"><th>NAME</th><th>PHS</th><th>ACTION</th></tr>`;
    data.forEach((row) => { 
        html += `<tr style="border-bottom: 1px solid rgba(136,14,79,0.2);">
            <td>${row.nickname}</td>
            <td>${row.phase}</td>
            <td>
                <button class="delete-score-btn" data-nick="${row.nickname}" style="background: #ff8c00; color: white; border: none; padding: 2px 5px; cursor: pointer; font-size: 0.7rem; margin-right: 5px;">DEL</button>
                <button class="ban-user-btn" data-nick="${row.nickname}" style="background: red; color: white; border: none; padding: 2px 5px; cursor: pointer; font-size: 0.7rem;">BAN</button>
            </td>
        </tr>`; 
    });
    html += `</table>`; 
    adminLeaderboardList.innerHTML = html;

    document.querySelectorAll('.delete-score-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const nick = e.target.getAttribute('data-nick');
            if(confirm(`WARNING: Erase ${nick} from the Global Leaderboard?`)) {
                e.target.innerText = '...';
                await deleteScore(nick);
                await loadAdminLeaderboard();
            }
        });
    });

    document.querySelectorAll('.ban-user-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const nick = e.target.getAttribute('data-nick');
            if(confirm(`SEVERE WARNING: Ban ${nick} from the Construct permanently?`)) {
                e.target.innerText = '...';
                await banUser(nick);
                await loadAdminLeaderboard();
            }
        });
    });
}

let currentUser = null;
let currentHighestPhase = 1;
let isAdmin = false;
let godModeStartingPhase = null;
let clairvoyanceEnabled = false;

// Live Configuration
let LIVE_TIME_MULT = 1.0;
let LIVE_ROT_SPEED = 1.0;

async function fetchGlobalConfig() {
    const config = await getLiveConfig();
    LIVE_TIME_MULT = config.time_limit_multiplier || 1.0;
    LIVE_ROT_SPEED = config.rotation_speed || 1.0;
}

fetchGlobalConfig();

async function checkAuthStatus() {
    currentUser = await getCurrentUser();
    if (currentUser) {
        const roles = await checkUserRoles(currentUser.user_metadata.nickname);
        if (roles.isBanned) {
            await signOutUser();
            currentUser = null;
            authError.innerText = "ACCESS DENIED: SUBJECT BANNED FROM THE CONSTRUCT.";
            loggedOutView.classList.remove('hidden');
            loggedInView.classList.add('hidden');
            return;
        }

        loggedOutView.classList.add('hidden');
        loggedInView.classList.remove('hidden');
        userNicknameDisplay.innerText = currentUser.user_metadata.nickname;
        currentHighestPhase = currentUser.user_metadata.highest_phase || 1;
        highestPhaseDisplay.innerText = currentHighestPhase;
        startBtn.innerText = `CONTINUE FROM PHASE ${currentHighestPhase}`;
        
        isAdmin = roles.isAdmin;
        if(isAdmin) {
            adminBtn.classList.remove('hidden');
        } else {
            adminBtn.classList.add('hidden');
        }
    } else {
        loggedOutView.classList.remove('hidden');
        loggedInView.classList.add('hidden');
        startBtn.innerText = `BEGIN SURVEY (GUEST)`;
        adminBtn.classList.add('hidden');
        isAdmin = false;
    }
}

loginBtn.addEventListener('click', async () => {
    const nick = authNickname.value; const pass = authPassword.value;
    if(!nick || !pass) { authError.innerText = "FILL ALL FIELDS"; return; }
    authError.innerText = "LOGGING IN...";
    const { error } = await signInUser(nick, pass);
    if(error) authError.innerText = error.message;
    else { authError.innerText = ""; checkAuthStatus(); }
});

registerBtn.addEventListener('click', async () => {
    const nick = authNickname.value; const pass = authPassword.value;
    if(!nick || !pass) { authError.innerText = "FILL ALL FIELDS"; return; }
    if(nick.length < 3) { authError.innerText = "NICKNAME MIN 3 CHARS"; return; }
    if(pass.length < 6) { authError.innerText = "PASSWORD MIN 6 CHARS"; return; }
    authError.innerText = "REGISTERING...";
    const { error } = await signUpUser(nick, pass);
    if(error) authError.innerText = error.message;
    else { authError.innerText = "SUCCESS! LOGGING IN..."; await signInUser(nick, pass); checkAuthStatus(); }
});

logoutBtn.addEventListener('click', async () => {
    await signOutUser();
    checkAuthStatus();
});

checkAuthStatus();

const LORES = {
    15: "THE ARCHITECT:\nYou survived the inner rings.\nBut time is a decaying construct here.\nThe longer you stare into the void,\nthe faster it swallows you.\nMove quickly.",
    25: "THE ARCHITECT:\nBeware the red anomalies.\nThey mimic the stars, but they are traps.\nTouch them, and the connection severs instantly.",
    30: "THE ARCHITECT:\nSpace is no longer absolute.\nThe void has learned to invert itself.\nWatch the mirror dimension.\nLeft is right. Right is left.",
    40: "THE ARCHITECT:\nSight is a luxury.\nThe void can rotate in absolute darkness.\nTrust your mind, not your eyes.",
    45: "THE ARCHITECT:\nThe construct is deteriorating.\nMemory itself will fade into static.",
    50: "THE ARCHITECT:\nStability has collapsed.\nThe rotation never ceases.\nYou must catch your coordinates while they flow.",
    60: "THE ARCHITECT:\nYou have reached the core.\nEuclidean geometry is obsolete.\nBehold the Hexagonal Void."
};

let level = 1;
let lives = 3;
let sequence = [];
let traps = [];
let playerSequence = [];
let currentState = 'IDLE'; 

let config = {};
let rotationAngle = 0;
let targetRotation = 0;
let isMirror = false;
let targetMirror = 1;
let currentMirror = 1;

let showIndex = -1; 
let isLooping = false;
let phaseStartTime = 0;
let reactionTimes = [];
let totalClicks = 0;
let correctClicks = 0;
let maxTime = 0;
let timeLeft = 0;

let cellSize = 60;
let hexSize = 35;
let gap = 15;
let boardSize = 0;
const COLORS = {
    bg: '#fce4ec',
    cell: '#f8bbd0',
    cellBorder: '#880e4f',
    active: '#d81b60',
    wrong: '#880e4f',
    correct: '#39ff14',
    marker: '#39ff14',
    black: '#880e4f',
    trap: '#ff0033'
};

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (config.gridSize) {
        cellSize = Math.min(100, Math.min(canvas.width, canvas.height) / (config.gridSize + 4)); 
        gap = cellSize * 0.2;
        boardSize = (cellSize * config.gridSize) + (gap * (config.gridSize - 1));
        hexSize = Math.min(50, Math.min(canvas.width, canvas.height) / 12);
    }
}
window.addEventListener('resize', resize);

function getLevelConfig(lvl) {
    let gridSize = 3;
    let sequenceLength = 2;
    let possibleRotations = [0]; 
    let showTime = 800;
    let hasTimer = false;
    let trapCount = 0;
    let allowMirror = false;
    
    let isBlind = false;
    let isDecaying = false;
    let isDrifting = false;
    let isHexagonal = false;
    
    if (lvl <= 2) {
        sequenceLength = lvl + 1;
    } else if (lvl <= 5) {
        sequenceLength = 3;
        possibleRotations = [90, -90]; 
        if (lvl === 5) sequenceLength = 4;
    } else if (lvl <= 8) {
        sequenceLength = 4;
        possibleRotations = [90, -90, 180];
        if (lvl >= 7) gridSize = 4;
        showTime = 600;
    } else if (lvl <= 14) {
        gridSize = 4;
        sequenceLength = 5;
        possibleRotations = [90, -90, 180, 270, -270];
        showTime = 500;
    } else {
        gridSize = Math.min(6, 4 + Math.floor((lvl - 10) / 10));
        sequenceLength = Math.min(10, 5 + Math.floor((lvl - 12) / 4));
        possibleRotations = [90, -90, 180, 270, 450, -450];
        showTime = 400;
        hasTimer = true;
        
        if (lvl >= 25) trapCount = Math.min(5, 1 + Math.floor((lvl - 25) / 5));
        if (lvl >= 30) allowMirror = true;
        
        if (lvl >= 40) isBlind = true;
        if (lvl >= 45) { isDecaying = true; showTime = 300; }
        if (lvl >= 50) isDrifting = true;
        
        if (lvl >= 60) {
            isHexagonal = true;
            possibleRotations = [60, -60, 120, -120, 180, 240];
            gridSize = 3; 
            sequenceLength = 7 + Math.floor((lvl - 60)/5);
        }
    }
    
    let timerValue = hasTimer ? Math.max(3000, 10000 - (lvl * 80)) : 0;
    const baseTime = Math.max(1000, 5000 - (lvl * 50));
    if (hasTimer) timerValue = baseTime * LIVE_TIME_MULT;
    
    return { gridSize, sequenceLength, possibleRotations, showTime, timerValue, trapCount, allowMirror, isBlind, isDecaying, isDrifting, isHexagonal };
}

function startGame() {
    level = (godModeStartingPhase && isAdmin) ? godModeStartingPhase : ((currentUser) ? currentHighestPhase : 1);
    
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    lives = 3;
    reactionTimes = [];
    totalClicks = 0;
    correctClicks = 0;
    
    rotationAngle = 0;
    targetRotation = 0;
    currentMirror = 1;
    targetMirror = 1;
    
    updateUI();
    
    if (!isLooping) {
        isLooping = true;
        requestAnimationFrame(loop);
    }
    triggerPhase();
}

function updateUI() {
    levelEl.innerText = level;
    livesEl.innerText = lives;
}

function showMessage(text, duration = 1000) {
    msgEl.innerText = text;
    msgEl.style.opacity = 1;
    if (duration > 0) setTimeout(() => { msgEl.style.opacity = 0; }, duration);
}

function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function triggerPhase() {
    if (LORES[level]) {
        currentState = 'LORE';
        ui.classList.add('hidden');
        loreScreen.classList.remove('hidden');
        loreBtn.classList.add('hidden');
        loreText.innerText = "";
        
        const txt = LORES[level];
        for(let i=0; i<txt.length; i++) {
            loreText.innerText += txt[i];
            await wait(30);
        }
        loreBtn.classList.remove('hidden');
    } else {
        checkTutorial();
    }
}

let tutorialLoopActive = false;
function checkTutorial() {
    let t = false;
    if (level === 15) { t=true; tutorialTitle.innerText = "TIME PRESSURE"; tutorialDesc.innerText = "Reconstruct before the shrinking bar vanishes."; requestAnimationFrame(tutorialTimerAnim); }
    else if (level === 25) { t=true; tutorialTitle.innerText = "HIDDEN TRAPS"; tutorialDesc.innerText = "Red anomalies will sever the link. Do not touch them."; requestAnimationFrame(tutorialTrapAnim); }
    else if (level === 30) { t=true; tutorialTitle.innerText = "MIRROR DIMENSION"; tutorialDesc.innerText = "The void may invert itself horizontally or vertically."; requestAnimationFrame(tutorialMirrorAnim); }
    else if (level === 40) { t=true; tutorialTitle.innerText = "BLIND JUMP"; tutorialDesc.innerText = "Rotations happen in absolute darkness. Track coordinates mentally."; requestAnimationFrame(tutorialBlindAnim); }
    else if (level === 45) { t=true; tutorialTitle.innerText = "DECAYING MEMORY"; tutorialDesc.innerText = "Signals fade quickly as soon as you look away."; requestAnimationFrame(tutorialDecayAnim); }
    else if (level === 50) { t=true; tutorialTitle.innerText = "CONTINUOUS DRIFT"; tutorialDesc.innerText = "The grid will slowly rotate during the input phase. Aim carefully."; requestAnimationFrame(tutorialDriftAnim); }
    else if (level === 60) { t=true; tutorialTitle.innerText = "HEXAGONAL VOID"; tutorialDesc.innerText = "Euclidean space shattered. Welcome to the 60-degree axial void."; requestAnimationFrame(tutorialHexAnim); }

    if (t) {
        currentState = 'TUTORIAL';
        ui.classList.add('hidden');
        tutorialScreen.classList.remove('hidden');
        tutorialLoopActive = true;
    } else {
        ui.classList.remove('hidden');
        startPhase();
    }
}

// Tutorial animations
function drawMiniGrid(ctx, ox, oy, traps, actives, isHex) {
    const cs = 30; const g = 8;
    if (!isHex) {
        const bs = (cs*3) + (g*2);
        for(let y=0; y<3; y++) {
            for(let x=0; x<3; x++) {
                let px = ox - bs/2 + x*(cs+g);
                let py = oy - bs/2 + y*(cs+g);
                let fill = COLORS.cell;
                if (actives && actives.find(a=>a.x===x&&a.y===y)) fill = COLORS.active;
                if (traps && traps.find(t=>t.x===x&&t.y===y)) fill = COLORS.trap;
                ctx.fillStyle = fill; ctx.fillRect(px, py, cs, cs);
                ctx.strokeStyle = COLORS.black; ctx.lineWidth = 3; ctx.strokeRect(px, py, cs, cs);
                ctx.fillStyle = COLORS.black; ctx.fillRect(px+3, py+3, cs, cs);
                ctx.fillStyle = fill; ctx.fillRect(px, py, cs, cs); ctx.strokeRect(px, py, cs, cs);
            }
        }
    } else {
        for (let q = -1; q <= 1; q++) {
            let r1 = Math.max(-1, -q - 1);
            let r2 = Math.min(1, -q + 1);
            for (let r = r1; r <= r2; r++) {
                let pt = getHexPixel(q, r, 20);
                let fill = COLORS.cell;
                if (actives && actives.find(a=>a.x===q&&a.y===r)) fill = COLORS.active;
                drawHexagon(ctx, ox + pt.x, oy + pt.y, 20, fill, COLORS.black);
            }
        }
    }
}
function tutorialTimerAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); drawMiniGrid(tutorialCtx, 150, 130, [], [{x:1, y:1}]); let p = (time % 2000) / 2000; tutorialCtx.fillStyle = COLORS.black; tutorialCtx.fillRect(10, 260, 280, 20); tutorialCtx.fillStyle = p > 0.75 ? COLORS.trap : COLORS.active; tutorialCtx.fillRect(14, 264, 272 * (1-p), 12); requestAnimationFrame(tutorialTimerAnim); }
function tutorialTrapAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); let blink = Math.floor(time / 400) % 2 === 0; let trapsList = blink ? [{x:2, y:0}] : []; drawMiniGrid(tutorialCtx, 150, 150, trapsList, [{x:1, y:1}]); requestAnimationFrame(tutorialTrapAnim); }
function tutorialMirrorAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); let cycle = (time % 2000) / 2000; let animFlip = Math.cos(cycle * Math.PI * 2); tutorialCtx.save(); tutorialCtx.translate(150, 150); tutorialCtx.scale(animFlip, 1); drawMiniGrid(tutorialCtx, 0, 0, [], [{x:0, y:0}, {x:0, y:1}]); tutorialCtx.fillStyle = COLORS.black; tutorialCtx.fillRect(-15, -100, 30, 15); tutorialCtx.fillStyle = COLORS.marker; tutorialCtx.fillRect(-15, -100, 26, 11); tutorialCtx.restore(); requestAnimationFrame(tutorialMirrorAnim); }
function tutorialBlindAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); let cycle = time % 2000; if(cycle < 500 || cycle > 1500) { drawMiniGrid(tutorialCtx, 150, 150, [], [{x:2, y:2}]); } else { tutorialCtx.fillStyle = COLORS.black; tutorialCtx.fillRect(0,0,300,300); tutorialCtx.fillStyle = COLORS.active; tutorialCtx.font = "20px Syne"; tutorialCtx.fillText("SIGNAL LOST", 80, 150); } requestAnimationFrame(tutorialBlindAnim); }
function tutorialDecayAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); let p = 1 - ((time % 2000)/2000); tutorialCtx.globalAlpha = p; drawMiniGrid(tutorialCtx, 150, 150, [], [{x:0, y:0}]); tutorialCtx.globalAlpha = 1; requestAnimationFrame(tutorialDecayAnim); }
function tutorialDriftAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); tutorialCtx.save(); tutorialCtx.translate(150, 150); tutorialCtx.rotate(time/1000); drawMiniGrid(tutorialCtx, 0, 0, [], [{x:1, y:1}]); tutorialCtx.restore(); requestAnimationFrame(tutorialDriftAnim); }
function tutorialHexAnim(time) { if(!tutorialLoopActive) return; tutorialCtx.clearRect(0,0,300,300); tutorialCtx.save(); tutorialCtx.translate(150, 150); tutorialCtx.rotate(Math.sin(time/500)*0.5); drawMiniGrid(tutorialCtx, 0, 0, [], [{x:0, y:1}], true); tutorialCtx.restore(); requestAnimationFrame(tutorialHexAnim); }

function getHexCoords(radius) {
    let hexes = [];
    for (let q = -radius; q <= radius; q++) {
        let r1 = Math.max(-radius, -q - radius);
        let r2 = Math.min(radius, -q + radius);
        for (let r = r1; r <= r2; r++) {
            hexes.push({q, r});
        }
    }
    return hexes;
}

function getHexPixel(q, r, size) {
    const px = size * Math.sqrt(3) * (q + r/2);
    const py = size * 3/2 * r;
    return {x: px, y: py};
}

function drawHexagon(ctx, x, y, size, fill, border) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        const px = x + size * Math.cos(angle);
        const py = y + size * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = COLORS.black;
    ctx.fill(); 
    
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        const px = x - 4 + size * Math.cos(angle);
        const py = y - 4 + size * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = border;
    ctx.stroke();
}

async function startPhase() {
    config = getLevelConfig(level);
    resize();

    sequence = []; traps = []; playerSequence = [];
    
    if (config.isHexagonal) {
        let allHexes = getHexCoords(config.gridSize);
        while(sequence.length < config.sequenceLength) {
            let h = allHexes[Math.floor(Math.random() * allHexes.length)];
            if (sequence.length > 0) {
                let last = sequence[sequence.length-1];
                if (last.x === h.q && last.y === h.r) continue;
            }
            if(!sequence.find(s => s.x===h.q && s.y===h.r)) sequence.push({x: h.q, y: h.r});
        }
        while(traps.length < config.trapCount) {
            let h = allHexes[Math.floor(Math.random() * allHexes.length)];
            if(!sequence.find(s => s.x===h.q && s.y===h.r) && !traps.find(s => s.x===h.q && s.y===h.r)) traps.push({x: h.q, y: h.r});
        }
    } else {
        while(sequence.length < config.sequenceLength) {
            let x = Math.floor(Math.random() * config.gridSize);
            let y = Math.floor(Math.random() * config.gridSize);
            if (sequence.length > 0) {
                let last = sequence[sequence.length-1];
                if (last.x === x && last.y === y) continue;
            }
            if(!sequence.find(s => s.x===x && s.y===y)) sequence.push({x, y});
        }
        while(traps.length < config.trapCount) {
            let x = Math.floor(Math.random() * config.gridSize);
            let y = Math.floor(Math.random() * config.gridSize);
            if(!sequence.find(s => s.x===x && s.y===y) && !traps.find(s => s.x===x && s.y===y)) traps.push({x, y});
        }
    }

    currentState = 'MEMORIZE';
    showMessage("OBSERVE", 2000);
    await wait(1000);
    
    for(let i=0; i<sequence.length; i++) {
        showIndex = i;
        await wait(config.showTime); 
        showIndex = -1;
        await wait(config.isDecaying ? 100 : 200);
    }
    
    if (traps.length > 0) { showMessage("ANOMALIES DETECTED", 1000); await wait(1000); }

    currentState = 'ROTATING';
    const rotDeg = config.possibleRotations[Math.floor(Math.random() * config.possibleRotations.length)];
    targetRotation = rotationAngle + (rotDeg * Math.PI / 180);
    
    targetMirror = 1;
    if (config.allowMirror && Math.random() > 0.5) { targetMirror = -currentMirror; showMessage("DIMENSIONAL INVERSION", 1500); }
    else if (rotDeg !== 0 && !config.isBlind) { showMessage("ROTATING...", 1500); }
    
    if (config.isBlind) showMessage("BLACKOUT", 1500);
    
    await waitForRotation();
    
    currentState = 'INPUT';
    showMessage("INPUT SEQUENCE", 0); 
    
    if (config.timerValue > 0) { maxTime = config.timerValue; timeLeft = maxTime; }
    phaseStartTime = performance.now();
}

function waitForRotation() {
    return new Promise(resolve => {
        const check = setInterval(() => {
            if (Math.abs(targetRotation - rotationAngle) < 0.01 && Math.abs(targetMirror - currentMirror) < 0.05) {
                rotationAngle = targetRotation; currentMirror = targetMirror;
                clearInterval(check); resolve();
            }
        }, 50);
    });
}

canvas.addEventListener('mousedown', handleInputEvent);
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); if(e.touches.length > 0) handleInputEvent(e.touches[0]); }, {passive: false});

function handleInputEvent(e) {
    if (currentState !== 'INPUT') return;
    msgEl.style.opacity = 0;

    const rect = canvas.getBoundingClientRect();
    const cyOffset = 30; 
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 + cyOffset;
    
    let rawX = e.clientX - rect.left - cx;
    let rawY = e.clientY - rect.top - cy;

    rawX = rawX * currentMirror;
    const cos = Math.cos(-rotationAngle);
    const sin = Math.sin(-rotationAngle);
    const rx = rawX * cos - rawY * sin;
    const ry = rawX * sin + rawY * cos;

    if (config.isHexagonal) {
        let allHexes = getHexCoords(config.gridSize);
        let closest = null; let minDist = Infinity;
        for (let h of allHexes) {
            let pt = getHexPixel(h.q, h.r, hexSize);
            let d = Math.hypot(pt.x - rx, pt.y - ry);
            if (d < minDist) { minDist = d; closest = h; }
        }
        if (minDist < hexSize) processClick(closest.q, closest.r);
        return;
    }

    const startOffset = -boardSize / 2;
    if (rx < startOffset || rx > -startOffset || ry < startOffset || ry > -startOffset) return;
    const col = Math.floor((rx - startOffset) / (cellSize + gap));
    const row = Math.floor((ry - startOffset) / (cellSize + gap));
    if (col < 0 || col >= config.gridSize || row < 0 || row >= config.gridSize) return;

    processClick(col, row);
}

function processClick(x, y) {
    totalClicks++;
    if (traps.find(t => t.x === x && t.y === y)) { triggerMistake("ANOMALY TRIGGERED!"); return; }

    const target = sequence[playerSequence.length];
    if (x === target.x && y === target.y) {
        playerSequence.push({x, y});
        correctClicks++;
        reactionTimes.push(performance.now() - phaseStartTime);
        phaseStartTime = performance.now(); 
        
        if (playerSequence.length === sequence.length) {
            level++; updateUI(); currentState = 'SUCCESS'; showMessage("CORRECT", 1000); setTimeout(triggerPhase, 1200);
        }
    } else { triggerMistake("ERROR"); }
}

function triggerMistake(msg) {
    lives--; updateUI();
    rotationAngle += (Math.random() > 0.5 ? 1 : -1) * 0.15;
    if (lives <= 0) { triggerGameOver(); }
    else {
        showMessage(msg, 800); playerSequence = []; phaseStartTime = performance.now(); 
        document.body.style.backgroundColor = COLORS.wrong;
        setTimeout(() => document.body.style.backgroundColor = COLORS.bg, 200);
    }
}

async function triggerGameOver() {
    currentState = 'GAMEOVER'; ui.classList.add('hidden'); gameOverScreen.classList.remove('hidden');
    document.getElementById('final-stats').innerText = `Failed at Phase ${level}.`;
    let avgRt = 0; if (reactionTimes.length > 0) avgRt = (reactionTimes.reduce((a,b)=>a+b,0) / reactionTimes.length / 1000).toFixed(2);
    let acc = 0; if (totalClicks > 0) acc = ((correctClicks / totalClicks) * 100).toFixed(1);
    finalAnalytics.innerHTML = `Avg Reaction: <strong>${avgRt}s</strong> <br> Accuracy: <strong>${acc}%</strong>`;
    
    if (currentUser) {
        if (level > currentHighestPhase) {
            await updateHighestPhase(level);
            currentHighestPhase = level;
            highestPhaseDisplay.innerText = currentHighestPhase;
        }
        
        leaderboardSubmit.style.display = 'none';
        leaderboardList.innerHTML = "Auto-saving to global leaderboard...";
        await submitScore(currentUser.user_metadata.nickname, level, parseFloat(acc), parseFloat(avgRt));
    } else {
        leaderboardSubmit.style.display = 'none';
    }
    loadLeaderboard();
}

async function loadLeaderboard() {
    leaderboardList.innerHTML = "Fetching...";
    const data = await getLeaderboard(10);
    if(data.length === 0) { leaderboardList.innerHTML = "No entries yet."; return; }
    let html = `<table style="width:100%; border-collapse: collapse;"><tr style="border-bottom: 1px solid #880e4f;"><th>RNK</th><th>NAME</th><th>PHS</th><th>RT</th></tr>`;
    data.forEach((row, i) => { html += `<tr><td>${i+1}</td><td>${row.nickname}</td><td>${row.phase}</td><td>${row.avg_reaction_time}s</td></tr>`; });
    html += `</table>`; leaderboardList.innerHTML = html;
}

function drawBrutalistRect(x, y, w, h, fill, border) {
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = border; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = COLORS.black; ctx.fillRect(x + 4, y + 4, w, h);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
}

let lastTime = performance.now();
function loop(now) {
    let dt = now - lastTime; lastTime = now;
    
    if (currentState === 'INPUT' && config.timerValue > 0) {
        timeLeft -= dt;
        if (timeLeft <= 0) { triggerMistake("TIME OUT!"); timeLeft = maxTime; }
    }
    
    if (currentState === 'INPUT' && config.isDrifting) {
        const baseSpeed = 0.05 + (level * 0.002);
        rotationAngle += baseSpeed * LIVE_ROT_SPEED;
        targetRotation = rotationAngle;
    }

    if (currentState !== 'INPUT' || !config.isDrifting) {
        rotationAngle += (targetRotation - rotationAngle) * 0.15;
    }
    
    currentMirror += (targetMirror - currentMirror) * 0.15;

    ctx.fillStyle = COLORS.bg; ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentState === 'IDLE' || currentState === 'LORE' || currentState === 'TUTORIAL') { requestAnimationFrame(loop); return; }

    if (currentState === 'ROTATING' && config.isBlind) {
        ctx.fillStyle = COLORS.black; ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (Math.random() > 0.8) {
            ctx.fillStyle = COLORS.active;
            ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 200, 2);
        }
        requestAnimationFrame(loop); return;
    }

    ctx.save();
    const cyOffset = 30;
    ctx.translate(canvas.width/2, canvas.height/2 + cyOffset);
    ctx.scale(currentMirror, 1);
    ctx.rotate(rotationAngle);
    
    // Draw North Marker
    let markerDist = config.isHexagonal ? (config.gridSize * hexSize * 2) : (boardSize/2 + 40);
    drawBrutalistRect(-15, -markerDist, 30, 15, COLORS.marker, COLORS.black);

    if (config.isHexagonal) {
        // Draw Hex Lines
        if (playerSequence.length > 1) {
            ctx.beginPath(); ctx.strokeStyle = COLORS.black; ctx.lineWidth = 6;
            for (let i=0; i<playerSequence.length; i++) {
                let pt = getHexPixel(playerSequence[i].x, playerSequence[i].y, hexSize);
                if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
            ctx.beginPath(); ctx.strokeStyle = COLORS.correct; ctx.lineWidth = 3;
            for (let i=0; i<playerSequence.length; i++) {
                let pt = getHexPixel(playerSequence[i].x, playerSequence[i].y, hexSize);
                if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
        }

        let allHexes = getHexCoords(config.gridSize);
        for (let h of allHexes) {
            let pt = getHexPixel(h.q, h.r, hexSize);
            let fill = COLORS.cell;
            if (showIndex !== -1 && sequence[showIndex].x === h.q && sequence[showIndex].y === h.r) fill = COLORS.active;
            if (traps.find(t => t.x === h.q && t.y === h.r) && currentState === 'MEMORIZE') fill = COLORS.trap;
            if (playerSequence.find(p => p.x === h.q && p.y === h.r)) fill = COLORS.correct;
            
            let isTargetHex = (currentState === 'INPUT' && sequence[playerSequence.length] && sequence[playerSequence.length].x === h.q && sequence[playerSequence.length].y === h.r);
            if (clairvoyanceEnabled && isTargetHex) fill = 'rgba(57, 255, 20, 0.8)';
            
            drawHexagon(ctx, pt.x, pt.y, hexSize - 2, fill, COLORS.black);
        }
    } else {
        ctx.translate(-boardSize/2, -boardSize/2);
        if (playerSequence.length > 1) {
            ctx.beginPath(); ctx.strokeStyle = COLORS.black; ctx.lineWidth = 6;
            for (let i=0; i<playerSequence.length; i++) {
                const px = playerSequence[i].x * (cellSize + gap) + cellSize/2;
                const py = playerSequence[i].y * (cellSize + gap) + cellSize/2;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.beginPath(); ctx.strokeStyle = COLORS.correct; ctx.lineWidth = 2;
            for (let i=0; i<playerSequence.length; i++) {
                const px = playerSequence[i].x * (cellSize + gap) + cellSize/2;
                const py = playerSequence[i].y * (cellSize + gap) + cellSize/2;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
        }

        for(let y=0; y<config.gridSize; y++) {
            for(let x=0; x<config.gridSize; x++) {
                const px = x * (cellSize + gap);
                const py = y * (cellSize + gap);
                let fill = COLORS.cell;
                if (showIndex !== -1 && sequence[showIndex].x === x && sequence[showIndex].y === y) fill = COLORS.active;
                if (traps.find(t => t.x === x && t.y === y) && currentState === 'MEMORIZE') fill = COLORS.trap;
                if (playerSequence.find(p => p.x === x && p.y === y)) fill = COLORS.correct;
                
                let isTargetSq = (currentState === 'INPUT' && sequence[playerSequence.length] && sequence[playerSequence.length].x === x && sequence[playerSequence.length].y === y);
                if (clairvoyanceEnabled && isTargetSq) fill = 'rgba(57, 255, 20, 0.8)';
                
                drawBrutalistRect(px, py, cellSize, cellSize, fill, COLORS.black);
            }
        }
    }
    ctx.restore();
    
    if (currentState === 'INPUT' && config.timerValue > 0) {
        const barW = Math.min(600, canvas.width - 40);
        const barX = (canvas.width - barW) / 2; const barY = canvas.height - 40;
        ctx.fillStyle = COLORS.black; ctx.fillRect(barX, barY, barW, 15);
        const fillW = barW * (timeLeft / maxTime);
        ctx.fillStyle = (timeLeft / maxTime) < 0.25 ? COLORS.trap : COLORS.active;
        ctx.fillRect(barX + 2, barY + 2, fillW - 4, 11);
    }
    requestAnimationFrame(loop);
}
