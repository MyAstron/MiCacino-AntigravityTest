// --- Core Engine & Utility ---
const SUITS = ['♠', '♣', '♥', '♦'];
const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

class Card {
    constructor(suit, value) {
        this.suit = suit;
        this.value = value;
        this.isRed = suit === '♥' || suit === '♦';
    }

    getNumericValue(isBlackjack = true) {
        if (this.value === 'A') return isBlackjack ? 11 : 1;
        if (['J', 'Q', 'K'].includes(this.value)) return 10;
        return parseInt(this.value);
    }

    getDanesRank() {
        const order = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
        return order.indexOf(this.value);
    }

    render(isBack = false, onClick = null) {
        const cardDiv = document.createElement('div');
        cardDiv.className = `card ${this.isRed ? 'red' : ''} ${isBack ? 'back' : ''}`;

        if (!isBack) {
            cardDiv.innerHTML = `
                <div style="font-size: 1.2rem; font-weight: bold;">${this.value}${this.suit}</div>
                <div style="font-size: 2.5rem; align-self: center;">${this.suit}</div>
                <div style="font-size: 1.2rem; font-weight: bold; transform: rotate(180deg);">${this.value}${this.suit}</div>
            `;
        }

        if (onClick) {
            cardDiv.style.cursor = 'pointer';
            cardDiv.onclick = (e) => {
                e.stopPropagation();
                onClick();
            };
        }
        return cardDiv;
    }
}

class Deck {
    constructor() {
        this.cards = [];
        this.reset();
    }
    reset() {
        this.cards = [];
        for (let suit of SUITS) for (let value of VALUES) this.cards.push(new Card(suit, value));
        this.shuffle();
    }
    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }
    draw() { return this.cards.pop(); }
}

// --- App State ---
const deck = new Deck();
let currentView = 'hub';
let blackjackState = { playerHand: [], dealerHand: [], gameOver: false };
let hlState = { currentCard: null, streak: 0, gameOver: false };
let danesState = {
    players: {
        human: { hand: [], visible: [], hidden: [] },
        bot: { hand: [], visible: [], hidden: [] }
    },
    pile: [],
    discard: [],
    turn: 'human',
    phase: 'swap',
    gameOver: false,
    selectedHandIndex: null
};

// --- Navigation ---
function showHub() {
    document.querySelectorAll('.game-view').forEach(v => v.style.display = 'none');
    document.getElementById('hub-view').style.display = 'grid';
    currentView = 'hub';
}

function startGame(game) {
    document.getElementById('hub-view').style.display = 'none';
    if (game === 'blackjack') {
        document.getElementById('blackjack-view').style.display = 'flex';
        resetBlackjack();
    } else if (game === 'high-low') {
        document.getElementById('high-low-view').style.display = 'flex';
        resetHighLow();
    } else if (game === 'danes') {
        document.getElementById('danes-view').style.display = 'flex';
        resetDanes();
    }
}

// --- Danes Implementation ---
function resetDanes() {
    deck.reset();
    danesState = {
        players: {
            human: { hand: [], visible: [], hidden: [] },
            bot: { hand: [], visible: [], hidden: [] }
        },
        pile: [],
        discard: [],
        turn: 'human',
        phase: 'swap',
        gameOver: false,
        selectedHandIndex: null
    };

    // Deal strictly: 3 hidden, 3 visible, 3 hand
    for (let p of ['human', 'bot']) {
        for (let i = 0; i < 3; i++) danesState.players[p].hidden.push(deck.draw());
        for (let i = 0; i < 3; i++) danesState.players[p].visible.push(deck.draw());
        for (let i = 0; i < 3; i++) danesState.players[p].hand.push(deck.draw());
    }

    updateDanesUI();
    setDanesMessage("Intercambia cartas o haz clic en el BANCO para empezar");
}

function updateDanesUI() {
    const renderRow = (id, cards, type, isPlayer) => {
        const div = document.getElementById(id);
        div.innerHTML = '';
        cards.forEach((card, idx) => {
            const isBack = (type === 'hidden');
            const onClick = isPlayer ? () => handleDanesCardClick(type, idx) : null;
            const el = card.render(isBack, onClick);
            if (isPlayer && type === 'hand' && danesState.selectedHandIndex === idx) el.classList.add('selected');
            div.appendChild(el);
        });
    };

    renderRow('danes-player-hand', danesState.players.human.hand, 'hand', true);
    renderRow('player-visible', danesState.players.human.visible, 'visible', true);
    renderRow('player-hidden', danesState.players.human.hidden, 'hidden', true);

    // Bot UI (partially masked)
    const renderBotRow = (id, cards, isBack) => {
        const div = document.getElementById(id);
        div.innerHTML = '';
        cards.forEach(card => div.appendChild(card.render(isBack)));
    };
    renderBotRow('bot-visible', danesState.players.bot.visible, false);
    renderBotRow('bot-hidden', danesState.players.bot.hidden, true);
    // Card Counts
    document.getElementById('deck-count').innerText = deck.cards.length;
    document.getElementById('pile-count').innerText = danesState.pile.length;
    document.getElementById('discard-count').innerText = danesState.discard.length;

    // Dynamic Scaling based on card count
    const deckEl = document.getElementById('danes-deck');
    const deckScale = 0.8 + (deck.cards.length / 52) * 0.3; // Grows from 0.8 to 1.1
    deckEl.style.transform = `scale(${deckScale})`;

    const pileContainer = document.getElementById('danes-pile-container');
    const pileScale = 0.8 + (danesState.pile.length / 20) * 0.3; // Grows with size
    pileContainer.style.transform = `scale(${pileScale})`;

    pileContainer.innerHTML = '';
    const visibleCards = danesState.pile.slice(-5);
    visibleCards.forEach((card, idx) => {
        const el = card.render();
        el.style.position = 'absolute';
        el.style.top = `${idx * 2}px`;
        el.style.left = `${idx * 2}px`;
        el.style.zIndex = idx;
        pileContainer.appendChild(el);
    });

    if (danesState.pile.length === 0) {
        pileContainer.innerHTML = '<div class="card empty" style="border:2px dashed rgba(255,255,255,0.3); display:flex; align-items:center; justify-content:center; opacity:0.3;">?</div>';
    }

    // Render Discard
    const discardContainer = document.getElementById('danes-discard-container');
    discardContainer.innerHTML = '';
    if (danesState.discard.length > 0) {
        const discCard = danesState.discard[danesState.discard.length - 1];
        // Discarded cards are face-up but styled via CSS (darker)
        const el = discCard.render(false);
        el.classList.add('discarded');
        discardContainer.appendChild(el);
    } else {
        discardContainer.innerHTML = '<div class="card empty" style="border:1px solid rgba(255,255,255,0.1); display:flex; align-items:center; justify-content:center; opacity:0.1;">V</div>';
    }
}

function handleDanesCardClick(type, idx) {
    if (danesState.gameOver || danesState.turn !== 'human') return;

    if (danesState.phase === 'swap') {
        if (type === 'hand') {
            danesState.selectedHandIndex = (danesState.selectedHandIndex === idx) ? null : idx;
        } else if (type === 'visible' && danesState.selectedHandIndex !== null) {
            const hCard = danesState.players.human.hand[danesState.selectedHandIndex];
            const vCard = danesState.players.human.visible[idx];
            danesState.players.human.hand[danesState.selectedHandIndex] = vCard;
            danesState.players.human.visible[idx] = hCard;
            danesState.selectedHandIndex = null;
        }
    } else {
        // Play Phase
        const player = danesState.players.human;
        if (type === 'hand') {
            const card = player.hand[idx];
            const indices = player.hand.map((c, i) => c.value === card.value ? i : -1).filter(i => i !== -1);
            const cards = indices.map(i => player.hand[i]);
            tryPlayCards(cards, 'hand', indices);
        } else if (type === 'visible' && player.hand.length === 0) {
            const card = player.visible[idx];
            const indices = player.visible.map((c, i) => c.value === card.value ? i : -1).filter(i => i !== -1);
            const cards = indices.map(i => player.visible[i]);
            tryPlayCards(cards, 'visible', indices);
        } else if (type === 'hidden' && player.hand.length === 0 && player.visible.length === 0) {
            tryPlayCards([player.hidden[idx]], 'hidden', [idx]);
        }
    }
    updateDanesUI();
}

function handleDeckClick() {
    if (danesState.gameOver) return;
    if (danesState.phase === 'swap') {
        danesState.phase = 'play';
        const c = deck.draw();
        danesState.pile.push(c);
        setDanesMessage(`¡Partida iniciada! Pila: ${c.value}. Haz clic en tus cartas.`);
    } else {
        setDanesMessage("El banco solo sirve para iniciar. Haz clic en el POZO para recoger.");
    }
    updateDanesUI();
}

function handlePileClick() {
    if (danesState.gameOver || danesState.phase === 'swap' || danesState.turn !== 'human') return;

    if (danesState.pile.length > 0) {
        setDanesMessage("Recoges la pila. Turno Bot.");
        danesState.players.human.hand.push(...danesState.pile);
        danesState.pile = [];
        danesState.selectedHandIndex = null;
        danesState.turn = 'bot';
        updateDanesUI();
        setTimeout(botDanesTurn, 1000);
    } else {
        setDanesMessage("¡El pozo está vacío! Tira cualquier carta.");
    }
}

function tryPlayCards(cards, source, indices) {
    const playValue = cards[0].value;
    const isOnly8s = playValue === '8';
    const isOnly2s = playValue === '2';

    const effectiveTopCard = getEffectiveTopCard();
    const effectiveTopRank = effectiveTopCard ? effectiveTopCard.getDanesRank() : -1;
    const playRank = cards[0].getDanesRank();

    // Logic: 
    // 1. '2' is VIP: Can be played on anything.
    // 2. '8' is Wild: Can be played on anything.
    // 3. Anything can be played on '2'.
    // 4. If top is '7', must play <= 7 (Ranks 3,4,5,6,7).
    // 5. Normal: must play >= Top.

    let isValid = false;
    if (isOnly8s || isOnly2s) {
        isValid = true;
    } else if (!effectiveTopCard || effectiveTopCard.value === '2') {
        isValid = true;
    } else if (effectiveTopCard.value === '7') {
        if (playRank <= 4) isValid = true;
    } else {
        if (playRank === effectiveTopRank) isValid = true;
        else if (effectiveTopRank === 12 && playRank === 0) isValid = true;
        else if (playRank > effectiveTopRank) isValid = true;
    }

    const p = danesState.players.human;
    if (source === 'hidden') {
        // Surprise Play
        danesState.pile.push(...cards);
        p.hidden.splice(indices[0], 1);
        updateDanesUI();

        if (isValid) {
            setDanesMessage(`¡Sorpresa! El ${playValue} es válido.`);
            const cleaned = checkPileClean();
            if (cleaned) setDanesMessage("¡Y además limpiaste la mesa!");
            checkWin();

            if (cleaned || isOnly8s || isOnly2s) {
                // Keep turn logic handled implicitly (turn doesn't change)
            } else {
                danesState.turn = 'bot';
                setTimeout(botDanesTurn, 1000);
            }
        } else {
            setDanesMessage(`¡Mala suerte! El ${playValue} no servía. Recoges todo.`);
            p.hand.push(...danesState.pile);
            danesState.pile = [];
            danesState.turn = 'bot';
            setTimeout(botDanesTurn, 1000);
        }
        updateDanesUI();
        return;
    }

    if (isValid) {
        danesState.pile.push(...cards);

        if (source === 'hand') {
            indices.sort((a, b) => b - a).forEach(i => p.hand.splice(i, 1));
            while (p.hand.length < 3 && deck.cards.length > 0) p.hand.push(deck.draw());
        } else if (source === 'visible') {
            indices.sort((a, b) => b - a).forEach(i => p.visible.splice(i, 1));
        }

        const cleaned = checkPileClean();
        updateDanesUI();
        checkWin();

        if (!danesState.gameOver) {
            if (cleaned) {
                setDanesMessage("¡Mesa limpia! Sigues jugando.");
            } else if (isOnly8s) {
                const nextTarget = getEffectiveTopCard();
                const targetText = nextTarget ? nextTarget.value : "cualquiera";
                setDanesMessage(`Comodín 8: Sigues jugando. (A batir: ${targetText})`);
            } else {
                danesState.turn = 'bot';
                if (isOnly2s) setDanesMessage("Comodín 2: Mesa abierta. Turno Bot.");
                else setDanesMessage(`Jugaste ${cards[0].value}. Turno Bot.`);
                setTimeout(botDanesTurn, 1000);
            }
        }
    } else {
        const req = (effectiveTopCard && effectiveTopCard.value === '7') ? "MENOR o igual a 7" : "MAYOR o igual";
        const valText = effectiveTopCard ? effectiveTopCard.value : "";
        setDanesMessage(`¡No es válida! Se requiere ${req} ${valText ? 'a ' + valText : ''}`);
        setTimeout(() => setDanesMessage(danesState.turn === 'human' ? "Tu turno" : ""), 2500);
    }
}

function getEffectiveTopCard() {
    for (let i = danesState.pile.length - 1; i >= 0; i--) {
        if (danesState.pile[i].value !== '8') {
            return danesState.pile[i];
        }
    }
    return null;
}

function getEffectiveTopRank() {
    const card = getEffectiveTopCard();
    return card ? card.getDanesRank() : -1;
}

function checkPileClean() {
    if (danesState.pile.length === 0) return false;

    const topCard = danesState.pile[danesState.pile.length - 1];
    let shouldClean = false;

    // Rule 1: Played a 10
    if (topCard.value === '10') shouldClean = true;

    // Rule 2: 4 cards of same value on top (EXCLUDING 8s)
    if (danesState.pile.length >= 4) {
        const last4 = danesState.pile.slice(-4);
        if (last4[0].value !== '8' && last4.every(c => c.value === last4[0].value)) {
            shouldClean = true;
        }
    }

    if (shouldClean) {
        danesState.discard.push(...danesState.pile);
        danesState.pile = [];
        return true;
    }
    return false;
}

function botDanesTurn() {
    if (danesState.gameOver) return;
    const bot = danesState.players.bot;

    const findPlayable = (col) => {
        // Priority 1: 2s (VIP)
        const twos = col.filter(c => c.value === '2');
        if (twos.length > 0) {
            const matchIdx = col.map((c, idx) => c.value === '2' ? idx : -1).filter(idx => idx !== -1);
            return { matches: twos, matchIdx };
        }

        // Priority 2: 8s (Wild)
        const eights = col.filter(c => c.value === '8');
        if (eights.length > 0) {
            const matchIdx = col.map((c, idx) => c.value === '8' ? idx : -1).filter(idx => idx !== -1);
            return { matches: eights, matchIdx };
        }

        const effectiveTop = getEffectiveTopCard();
        const effectiveRank = effectiveTop ? effectiveTop.getDanesRank() : -1;
        const isSeven = effectiveTop && effectiveTop.value === '7';

        for (let i = 0; i < col.length; i++) {
            const pr = col[i].getDanesRank();
            let canLink = false;

            if (!effectiveTop || effectiveTop.value === '2') {
                canLink = true;
            } else if (isSeven) {
                if (pr <= 4) canLink = true;
            } else {
                if (pr === effectiveRank || pr > effectiveRank || (effectiveRank === 12 && pr === 0)) {
                    canLink = true;
                }
            }

            if (canLink) {
                const val = col[i].value;
                const matches = col.filter(c => c.value === val);
                const matchIdx = col.map((c, idx) => c.value === val ? idx : -1).filter(idx => idx !== -1);
                return { matches, matchIdx };
            }
        }
        return null;
    };

    let play = null, src = '';
    if (bot.hand.length > 0) { play = findPlayable(bot.hand); src = 'hand'; }
    else if (bot.visible.length > 0) { play = findPlayable(bot.visible); src = 'visible'; }
    else if (bot.hidden.length > 0) {
        // Bot plays a random hidden card (Surprise)
        const idx = Math.floor(Math.random() * bot.hidden.length);
        const card = bot.hidden[idx];
        const effectiveTop = getEffectiveTopCard();
        const effectiveRank = effectiveTop ? effectiveTop.getDanesRank() : -1;
        const isSeven = effectiveTop && effectiveTop.value === '7';

        let isValid = false;
        const cr = card.getDanesRank();
        if (card.value === '2' || card.value === '8' || !effectiveTop || effectiveTop.value === '2') isValid = true;
        else if (isSeven && cr <= 4) isValid = true;
        else if (cr === effectiveRank || cr > effectiveRank || (effectiveRank === 12 && cr === 0)) isValid = true;

        danesState.pile.push(card);
        bot.hidden.splice(idx, 1);
        updateDanesUI();

        if (isValid) {
            setDanesMessage(`El Bot reveló un ${card.value} ¡y es válido!`);
            const cleaned = checkPileClean();
            if (cleaned) {
                setDanesMessage("El Bot limpió la mesa con su sorpresa.");
                setTimeout(botDanesTurn, 1500);
                return;
            }
            if (card.value === '2' || card.value === '8') {
                setTimeout(botDanesTurn, 1000);
                return;
            }
            danesState.turn = 'human';
        } else {
            setDanesMessage(`El Bot reveló un ${card.value} ¡y NO sirve! Recoge todo.`);
            bot.hand.push(...danesState.pile);
            danesState.pile = [];
            danesState.turn = 'human';
        }
        updateDanesUI();
        checkWin();
        return;
    }

    if (play) {
        danesState.pile.push(...play.matches);
        const playVal = play.matches[0].value;
        const keepsTurn = playVal === '8'; // Only 8 keeps turn

        if (src === 'hand') {
            play.matchIdx.sort((a, b) => b - a).forEach(i => bot.hand.splice(i, 1));
            while (bot.hand.length < 3 && deck.cards.length > 0) bot.hand.push(deck.draw());
        } else if (src === 'visible') play.matchIdx.sort((a, b) => b - a).forEach(i => bot.visible.splice(i, 1));
        else bot.hidden.splice(play.matchIdx[0], 1);

        const cleaned = checkPileClean();
        updateDanesUI();

        if (cleaned) {
            setDanesMessage("El Bot limpió la mesa y sigue jugando.");
            setTimeout(botDanesTurn, 1500);
            return;
        } else if (keepsTurn) {
            setDanesMessage(`El Bot jugó un 8 y sigue jugando.`);
            setTimeout(botDanesTurn, 1000);
            return;
        } else {
            if (playVal === '2') setDanesMessage("Bot jugó un 2. Mesa abierta. Tu turno.");
            else setDanesMessage(`Bot jugó ${play.matches[0].value}. Tu turno.`);
            danesState.turn = 'human';
        }
    } else {
        // Bot picks up pile if it can't play
        if (danesState.pile.length > 0) {
            setDanesMessage("El Bot recoge la pila. Tu turno libre.");
            bot.hand.push(...danesState.pile);
            danesState.pile = [];
        } else {
            setDanesMessage("El Bot no tiene qué jugar. Tu turno libre.");
        }
        danesState.turn = 'human';
    }

    updateDanesUI();
    checkWin();
}

function checkWin() {
    const h = danesState.players.human, b = danesState.players.bot;
    const empty = (p) => p.hand.length === 0 && p.visible.length === 0 && p.hidden.length === 0;
    if (empty(h)) { setDanesMessage("¡GANASTE!"); danesState.gameOver = true; }
    else if (empty(b)) { setDanesMessage("PERDISTE."); danesState.gameOver = true; }
}

function setDanesMessage(msg) {
    document.getElementById('danes-message').innerText = msg;
}

// --- Rest of games ---
function resetBlackjack() {
    deck.reset();
    blackjackState = { playerHand: [deck.draw(), deck.draw()], dealerHand: [deck.draw(), deck.draw()], gameOver: false };
    updateBlackjackUI();
    document.getElementById('game-message').innerText = '';
    document.getElementById('reset-bj-btn').style.display = 'none';
}
function updateBlackjackUI() {
    const p = document.getElementById('player-hand'), d = document.getElementById('dealer-hand');
    if (!p || !d) return;
    p.innerHTML = ''; d.innerHTML = '';
    blackjackState.playerHand.forEach(c => p.appendChild(c.render()));
    blackjackState.dealerHand.forEach((c, i) => d.appendChild(c.render(i === 0 && !blackjackState.gameOver)));
    document.getElementById('player-score').innerText = `Tú: ${calculateScore(blackjackState.playerHand)}`;
    document.getElementById('dealer-score').innerText = blackjackState.gameOver ? `Crupier: ${calculateScore(blackjackState.dealerHand)}` : 'Crupier: ?';
}
function calculateScore(h) {
    let s = h.reduce((a, c) => a + c.getNumericValue(), 0), aces = h.filter(c => c.value === 'A').length;
    while (s > 21 && aces > 0) { s -= 10; aces--; } return s;
}
function hit() {
    if (blackjackState.gameOver) return;
    blackjackState.playerHand.push(deck.draw()); updateBlackjackUI();
    if (calculateScore(blackjackState.playerHand) > 21) { blackjackState.gameOver = true; document.getElementById('game-message').innerText = "BUST!"; document.getElementById('reset-bj-btn').style.display = 'block'; }
}
async function stand() {
    if (blackjackState.gameOver) return;
    blackjackState.gameOver = true;
    while (calculateScore(blackjackState.dealerHand) < 17) { blackjackState.dealerHand.push(deck.draw()); updateBlackjackUI(); await new Promise(r => setTimeout(r, 600)); }
    const ps = calculateScore(blackjackState.playerHand), ds = calculateScore(blackjackState.dealerHand);
    document.getElementById('game-message').innerText = ds > 21 || ps > ds ? "GANASTE" : (ps < ds ? "PERDISTE" : "EMPATE");
    document.getElementById('reset-bj-btn').style.display = 'block';
}

function resetHighLow() {
    deck.reset(); hlState = { currentCard: deck.draw(), streak: 0, gameOver: false };
    document.getElementById('current-card').innerHTML = ''; document.getElementById('current-card').appendChild(hlState.currentCard.render());
    document.getElementById('hl-streak').innerText = '0'; document.getElementById('reset-hl-btn').style.display = 'none'; document.getElementById('hl-message').innerText = '';
}
function guess(v) {
    if (hlState.gameOver) return;
    const next = deck.draw(); document.getElementById('next-card').innerHTML = ''; document.getElementById('next-card').appendChild(next.render());
    const c = hlState.currentCard.getNumericValue(false), n = next.getNumericValue(false);
    if ((v === 'higher' && n >= c) || (v === 'lower' && n <= c)) {
        hlState.streak++; document.getElementById('hl-streak').innerText = hlState.streak;
        setTimeout(() => { hlState.currentCard = next; document.getElementById('current-card').innerHTML = ''; document.getElementById('current-card').appendChild(next.render()); document.getElementById('next-card').innerHTML = '?'; }, 1000);
    } else { hlState.gameOver = true; document.getElementById('hl-message').innerText = "FIN"; document.getElementById('reset-hl-btn').style.display = 'block'; }
}

showHub();
