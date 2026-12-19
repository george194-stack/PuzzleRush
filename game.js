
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

let sessionId = null;
let startedAt = null;
let moveHistory = [];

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
    const safeSeconds = Math.max(0, seconds);
    const minutes = Math.floor(safeSeconds / 60);
    const remaining = safeSeconds % 60;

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

function updateTimer() {
    if (!startedAt || won) return;

    const elapsed = Math.floor(
        (Date.now() - startedAt) / 1000
    );

    secs = Math.max(0, timeLimits[n] - elapsed);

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
}

function startTimer() {
    if (tick || won || !startedAt) return;

    updateTimer();

    if (won) return;

    tick = setInterval(updateTimer, 250);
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

        button.addEventListener('click', async () => {
            n = size;
            build();
            await shuffle();
        });

        sizes.appendChild(button);
    });

    renderLeaderboard();
}

// ========================================
// START NEW SERVER-GENERATED PUZZLE
// ========================================

async function shuffle() {
    clearInterval(tick);
    tick = null;

    won = true;
    sessionId = null;
    startedAt = null;
    lastResult = null;
    moveHistory = [];

    grid = [];
    moves = 0;
    secs = timeLimits[n];

    $('m').textContent = '0';
    $('t').textContent = formatTime(secs);

    $('t').classList.remove(
        'timer-warning',
        'timer-danger'
    );

    updateBest();

    $('msg').textContent =
        'Generating a new puzzle...';

    $('leaderboardMessage').textContent = '';

    $('board').innerHTML = '';

    try {
        const { data, error } = await supabaseClient.functions.invoke(
            'start-game',
            {
                body: {
                    board_size: n
                }
            }
        );

        if (error) throw error;

        if (data?.error || !data?.success) {
            throw new Error(
                data?.error || 'Could not start the game.'
            );
        }

        if (
            data.board_size !== n ||
            !Array.isArray(data.initial_board) ||
            data.initial_board.length !== n * n
        ) {
            throw new Error('Invalid puzzle received from server.');
        }

        sessionId = data.session_id;
        grid = [...data.initial_board];
        startedAt = new Date(data.started_at).getTime();

        if (
            !sessionId ||
            !Number.isFinite(startedAt)
        ) {
            throw new Error('Invalid game session.');
        }

        moves = 0;
        moveHistory = [];
        won = false;
        lastResult = null;

        $('msg').textContent =
            'You have ' + formatTime(timeLimits[n]) +
            ' to solve this puzzle. Good luck!';

        render();

        // The timer begins when the server creates the puzzle.
        startTimer();

    } catch (error) {
        console.error('Puzzle creation error:', error);

        won = true;

        $('msg').textContent =
            'Could not start the puzzle. Please check your connection and try again.';
    }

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
// MOVE TILE AND RECORD IT
// ========================================

function makeMove(from, gap) {
    if (won || !sessionId) return;

    // Record the tile value before moving it.
    const movedTile = grid[from];

    moveHistory.push(movedTile);

    [grid[from], grid[gap]] =
        [grid[gap], grid[from]];

    moves++;

    $('m').textContent = moves;

    render();

    if (isSolved()) {
        win();
    }
}

// ========================================
// CLICK CONTROLS
// ========================================

function clickTile(value) {
    if (won || !sessionId) return;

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
    if (won || !sessionId) return;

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
// SAVE VERIFIED SCORE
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

    if (!/^[a-zA-Z0-9 -]{1,16}$/.test(name)) {
        message.textContent =
            'Use only letters, numbers, spaces or hyphens.';
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = 'Verifying...';

    message.textContent =
        'Checking your moves and verifying your result...';

    try {
        const { data, error } = await supabaseClient.functions.invoke(
            'verify-game',
            {
                body: {
                    session_id: lastResult.sessionId,
                    player_name: name,
                    moves: lastResult.moveHistory
                }
            }
        );

        if (error) throw error;

        if (data?.error || !data?.success) {
            throw new Error(
                data?.error || 'Your score could not be verified.'
            );
        }

        const verifiedTime = data.completion_time;

        // Save personal best only after server verification.
        const previousBest = getBest();

        if (
            previousBest === null ||
            verifiedTime < previousBest
        ) {
            try {
                localStorage.setItem(
                    bestKey(),
                    verifiedTime
                );
            } catch (e) {}

            updateBest();
        }

        message.textContent =
            'Verified! Your score is now on the global leaderboard.';

        $('msg').textContent =
            'Congratulations! Your verified time is ' +
            formatTime(verifiedTime) +
            ' with ' + data.moves + ' moves!';

        $('playerName').value = '';

        lastResult = null;

        await renderLeaderboard();

    } catch (error) {
        console.error('Score verification error:', error);

        message.textContent =
            error.message ||
            'Could not verify your score. Please try again.';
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

    const completionTime = Math.max(
        1,
        Math.floor((Date.now() - startedAt) / 1000)
    );

    lastResult = {
        sessionId: sessionId,
        time: completionTime,
        moves: moves,
        moveHistory: [...moveHistory]
    };

    $('msg').textContent =
        'Congratulations! You solved it in ' +
        formatTime(completionTime) +
        ' and ' + moves + ' moves!';

    $('leaderboardMessage').textContent =
        'Enter your name and click Save Result to verify your score.';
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
    lastResult = null;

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
