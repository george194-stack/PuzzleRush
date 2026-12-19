 
// ========================================
// PUZZLERUSH - SUPABASE CONNECTION
// ========================================

const SUPABASE_URL = "https://aafprefmcofqcaygzose.supabase.co";
const SUPABASE_KEY = "sb_publishable_DtG-tAzhE9k-fPKMvhX0bg_1wThS_uF";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ========================================
// GAME VARIABLES
// ========================================

const $ = id => document.getElementById(id);

let n = 4;
let grid = [];
let moves = 0;
let secs = 0;
let tick = null;
let won = false;
let lastResult = null;

const timeLimits = {
    3: 90,
    4: 240,
    5: 480
};

const bestKey = () => 'puzzleRushBestTime' + n;

// ========================================
// PERSONAL BEST
// ========================================

function getBest() {
    try {
        return Number(localStorage.getItem(bestKey())) || null;
    } catch (e) {
        return null;
    }
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return minutes + ':' + String(remaining).padStart(2, '0');
}

function updateBest() {
    const best = getBest();

    $('b').textContent =
        best !== null ? formatTime(best) : '-';
}

// ========================================
// TIMER
// ========================================

function startTimer() {
    if (tick || won) return;

    tick = setInterval(() => {
        secs--;

        $('t').textContent = formatTime(secs);

        const timer = $('t');

        timer.classList.remove(
            'timer-warning',
            'timer-danger'
        );

        if (secs <= timeLimits[n] * 0.2) {
            timer.classList.add('timer-danger');
        } else if (secs <= timeLimits[n] * 0.5) {
            timer.classList.add('timer-warning');
        }

        if (secs <= 0) {
            lose();
        }
    }, 1000);
}

// ========================================
// BUILD DIFFICULTY BUTTONS
// ========================================

function build() {
    const sizes = $('sizes');
    sizes.innerHTML = '';

    const levels = {
        3: '3×3 · EASY · 1:30',
        4: '4×4 · MEDIUM · 4:00',
        5: '5×5 · HARD · 8:00'
    };

    [3, 4, 5].forEach(size => {
        const button = document.createElement('button');

        button.textContent = levels[size];
        button.className = 'difficulty-button';

        button.setAttribute(
            'aria-pressed',
            size === n
        );

        button.addEventListener('click', () => {
            n = size;
            build();
            shuffle();
        });

        sizes.appendChild(button);
    });

    renderLeaderboard();
}

// ========================================
// SHUFFLE PUZZLE
// ========================================

function shuffle() {
    clearInterval(tick);
    tick = null;

    grid = Array.from(
        { length: n * n },
        (_, i) => (i + 1) % (n * n)
    );

    let previous = -1;

    for (let i = 0; i < n * n * 40; i++) {
        const gap = grid.indexOf(0);
        const row = Math.floor(gap / n);
        const col = gap % n;

        const options = [];

        if (row > 0) options.push(gap - n);
        if (row < n - 1) options.push(gap + n);
        if (col > 0) options.push(gap - 1);
        if (col < n - 1) options.push(gap + 1);

        const available = options.filter(
            p => p !== previous
        );

        const chosen = available[
            Math.floor(Math.random() * available.length)
        ];

        [grid[gap], grid[chosen]] =
            [grid[chosen], grid[gap]];

        previous = gap;
    }

    moves = 0;
    secs = timeLimits[n];
    won = false;
    lastResult = null;

    $('m').textContent = '0';
    $('t').textContent = formatTime(secs);

    $('t').classList.remove(
        'timer-warning',
        'timer-danger'
    );

    updateBest();

    $('msg').textContent =
        'You have ' + formatTime(secs) +
        ' to solve this puzzle. Good luck!';

    $('leaderboardMessage').textContent = '';

    render();
    renderLeaderboard();
}

// ========================================
// CHECK WINNING CONDITION
// ========================================

function isSolved() {
    return grid.every(
        (value, index) =>
            value === (index + 1) % (n * n)
    );
}

// ========================================
// RENDER PUZZLE
// ========================================

function render() {
    const board = $('board');

    board.innerHTML = '';
    board.style.setProperty('--size', n);

    grid.forEach((value, index) => {
        if (value === 0) {
            const empty = document.createElement('div');

            empty.className = 'empty-tile';
            empty.setAttribute(
                'aria-label',
                'Empty space'
            );

            board.appendChild(empty);
            return;
        }

        const button = document.createElement('button');

        button.className = 'game-tile';
        button.textContent = value;

        button.setAttribute(
            'aria-label',
            'Tile ' + value
        );

        button.addEventListener('click', () => {
            clickTile(value);
        });

        if (value === index + 1) {
            button.classList.add('correct-tile');
        }

        board.appendChild(button);
    });
}

// ========================================
// MOVE TILE
// ========================================

function makeMove(from, gap) {
    if (won) return;

    [grid[from], grid[gap]] =
        [grid[gap], grid[from]];

    moves++;

    $('m').textContent = moves;

    startTimer();
    render();

    if (isSolved()) {
        win();
    }
}

// ========================================
// CLICK CONTROLS
// ========================================

function clickTile(value) {
    if (won) return;

    const tileIndex = grid.indexOf(value);
    const gap = grid.indexOf(0);

    const tileRow = Math.floor(tileIndex / n);
    const gapRow = Math.floor(gap / n);

    const tileCol = tileIndex % n;
    const gapCol = gap % n;

    if (tileRow !== gapRow && tileCol !== gapCol) {
        return;
    }

    let current = gap;

    while (current !== tileIndex) {
        let next;

        if (tileRow === gapRow) {
            next = current +
                (tileIndex > current ? 1 : -1);
        } else {
            next = current +
                (tileIndex > current ? n : -n);
        }

        makeMove(next, current);

        if (won) return;

        current = next;
    }
}

// ========================================
// KEYBOARD CONTROLS
// ========================================

function keyboardMove(key) {
    if (won) return;

    const gap = grid.indexOf(0);

    const row = Math.floor(gap / n);
    const col = gap % n;

    let tileIndex = -1;

    if (key === 'ArrowUp' && row < n - 1) {
        tileIndex = gap + n;
    }

    if (key === 'ArrowDown' && row > 0) {
        tileIndex = gap - n;
    }

    if (key === 'ArrowLeft' && col < n - 1) {
        tileIndex = gap + 1;
    }

    if (key === 'ArrowRight' && col > 0) {
        tileIndex = gap - 1;
    }

    if (tileIndex !== -1) {
        makeMove(tileIndex, gap);
    }
}

// ========================================
// ONLINE LEADERBOARD - LOAD SCORES
// ========================================

async function renderLeaderboard() {
    const list = $('leaderboardList');
    const message = $('leaderboardMessage');

    list.innerHTML = '<li>Loading online rankings...</li>';

    try {
        const { data, error } = await supabaseClient
            .from('leaderboard')
            .select('player_name, board_size, completion_time, moves')
            .eq('board_size', n)
            .order('completion_time', { ascending: true })
            .order('moves', { ascending: true })
            .limit(10);

        if (error) throw error;

        list.innerHTML = '';

        if (!data || data.length === 0) {
            list.innerHTML =
                '<li>No online records yet. Be the first!</li>';
            return;
        }

        data.forEach((record, index) => {
            const item = document.createElement('li');

            item.textContent =
                (index + 1) + '. ' +
                record.player_name + ' — ' +
                formatTime(record.completion_time) +
                ' (' + record.moves + ' moves)';

            list.appendChild(item);
        });

    } catch (error) {
        console.error('Leaderboard loading error:', error);

        list.innerHTML =
            '<li>Unable to load online rankings.</li>';

        if (message) {
            message.textContent =
                'Check your internet connection and Supabase settings.';
        }
    }
}

// ========================================
// ONLINE LEADERBOARD - SAVE SCORE
// ========================================

async function saveLeaderboardScore() {
    const name = $('playerName').value.trim();
    const message = $('leaderboardMessage');
    const saveButton = $('saveScore');

    if (!lastResult) {
        message.textContent =
            'Complete a puzzle before saving a result.';
        return;
    }

    if (!name) {
        message.textContent =
            'Please enter your player name.';
        return;
    }

    if (name.length > 16) {
        message.textContent =
            'Your name must be 16 characters or fewer.';
        return;
    }

    if (
        !Number.isInteger(lastResult.time) ||
        lastResult.time <= 0 ||
        !Number.isInteger(lastResult.moves) ||
        lastResult.moves <= 0
    ) {
        message.textContent =
            'This result is not valid.';
        return;
    }

    const resultToSave = {
        player_name: name,
        board_size: n,
        completion_time: lastResult.time,
        moves: lastResult.moves
    };

    saveButton.disabled = true;
    saveButton.textContent = 'Submitting...';

    message.textContent =
        'Submitting your score to the online leaderboard...';

    try {
        const { data, error } = await supabaseClient.functions.invoke(
    'submit-score',
    {
        body: resultToSave
    }
);

if (error) throw error;

if (data?.error) {
    throw new Error(data.error);
}

        message.textContent =
            'Success! Your score is now on the global leaderboard.';

        $('playerName').value = '';

        lastResult = null;

        await renderLeaderboard();

    } catch (error) {
        console.error('Score submission error:', error);

        message.textContent =
            'Could not submit your score. Please try again.';
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = 'Save Result';
    }
}

// ========================================
// WIN
// ========================================

function win() {
    if (won) return;

    won = true;

    clearInterval(tick);
    tick = null;

    const completionTime = timeLimits[n] - secs;

    lastResult = {
        time: completionTime,
        moves: moves
    };

    const previousBest = getBest();

    let message =
        'Congratulations! You solved it in ' +
        formatTime(completionTime) +
        ' and ' + moves + ' moves!';

    if (
        previousBest === null ||
        completionTime < previousBest
    ) {
        try {
            localStorage.setItem(
                bestKey(),
                completionTime
            );
        } catch (e) {}

        updateBest();

        message += ' New personal best!';
    }

    $('msg').textContent = message;

    $('leaderboardMessage').textContent =
        'Enter your name to submit your score online!';
}

// ========================================
// LOSE
// ========================================

function lose() {
    if (won) return;

    won = true;

    clearInterval(tick);
    tick = null;

    secs = 0;

    $('t').textContent = '0:00';

    $('msg').textContent =
        'Time is up! Press Shuffle to try again.';
}

// ========================================
// EVENT LISTENERS
// ========================================

$('saveScore').addEventListener(
    'click',
    saveLeaderboardScore
);

$('new').addEventListener('click', shuffle);

document.addEventListener('keydown', event => {
    if (!event.key.startsWith('Arrow')) return;

    event.preventDefault();
    keyboardMove(event.key);
});

// ========================================
// START GAME
// ========================================

build();
shuffle();
