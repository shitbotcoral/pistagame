// --- SISTEMA DE ÁUDIO ---
const audioMenu = new Audio('soundmenu.mp3'); audioMenu.loop = true;
const audioAmbient = new Audio('ambientloop.mp3'); audioAmbient.loop = true;
const audioClick = new Audio('click.mp3');
const audioFacSelect = new Audio('facselect.mp3');
const audioPassos = new Audio('passos.mp3');
const audioEliminacao = new Audio('eliminacao.mp3');
const audioTurno = new Audio('trocadeturno.mp3');
const audio10sec = new Audio('10sec.mp3');
const audioWin = {
    TOIC: new Audio('toicwin.mp3'),
    TJF: new Audio('tjfwin.mp3'),
    TJS: new Audio('tjswin.mp3')
};

function playSound(audioObj) {
    audioObj.currentTime = 0;
    audioObj.play().catch(e => console.log("Áudio bloqueado até interação."));
}

document.body.addEventListener('click', () => {
    if (document.getElementById('start-screen').classList.contains('active') || document.getElementById('config-menu').classList.contains('active')) {
        if (audioMenu.paused) audioMenu.play().catch(e => {});
    }
}, { once: true });


// --- CONFIGURAÇÕES GERAIS ---
const fColors = { TOIC: "#ffffff", TJF: "#ef4444", TJS: "#eab308" };
const dirs = { UP: 'COSTAS', DOWN: 'FRENTE', LEFT: 'LADOESQ', RIGHT: 'LADODIR' };

let f1 = null, f2 = null, selecting = 1, tempSelection = null, gameConfigured = false;
let board = new Array(100).fill(null), turn = 1, moves = 0, s1 = 0, s2 = 0;
let mode = 'pve', diff = 'medium', timeL = 300, timer, anim = false, sel = null;
let turnTimeElapsed = 0; 
let goldenScoreMode = false; // Flag do Morte Súbita

function openSubmenu() { playSound(audioClick); switchScreen('start-screen', 'config-menu'); }
function closeSubmenu() { playSound(audioClick); switchScreen('config-menu', 'start-screen'); checkIfReady(); }
function switchScreen(from, to) {
    document.getElementById(from).classList.remove('active');
    document.getElementById(to).classList.add('active');
}

function toggleDifficulty() {
    playSound(audioClick);
    const isPvE = document.getElementById('select-mode').value === 'pve';
    document.getElementById('difficulty-group').style.opacity = isPvE ? "1" : "0.3";
    document.getElementById('difficulty-group').style.pointerEvents = isPvE ? "all" : "none";
    f1 = null; f2 = null; selecting = 1; tempSelection = null; gameConfigured = false;
    updateSelectionUI();
    document.getElementById('btn-start-game').className = 'btn-menu disabled';
    document.getElementById('menu-status-text').innerText = "Defina o conflito para liberar a pista.";
}

function pickFaction(faction) {
    playSound(audioClick);
    if (selecting === 1 && f1 === faction) return;
    if (selecting === 2 && f2 === faction) return;
    if (faction === f1 || faction === f2) return;

    tempSelection = faction;
    updateSelectionUI();

    document.querySelectorAll('.btn-select-faction').forEach(b => b.remove());
    const container = document.getElementById(`container-${faction}`);
    const btn = document.createElement('button');
    btn.className = 'btn-select-faction';
    btn.innerText = `SELECIONAR ${faction}`;
    btn.onclick = (e) => { e.stopPropagation(); confirmSelection(faction); };
    container.appendChild(btn);
}

function confirmSelection(faction) {
    playSound(audioFacSelect);
    if (selecting === 1) { f1 = faction; selecting = 2; } 
    else { f2 = faction; gameConfigured = true; }
    
    tempSelection = null;
    document.querySelectorAll('.btn-select-faction').forEach(b => b.remove());
    updateSelectionUI();
    checkIfReady();
}

function updateSelectionUI() {
    const isPvE = document.getElementById('select-mode').value === 'pve';
    const label = document.getElementById('picking-label');
    
    if (selecting === 1) label.innerText = "JOGADOR 1: SELECIONE SEU BONDE";
    else label.innerText = isPvE ? "DEFINIR CPU: SELECIONE O BONDE RIVAL" : "JOGADOR 2: SELECIONE SEU BONDE";

    ['TOIC', 'TJF', 'TJS'].forEach(f => {
        const card = document.getElementById(`card-${f}`);
        card.className = 'char-card';
        if (f === f1 || f === f2) card.classList.add('locked', `border-${f}`);
        else if (f === tempSelection) card.classList.add(`border-${f}`);
    });
}

function checkIfReady() {
    if (gameConfigured) {
        document.getElementById('btn-start-game').className = 'btn-menu ready'; 
        document.getElementById('menu-status-text').innerText = "CONFLITO DEFINIDO. PISTA LIBERADA!";
    }
}

function goToGame() {
    if (!gameConfigured) return;
    playSound(audioClick);
    
    audioMenu.pause();
    audioAmbient.play().catch(e => {});

    mode = document.getElementById('select-mode').value;
    diff = document.getElementById('select-diff').value;
    timeL = parseInt(document.getElementById('select-time').value);
    
    switchScreen('start-screen', 'game-screen');
    
    document.getElementById('badge-p1').style.background = fColors[f1];
    document.getElementById('badge-p2').style.background = fColors[f2];
    document.getElementById('badge-p1').style.color = f1 === 'TOIC' ? '#000' : '#fff';
    document.getElementById('badge-p2').style.color = f2 === 'TOIC' ? '#000' : '#fff';

    initBoard();
    startTimer();
}

function initBoard() {
    const bEl = document.getElementById('board');
    bEl.innerHTML = ''; board.fill(null);
    turn = 1; moves = 0; s1 = 0; s2 = 0; sel = null; anim = false; 
    turnTimeElapsed = 0; goldenScoreMode = false;
    bEl.className = 'board';
    document.getElementById('timer-display').style.color = "var(--text-light)";

    for (let i = 0; i < 100; i++) {
        let cell = document.createElement('div');
        cell.className = 'cell'; cell.dataset.i = i;
        if(i < 20) board[i] = { p: 2, f: f2, face: dirs.DOWN, moved: false };
        else if(i >= 80) board[i] = { p: 1, f: f1, face: dirs.UP, moved: false };
        cell.onclick = () => clickCell(i);
        bEl.appendChild(cell);
    }
    render();
}

function render() {
    const bEl = document.getElementById('board');
    document.querySelectorAll('.cell').forEach((c, i) => {
        c.innerHTML = ''; c.classList.remove('highlight');
        const p = board[i];
        if (p) {
            let div = document.createElement('div');
            div.className = `piece ${p.moved ? 'moved' : ''} ${i === sel ? 'selected' : ''}`;
            div.style.backgroundImage = `url('${p.f}_${p.face}.png')`;
            let row = Math.floor(i / 10);
            div.style.zIndex = bEl.classList.contains('p2-turn') ? (10 - row) : row; 
            c.appendChild(div);
        }
    });
    document.getElementById('badge-p1').innerText = s1;
    document.getElementById('badge-p2').innerText = s2;
    
    if (goldenScoreMode) {
        document.getElementById('game-status').innerText = `MORTE SÚBITA - Turno: J${turn}`;
    } else {
        document.getElementById('game-status').innerText = `Turno: J${turn} - Ações: ${moves}/5`;
    }
}

function clickCell(i) {
    if(anim || (mode === 'pve' && turn === 2)) return;
    const cellEl = document.querySelector(`[data-i='${i}']`);
    if(cellEl.classList.contains('highlight')) return movePieceWithSlide(sel, i);
    
    sel = null; document.getElementById('error-msg').innerText = "";
    document.querySelectorAll('.highlight').forEach(el => el.classList.remove('highlight'));
    
    const p = board[i];
    if(p && p.p === turn) {
        if(p.moved) { document.getElementById('error-msg').innerText = "Membro já agiu!"; return render(); }
        if(moves >= 5) { document.getElementById('error-msg').innerText = "Limite de ações atingido!"; return render(); }
        sel = i; render();
        getValidMoves(i).forEach(idx => document.querySelector(`[data-i='${idx}']`).classList.add('highlight'));
    } else render();
}

function getValidMoves(index) {
    let m = [], r = Math.floor(index / 10), c = index % 10;
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(d => {
        let nr = r + d[0], nc = c + d[1];
        while (nr >= 0 && nr < 10 && nc >= 0 && nc < 10 && board[nr * 10 + nc] === null) {
            m.push(nr * 10 + nc); nr += d[0]; nc += d[1];
        }
    });
    return m;
}

function movePieceWithSlide(from, to) {
    anim = true;
    document.querySelectorAll('.highlight').forEach(el => el.classList.remove('highlight'));
    
    const p = board[from];
    const rF = Math.floor(from / 10), cF = from % 10;
    const rT = Math.floor(to / 10), cT = to % 10;
    const isRot = document.getElementById('board').classList.contains('p2-turn');

    let newFace;
    if (Math.abs(rT - rF) > Math.abs(cT - cF)) newFace = (rT < rF) ? dirs.UP : dirs.DOWN;
    else newFace = (cT > cF) ? dirs.RIGHT : dirs.LEFT;
    p.face = newFace;

    const fC = document.querySelector(`[data-i='${from}']`), tC = document.querySelector(`[data-i='${to}']`);
    const pDiv = fC.querySelector('.piece');
    
    pDiv.style.backgroundImage = `url('${p.f}_${newFace}.png')`;
    pDiv.style.zIndex = "100"; 

    const dist = Math.abs(rT - rF) + Math.abs(cT - cF); 
    const duration = 300; 
    const stepTime = duration / dist; 

    for (let i = 0; i < dist; i++) {
        setTimeout(() => {
            audioPassos.currentTime = 0; 
            audioPassos.play().catch(e => {});
        }, i * stepTime);
    }

    const dx = tC.offsetLeft - fC.offsetLeft, dy = tC.offsetTop - fC.offsetTop;
    pDiv.style.transform = `translate(${dx}px, ${dy}px) ${isRot ? 'rotate(-180deg)' : ''}`;

    setTimeout(() => {
        audioPassos.pause(); audioPassos.currentTime = 0;
        board[to] = p; board[from] = null; p.moved = true; moves++; sel = null;
        pDiv.style.transform = ''; 
        checkCaptures(); render(); checkEndGame(); anim = false; 
    }, duration);
}

function checkCaptures() {
    let rem = [], vis = new Set();
    for(let i=0; i<100; i++) {
        if(board[i] && !vis.has(i)) {
            let grp = [], q = [i], esc = false; vis.add(i);
            let head = 0;
            while(head < q.length) {
                let curr = q[head++]; grp.push(curr);
                let r = Math.floor(curr / 10), c = curr % 10;
                [[-1,0],[1,0],[0,-1],[0,1]].forEach(d => {
                    let nr = r + d[0], nc = c + d[1];
                    if(nr>=0 && nr<10 && nc>=0 && nc<10) {
                        let nIdx = nr * 10 + nc;
                        if(board[nIdx] === null) esc = true;
                        else if(board[nIdx].p === board[i].p && !vis.has(nIdx)) { vis.add(nIdx); q.push(nIdx); }
                    }
                });
            }
            if(!esc) grp.forEach(id => rem.push(id));
        }
    }
    
    if(rem.length > 0) {
        playSound(audioEliminacao);
        rem.forEach(id => { if(board[id].p === 1) s2++; else s1++; board[id] = null; });
        
        // Regra do Golden Score: Quem pontuar vence na hora!
        if (goldenScoreMode) {
            setTimeout(() => processGameOver("PONTO DE OURO! A RUA TEM UM NOVO DONO!"), 100);
        }
    }
}

function activateGoldenScore() {
    goldenScoreMode = true;
    clearInterval(timer);
    playSound(audioFacSelect);
    document.getElementById('timer-display').innerText = "MORTE SÚBITA";
    document.getElementById('timer-display').style.color = "#e11d48";
}

function checkEndGame() {
    let p1 = board.filter(p => p && p.p === 1).length;
    let p2 = board.filter(p => p && p.p === 2).length;
    
    if (p1 <= 2 || p2 <= 2) {
        if (s1 === s2) {
            if (!goldenScoreMode) activateGoldenScore();
        } else {
            processGameOver("UMA FACÇÃO FOI DOMINADA NAS RUAS!");
        }
    }
}

function confirmTurn(force = false) {
    if(anim) return;
    if(!force && moves < 3) return document.getElementById('error-msg').innerText = "Tática exige no mínimo 3 ações!";
    document.getElementById('error-msg').innerText = "";
    
    playSound(audioTurno);

    turn = turn === 1 ? 2 : 1; moves = 0; sel = null;
    turnTimeElapsed = 0; 
    
    board.forEach(p => { if(p) { p.moved = false; p.face = p.p === turn ? dirs.UP : dirs.DOWN; } });
    
    const bEl = document.getElementById('board');
    if(turn === 2) bEl.classList.add('p2-turn'); else bEl.classList.remove('p2-turn');
    
    render();
    if(turn === 2 && mode === 'pve') { anim = true; setTimeout(() => { anim = false; playCPU(); }, 800); }
}

function evalMove(tBoard, from, to) {
    let p = tBoard[from]; tBoard[to] = p; tBoard[from] = null; 
    let score = 0, rem = [], vis = new Set();
    
    for(let i=0; i<100; i++) {
        if(tBoard[i] && !vis.has(i)) {
            let grp = [], q = [i], esc = false; vis.add(i);
            while(q.length) {
                let cur = q.shift(); grp.push(cur);
                let r = Math.floor(cur/10), c = cur%10;
                [[-1,0],[1,0],[0,-1],[0,1]].forEach(d => {
                    let nr = r+d[0], nc = c+d[1];
                    if(nr>=0 && nr<10 && nc>=0 && nc<10) {
                        if(!tBoard[nr*10+nc]) esc = true;
                        else if(tBoard[nr*10+nc].p === tBoard[i].p && !vis.has(nr*10+nc)) { vis.add(nr*10+nc); q.push(nr*10+nc); }
                    }
                });
            }
            if(!esc) grp.forEach(id => rem.push(id));
        }
    }
    rem.forEach(id => { if(tBoard[id].p === 1) score += 5000; if(tBoard[id].p === 2) score -= 10000; });

    let rT = Math.floor(to/10), cT = to%10, minDist = 999;
    for(let i=0; i<100; i++) {
        if(tBoard[i] && tBoard[i].p === 1) {
            let dist = Math.abs(rT - Math.floor(i/10)) + Math.abs(cT - i%10);
            if(dist < minDist) minDist = dist;
        }
    }
    score -= minDist * 10; 
    tBoard[from] = p; tBoard[to] = null; return score;
}

function playCPU() {
    let mToMake = diff === 'easy' ? Math.floor(Math.random() * 2) + 3 : 5; 
    let count = 0;
    
    function nextMove() {
        if(count >= mToMake) return confirmTurn(true); 
        let myPcs = []; board.forEach((p,i) => { if(p && p.p===2 && !p.moved) myPcs.push(i); });
        if(!myPcs.length) return confirmTurn(true); 

        let bestScore = -Infinity, bestMove = null;
        let tempBoard = board.map(x => x ? {...x} : null);
        let pcsToEval = (diff !== 'insane' && myPcs.length > 5) ? Array.from({length: 5}, () => myPcs[Math.floor(Math.random()*myPcs.length)]) : myPcs;

        pcsToEval.forEach(from => {
            let tgts = getValidMoves(from);
            tgts.forEach(to => {
                let score = evalMove(tempBoard, from, to) + Math.random() * 5; 
                if(score > bestScore) { bestScore = score; bestMove = {f: from, t: to}; }
            });
        });

        if(bestMove) { 
            movePieceWithSlide(bestMove.f, bestMove.t); count++; 
            setTimeout(nextMove, diff === 'insane' ? 550 : (diff === 'easy' ? 1000 : 800)); 
        } else confirmTurn(true); 
    }
    nextMove();
}

function startTimer() {
    clearInterval(timer); 
    turnTimeElapsed = 0;
    updateTimerUI();
    
    timer = setInterval(() => {
        // Se bater zero e for Morte Súbita
        if(timeL <= 0) {
            if (s1 === s2) {
                if (!goldenScoreMode) activateGoldenScore();
            } else {
                processGameOver("A POLÍCIA CHEGOU E A BRINCADEIRA ACABOU!");
            }
            return;
        }

        const isHumanTurn = !(mode === 'pve' && turn === 2);

        if (isHumanTurn && !anim && !goldenScoreMode) {
            turnTimeElapsed++;
            
            if (turnTimeElapsed === 15) {
                playSound(audioFacSelect); 
            }
            
            if (turnTimeElapsed >= 15) {
                return; // O relógio global não baixa
            }
        }

        if(timeL <= 90000 && !goldenScoreMode) {
            timeL--; 
            updateTimerUI();
        }
    }, 1000);
}

function updateTimerUI() {
    if(goldenScoreMode) return;
    if(timeL > 90000) return document.getElementById('timer-display').innerText = "∞";
    let m = Math.floor(timeL/60).toString().padStart(2,'0'), s = (timeL%60).toString().padStart(2,'0');
    document.getElementById('timer-display').innerText = `${m}:${s}`;

    if(timeL === 10) playSound(audio10sec);
}

function processGameOver(reason) {
    clearInterval(timer);
    audioAmbient.pause(); 
    audio10sec.pause(); 
    
    switchScreen('game-screen', 'victory-screen');
    
    const winF = s1 > s2 ? f1 : (s2 > s1 ? f2 : f1); 
    const losF = s1 > s2 ? f2 : (s2 > s1 ? f1 : f2);
    
    if(audioWin[winF]) playSound(audioWin[winF]);

    document.getElementById('victory-reason').innerText = reason;
    document.getElementById('victory-text').innerText = `${winF} VENCEU!`;
    document.getElementById('victory-text').style.color = fColors[winF];
    
    // Atualiza o placar
    document.getElementById('victory-score').innerText = `PLACAR FINAL: ${f1} ${s1} x ${s2} ${f2}`;

    document.getElementById('winner-sprite').style.backgroundImage = `url('${winF}_FRENTE.png')`;
    document.getElementById('loser-sprite').style.backgroundImage = `url('${losF}_FRENTE.png')`;
}