// Short helper for accessing elements by ID.
const $ = id => document.getElementById(id);
function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch (error) { return fallback; }
}
function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { alert('Browser storage is unavailable. Changes may not survive a reload.'); }
}
let songs = load('gph-songs', []);
let routine = load('gph-routine', []);
let routineDescription = load('gph-routine-description', 'Your personalized checklist will appear here.');
let editingId = null;
// Use textContent for user-entered text instead of inserting HTML.
function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}
function action(text, handler, className = 'secondary') {
    const button = element('button', text, className);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
}  

function percentage(items) {
    return items.length ? Math.round(items.filter(item => item.done).length / items.length * 100) : 0;
}
function updateDashboard() {
    $('song-count').textContent = songs.length;
    $('complete-count').textContent = songs.filter(song => song.sections.length && song.sections.every(section => section.done)).length;
}
// Recommendations are original, predefined exercises grouped by goal and level.
const exercises = {
    'Chords & Rhythm': ['Open chord transitions', 'Barre chord transitions and syncopation', 'Extended chord voicings and rhythmic accents'],
    'Lead Guitar': ['Minor pentatonic scale and simple phrases', 'Bends, vibrato and scale sequences', 'Melodic improvisation over chord changes'],
    'Technique': ['Slow alternate picking', 'String skipping and legato', 'Advanced picking and position shifts'],
    'Song Practice': ['Learn a short riff slowly', 'Practice difficult sections with a metronome', 'Refine phrasing and play through the full song']
};
$('plan-form').addEventListener('submit', event => {
    event.preventDefault();
    const level = $('level').value;
    const goal = $('goal').value;
    const minutes = Number($('minutes').value);
    const index = ['Beginner', 'Intermediate', 'Advanced'].indexOf(level);
    const warmup = Math.max(1, Math.floor(minutes * .2));
    const review = Math.max(1, Math.floor(minutes * .2));
    routine = [
        { name: 'Warm up: slow finger exercises', minutes: warmup, done: false },
        { name: exercises[goal][index], minutes: minutes - warmup - review, done: false },
        { name: 'Review and play what you learned', minutes: review, done: false }
    ];
    routineDescription = `${level} · ${goal} · ${minutes} minutes`;
    save('gph-routine', routine);
    save('gph-routine-description', routineDescription);
    renderRoutine();
});   
function checkRow(item, onChange, detail) {
    const label = element('label', undefined, 'check-row item');
    const input = document.createElement('input');
    input.type = 'checkbox'; input.checked = item.done;
    input.addEventListener('change', () => { item.done = input.checked; onChange(); });
    label.append(input, element('span', item.name));
    if (detail) label.append(element('span', detail));
    return label;
}
function updateRoutineProgress() {
    const value = percentage(routine);
    $('routine-progress').value = value;
    $('routine-status').textContent = `${value}% complete`;
}
function renderRoutine() {
    $('routine-caption').textContent = routineDescription;
    const list = $('routine-list'); list.replaceChildren();
    if (!routine.length) list.append(element('p', 'Choose your preferences to get started.', 'empty'));
    routine.forEach(item => list.append(checkRow(item, () => { save('gph-routine', routine); updateRoutineProgress(); }, item.minutes + ' min')));
    updateRoutineProgress();
}
// A standard HTML form sends the search phrase to YouTube.
$('search-form').addEventListener('submit', event => {
    const input = $('music-search');
    if (!input.value.trim()) { event.preventDefault(); input.setCustomValidity('Enter a song title or artist.'); input.reportValidity(); }
    else input.value = input.value.trim();
});
$('music-search').addEventListener('input', () => $('music-search').setCustomValidity(''));
function defaultSections() {
    return ['Intro', 'Verse', 'Chorus', 'Solo', 'Outro'].map(name => ({ name, done: false }));
}
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function resetSongForm() {
    editingId = null; $('song-form').reset(); $('song-form-title').textContent = 'Add a song';
    $('save-song').textContent = 'Add to library'; $('cancel-edit').hidden = true;
}
$('cancel-edit').addEventListener('click', () => { resetSongForm(); $('song-message').textContent = ''; });
$('song-form').addEventListener('submit', event => {
    event.preventDefault();
    const title = $('song-title').value.trim(); const artist = $('artist').value.trim();
    const difficulty = $('difficulty').value;
    if (!title || !artist) { $('song-message').textContent = 'Please enter a valid title and artist.'; return; }
    if (songs.some(song => song.id !== editingId && song.title.toLowerCase() === title.toLowerCase() && song.artist.toLowerCase() === artist.toLowerCase())) {
        $('song-message').textContent = 'This song is already in your library.'; return;
    }
    const editing = songs.find(song => song.id === editingId);
    if (editing) Object.assign(editing, { title, artist, difficulty });
    else songs.push({ id: newId(), title, artist, difficulty, sections: defaultSections() });
    save('gph-songs', songs); resetSongForm();
    $('song-message').textContent = editing ? 'Song updated.' : 'Song added to your library.';
    renderSongs(); renderSongOptions(); updateDashboard();
});
function editSong(song) {
    editingId = song.id; $('song-title').value = song.title; $('artist').value = song.artist;
    $('difficulty').value = song.difficulty; $('song-form-title').textContent = 'Edit song';
    $('save-song').textContent = 'Save changes'; $('cancel-edit').hidden = false;
    $('song-message').textContent = ''; $('song-title').focus();
}
function removeSong(song) {
    if (!confirm(`Remove ${song.title} and its progress?`)) return;
    songs = songs.filter(item => item.id !== song.id);
    if (editingId === song.id) resetSongForm();
    save('gph-songs', songs); renderSongs(); renderSongOptions(); updateDashboard();
}
function renderSongs() {
    const query = $('library-search').value.trim().toLowerCase();
    const filter = $('filter').value;
    const results = songs.filter(song => (song.title.toLowerCase().includes(query) || song.artist.toLowerCase().includes(query)) && (filter === 'All' || song.difficulty === filter));
    const list = $('song-list'); list.replaceChildren();
    if (!results.length) list.append(element('p', songs.length ? 'No matching songs.' : 'Your library is empty. Add your first song!', 'empty'));
    results.forEach(song => {
        const card = element('div', undefined, 'item');
        const top = element('div', undefined, 'item-top');
        const info = element('div'); info.append(element('h4', song.title), element('p', song.artist, 'muted'));
        top.append(info, element('span', song.difficulty, 'tag'));
        const progress = document.createElement('progress'); progress.max = 100; progress.value = percentage(song.sections);
        const actions = element('div', undefined, 'actions');
        actions.append(action('Track progress', () => { $('progress-song').value = song.id; renderSongProgress(); $('progress').scrollIntoView(); $('progress-song').focus({preventScroll:true}); }), action('Edit', () => editSong(song)), action('Delete', () => removeSong(song), 'danger'));
        card.append(top, progress, element('p', `${progress.value}% complete`, 'muted'), actions); list.append(card);
    });
}
$('library-search').addEventListener('input', renderSongs);
$('filter').addEventListener('change', renderSongs);
function renderSongOptions() {
    const select = $('progress-song'); const previous = select.value; select.replaceChildren();
    const placeholder = element('option', songs.length ? 'Choose a saved song' : 'No songs yet'); placeholder.value = ''; select.append(placeholder);
    songs.forEach(song => { const option = element('option', `${song.title} — ${song.artist}`); option.value = song.id; select.append(option); });
    if (songs.some(song => song.id === previous)) select.value = previous;
    renderSongProgress();
}
function renderSongProgress() {
    const area = $('song-progress-area'); area.replaceChildren();
    const song = songs.find(song => song.id === $('progress-song').value);
    if (!song) { area.append(element('p', 'Select a song to track its progress.', 'empty')); return; }
    const bar = document.createElement('progress'); bar.max = 100;
    const status = element('p', '', 'muted'); 
    const list = element('div', undefined, 'stack');
    function update() {
        bar.value = percentage(song.sections);
        status.textContent = `${bar.value}% complete · ${song.sections.filter(section => section.done).length}/${song.sections.length} sections`;
        save('gph-songs', songs); renderSongs(); updateDashboard();
    }
    song.sections.forEach(section => {
    list.append(checkRow(section, update));
});
    area.append(bar, status, list);
    bar.value = percentage(song.sections); status.textContent = `${bar.value}% complete · ${song.sections.filter(section => section.done).length}/${song.sections.length} sections`;
}
$('progress-song').addEventListener('change', renderSongProgress);

renderRoutine(); renderSongs(); renderSongOptions(); updateDashboard();
