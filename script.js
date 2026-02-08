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

    render() {
        const cardDiv = document.createElement('div');
        cardDiv.className = `card ${this.isRed ? 'red' : ''}`;
        cardDiv.innerHTML = `
            <div style="font-size: 1.2rem; font-weight: bold;">${this.value}${this.suit}</div>
            <div style="font-size: 2.5rem; align-self: center;">${this.suit}</div>
            <div style="font-size: 1.2rem; font-weight: bold; transform: rotate(180deg);">${this.value}${this.suit}</div>
        `;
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
        for (let suit of SUITS) {
            for (let value of VALUES) {
                this.cards.push(new Card(suit, value));
            }
        }
        this.shuffle();
    }

    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    draw() {
        return this.cards.pop();
    }
}

// --- App State ---
const deck = new Deck();
let blackjackState = {
    playerHand: [],
    dealerHand: [],
    gameOver: false
};
let hlState = {
    currentCard: null,
    streak: 0,
    gameOver: false
};

// --- Navigation ---
function showHub() {
    document.getElementById('hub-view').style.display = 'grid';
    document.getElementById('blackjack-view').style.display = 'none';
    document.getElementById('high-low-view').style.display = 'none';
}

function startGame(game) {
    document.getElementById('hub-view').style.display = 'none';
    if (game === 'blackjack') {
        document.getElementById('blackjack-view').style.display = 'flex';
        resetBlackjack();
    } else {
        document.getElementById('high-low-view').style.display = 'flex';
        resetHighLow();
    }
}

// --- Blackjack Logic ---
function resetBlackjack() {
    deck.reset();
    blackjackState = {
        playerHand: [deck.draw(), deck.draw()],
        dealerHand: [deck.draw(), deck.draw()],
        gameOver: false
    };
    updateBlackjackUI();
    
    document.getElementById('hit-btn').disabled = false;
    document.getElementById('stand-btn').disabled = false;
    document.getElementById('reset-bj-btn').style.display = 'none';
    document.getElementById('game-message').innerText = '';
    
    // Auto-check for natural blackjack
    if (calculateScore(blackjackState.playerHand) === 21) {
        endBlackjack('¡BLACKJACK! Ganaste.');
    }
}

function calculateScore(hand) {
    let score = hand.reduce((sum, card) => sum + card.getNumericValue(), 0);
    let aces = hand.filter(c => c.value === 'A').length;
    while (score > 21 && aces > 0) {
        score -= 10;
        aces--;
    }
    return score;
}

function updateBlackjackUI() {
    const pHand = document.getElementById('player-hand');
    const dHand = document.getElementById('dealer-hand');
    pHand.innerHTML = '';
    dHand.innerHTML = '';

    blackjackState.playerHand.forEach(card => pHand.appendChild(card.render()));
    
    blackjackState.dealerHand.forEach((card, index) => {
        if (index === 0 && !blackjackState.gameOver) {
            const back = document.createElement('div');
            back.className = 'card';
            back.style.background = 'linear-gradient(135deg, #1b4d32, #0d1b11)';
            back.style.border = '2px solid var(--accent-gold)';
            back.innerHTML = '<div style="display:flex; height:100%; align-items:center; justify-content:center; color:var(--accent-gold); font-size:2rem;">M</div>';
            dHand.appendChild(back);
        } else {
            dHand.appendChild(card.render());
        }
    });

    document.getElementById('player-score').innerText = `Tu Score: ${calculateScore(blackjackState.playerHand)}`;
    if (blackjackState.gameOver) {
        document.getElementById('dealer-score').innerText = `Crupier Score: ${calculateScore(blackjackState.dealerHand)}`;
    } else {
        document.getElementById('dealer-score').innerText = 'Crupier Score: ?';
    }
}

function hit() {
    if (blackjackState.gameOver) return;
    blackjackState.playerHand.push(deck.draw());
    updateBlackjackUI();
    
    if (calculateScore(blackjackState.playerHand) > 21) {
        endBlackjack('HAS PERDIDO (Bust)');
    }
}

async function stand() {
    if (blackjackState.gameOver) return;
    blackjackState.gameOver = true;
    
    document.getElementById('hit-btn').disabled = true;
    document.getElementById('stand-btn').disabled = true;

    // Dealer AI
    while (calculateScore(blackjackState.dealerHand) < 17) {
        updateBlackjackUI();
        await new Promise(r => setTimeout(r, 600));
        blackjackState.dealerHand.push(deck.draw());
    }
    
    updateBlackjackUI();
    const pScore = calculateScore(blackjackState.playerHand);
    const dScore = calculateScore(blackjackState.dealerHand);

    if (dScore > 21 || pScore > dScore) {
        endBlackjack('¡HAS GANADO!');
    } else if (pScore < dScore) {
        endBlackjack('HAS PERDIDO');
    } else {
        endBlackjack('EMPATE');
    }
}

function endBlackjack(msg) {
    blackjackState.gameOver = true;
    updateBlackjackUI();
    document.getElementById('game-message').innerText = msg;
    document.getElementById('hit-btn').disabled = true;
    document.getElementById('stand-btn').disabled = true;
    document.getElementById('reset-bj-btn').style.display = 'inline-block';
}

// --- Higher or Lower Logic ---
function resetHighLow() {
    deck.reset();
    hlState = {
        currentCard: deck.draw(),
        streak: 0,
        gameOver: false
    };
    document.getElementById('current-card').innerHTML = '';
    document.getElementById('current-card').appendChild(hlState.currentCard.render());
    document.getElementById('next-card').innerText = '?';
    document.getElementById('hl-streak').innerText = '0';
    document.getElementById('higher-btn').disabled = false;
    document.getElementById('lower-btn').disabled = false;
    document.getElementById('reset-hl-btn').style.display = 'none';
    document.getElementById('hl-message').innerText = '';
}

function guess(choice) {
    if (hlState.gameOver) return;
    const nextCard = deck.draw();
    const nextCardDiv = document.getElementById('next-card');
    nextCardDiv.innerHTML = '';
    nextCardDiv.appendChild(nextCard.render());
    nextCardDiv.style.border = 'none';

    const currentVal = hlState.currentCard.getNumericValue(false);
    const nextVal = nextCard.getNumericValue(false);
    
    let win = false;
    if (choice === 'higher' && nextVal >= currentVal) win = true;
    if (choice === 'lower' && nextVal <= currentVal) win = true;

    if (win) {
        hlState.streak++;
        document.getElementById('hl-streak').innerText = hlState.streak;
        document.getElementById('hl-message').innerText = '¡Correcto!';
        document.getElementById('hl-message').style.color = '#55efc4';
        
        setTimeout(() => {
            hlState.currentCard = nextCard;
            document.getElementById('current-card').innerHTML = '';
            document.getElementById('current-card').appendChild(hlState.currentCard.render());
            document.getElementById('next-card').innerHTML = '?';
            document.getElementById('next-card').style.border = '2px dashed rgba(255,255,255,0.3)';
            document.getElementById('hl-message').innerText = '';
        }, 1200);
    } else {
        hlState.gameOver = true;
        document.getElementById('hl-message').innerText = `ERROR. Racha final: ${hlState.streak}`;
        document.getElementById('hl-message').style.color = '#ff7675';
        document.getElementById('higher-btn').disabled = true;
        document.getElementById('lower-btn').disabled = true;
        document.getElementById('reset-hl-btn').style.display = 'inline-block';
    }
}

// Initial Hub View
showHub();
