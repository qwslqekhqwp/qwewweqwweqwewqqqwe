const supabaseUrl = 'https://kasckwaquxvafkrltblo.supabase.co'; 
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imthc2Nrd2FxdXh2YWZrcmx0YmxvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3MTEyMzksImV4cCI6MjA5MjI4NzIzOX0.fCp_eqlMQk7bWp3ltJYdX7S5eJd8X7897jfqZfXGaww';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

// --- КОНФИГУРАЦИЯ ДОСТУПА ---
const ACCESS_CODES = {
    "777": { role: "me", name: "Крутой пацан" },
    "888": { role: "any", name: "Слипой пацан" }
};

let currentUser = localStorage.getItem('userRole');
let currentUserName = localStorage.getItem('userName');
let allMovies = []; 
let currentMovieId = null;
let isEditMode = false;

// --- СИСТЕМА ВХОДА ---
function checkAuth() {
    const authScreen = document.getElementById('auth-screen');
    const userBadge = document.getElementById('user-display');

    if (!currentUser) {
        authScreen.style.display = 'flex';
    } else {
        authScreen.style.display = 'none';
        userBadge.innerText = currentUserName;
        fetchMovies();
    }
}

function login() {
    const code = document.getElementById('secret-code').value;
    if (ACCESS_CODES[code]) {
        currentUser = ACCESS_CODES[code].role;
        currentUserName = ACCESS_CODES[code].name;
        localStorage.setItem('userRole', currentUser);
        localStorage.setItem('userName', currentUserName);
        checkAuth();
    } else {
        alert("Код неверен. Доступ заблокирован.");
    }
}

function logout() {
    localStorage.clear();
    location.reload();
}

// --- ОСНОВНАЯ ЛОГИКА ---
function formatDate(dateString) {
    if (!dateString) return '—';
    const d = new Date(dateString);
    return d.toLocaleDateString('ru-RU');
}

async function fetchMovies() {
    const { data, error } = await supabaseClient.from('movies').select('*');
    if (error) console.error(error);
    else { allMovies = data; updateFilterOptions(); applyFilters(); }
}

function updateFilterOptions() {
    const genres = new Set(), producers = new Set();
    allMovies.forEach(m => {
        if (m.genre) m.genre.split(',').forEach(g => genres.add(g.trim()));
        if (m.producer) producers.add(m.producer.trim());
    });
    fillSelect('filter-genre', genres, 'жанры');
    fillSelect('filter-producer', producers, 'режиссеры');
}

function fillSelect(id, set, label) {
    const s = document.getElementById(id);
    s.innerHTML = `<option value="">Все ${label}</option>`;
    Array.from(set).sort().forEach(i => s.innerHTML += `<option value="${i}">${i}</option>`);
}

function applyFilters() {
    const search = document.getElementById('search-input').value.toLowerCase();
    const genre = document.getElementById('filter-genre').value;
    const prod = document.getElementById('filter-producer').value;
    const sort = document.getElementById('sort-select').value;

    let filtered = allMovies.filter(m => 
        m.title.toLowerCase().includes(search) &&
        (!genre || (m.genre && m.genre.includes(genre))) &&
        (!prod || m.producer === prod)
    );

    filtered.sort((a, b) => {
        if (sort === 'rating-desc') return calculateRating(b).total - calculateRating(a).total;
        if (sort === 'title-asc') return a.title.localeCompare(b.title);
        return new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at);
    });
    renderMovies(filtered);
}

function renderMovies(movies) {
    const grid = document.getElementById('movie-grid');
    grid.innerHTML = ''; 
    movies.forEach(m => {
        const r = calculateRating(m);
        grid.innerHTML += `
            <div class="card" onclick='openModal(${JSON.stringify(m).replace(/'/g, "&apos;")})'>
                ${m.status === 'Просмотрено' ? '<div class="status-badge" style="position:absolute; top:10px; left:10px; background:rgba(0,0,0,0.8); color:#c0c0c0; border:1px solid #c0c0c0; font-size:0.6rem; padding:2px 6px; border-radius:4px;">✓ ПРОСМОТРЕНО</div>' : ''}
                <img src="${m.poster || 'https://via.placeholder.com/180x260?text=No+Poster'}">
                <div class="card-info">
                    <h3 style="font-size:0.9rem; margin-bottom:5px;">${m.title}</h3>
                    <span class="rating-badge">${r.total.toFixed(1)}</span>
                </div>
            </div>`;
    });
}

function calculateRating(m) {
    const w = { plot: 0.35, end: 0.20, rev: 0.15, act: 0.10, atm: 0.10, mus: 0.10 };
    const v = (val) => parseFloat(val) || 0;
    const getS = (u) => v(m['plot_'+u])*w.plot + v(m['ending_'+u])*w.end + v(m['reviewability_'+u])*w.rev + v(m['actors_'+u])*w.act + v(m['atmosphere_'+u])*w.atm + v(m['music_'+u])*w.mus;
    const me = getS('me'), any = getS('any');
    return { me, any, total: (me + any) / 2 };
}

function openModal(movie) {
    currentMovieId = movie.id; isEditMode = false;
    renderModalContent(movie);
    document.getElementById('movie-modal').style.display = 'block';
}

function renderModalContent(m) {
    const body = document.getElementById('modal-body'), r = calculateRating(m);
    body.innerHTML = `
        <div style="display:flex; gap:20px; margin-bottom:20px;">
            <img src="${m.poster || ''}" style="width:120px; height:180px; object-fit:cover; border-radius:10px; border:1px solid #333;">
            <div style="flex:1">
                ${isEditMode ? `<input type="text" id="edit-title" value="${m.title}">` : `<h2>${m.title}</h2>`}
                <p style="color:#888; font-size:0.8rem;">${m.year || ''} • ${m.genre || ''}</p>
                <select id="edit-status"><option value="Не просмотрено" ${m.status==='Не просмотрено'?'selected':''}>Не просмотрено</option><option value="Просмотрено" ${m.status==='Просмотрено'?'selected':''}>Просмотрено</option></select>
                <button onclick='toggleEditMode(${JSON.stringify(m).replace(/'/g, "&apos;")})' style="font-size:0.6rem; background:none; border:1px solid #333; color:#555; cursor:pointer; padding:2px 5px; border-radius:4px;">ИЗМЕНИТЬ ДАННЫЕ</button>
            </div>
        </div>
        <div class="total-score-big"><h2>${r.total.toFixed(1)}</h2></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px;">
            <div><p style="text-align:center; font-size:0.7rem; color:#555;">КРУТОЙ: ${r.me.toFixed(1)}</p>${renderSliders(m, 'me')}</div>
            <div><p style="text-align:center; font-size:0.7rem; color:#555;">СЛИПОЙ: ${r.any.toFixed(1)}</p>${renderSliders(m, 'any')}</div>
        </div>
        <textarea id="review-common" placeholder="Общий комментарий...">${m.review_common || ''}</textarea>
        <button onclick="saveRatings()" class="save-btn">СОХРАНИТЬ</button>
        <button onclick="deleteMovie()" style="background:none; color:#333; border:none; width:100%; margin-top:15px; cursor:pointer; font-size:0.7rem;">УДАЛИТЬ ФИЛЬМ</button>
    `;
}

function renderSliders(m, role) {
    const locked = (role !== currentUser);
    const fields = ['plot', 'ending', 'reviewability', 'actors', 'atmosphere', 'music'];
    const labels = ['Сюжет', 'Концовка', 'Пересм.', 'Актеры', 'Атмосфера', 'Звук'];
    return fields.map((f, i) => {
        const v = m[f + '_' + role] || 0;
        return `
            <div class="score-group ${locked?'locked':''}">
                <div class="score-row">
                    <div class="score-label">${labels[i]}</div>
                    <input type="range" min="0" max="10" value="${v}" ${locked?'disabled':''} oninput="this.nextElementSibling.innerText=this.value" id="input-${f}_${role}">
                    <div style="width:20px; text-align:right; font-weight:bold; color:#c0c0c0; font-size:0.8rem;">${v}</div>
                </div>
            </div>`;
    }).join('');
}

async function saveRatings() {
    const updateData = { 
        review_common: document.getElementById('review-common').value, 
        status: document.getElementById('edit-status').value,
        updated_at: new Date().toISOString() 
    };

    ['plot', 'ending', 'reviewability', 'actors', 'atmosphere', 'music'].forEach(f => {
        updateData[`${f}_${currentUser}`] = parseInt(document.getElementById(`input-${f}_${currentUser}`).value) || 0;
    });

    const { error } = await supabaseClient.from('movies').update(updateData).eq('id', currentMovieId);
    if (error) alert(error.message); else location.reload();
}

async function deleteMovie() { if(confirm("Удалить?")) { await supabaseClient.from('movies').delete().eq('id', currentMovieId); location.reload(); } }
function toggleEditMode(m) { isEditMode = !isEditMode; renderModalContent(m); }
function toggleForm() { const f = document.getElementById('form-container'); f.style.display = f.style.display === 'none' ? 'block' : 'none'; }
function closeModal() { document.getElementById('movie-modal').style.display = 'none'; }

document.getElementById('add-movie-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = { 
        title: document.getElementById('new-title').value, 
        poster: document.getElementById('new-poster').value, 
        year: document.getElementById('new-year').value, 
        status: document.getElementById('new-status').value,
        updated_at: new Date().toISOString()
    };
    await supabaseClient.from('movies').insert([n]);
    location.reload();
});

function switchTab(tab) {
    const main = document.getElementById('main-view'), stats = document.getElementById('stats-container');
    const bG = document.getElementById('tab-grid'), bS = document.getElementById('tab-stats');
    if (tab === 'stats') { main.style.display = 'none'; stats.style.display = 'block'; bG.classList.remove('active'); bS.classList.add('active'); generateStatistics(); }
    else { main.style.display = 'block'; stats.style.display = 'none'; bG.classList.add('active'); bS.classList.remove('active'); }
}

function generateStatistics() {
    const container = document.getElementById('stats-container');
    const viewed = allMovies.filter(m => m.status === 'Просмотрено');
    if (!viewed.length) { container.innerHTML = "Нет данных."; return; }
    const avg = (viewed.reduce((acc, m) => acc + calculateRating(m).total, 0) / viewed.length).toFixed(1);
    container.innerHTML = `<div style="background:#161616; padding:30px; border-radius:20px; text-align:center; border:1px solid #2a2a2a;"><p style="color:#555; letter-spacing:2px;">СРЕДНИЙ РЕЙТИНГ</p><h2 style="font-size:4rem; margin:0; font-weight:200;">${avg}</h2><p style="color:#555;">Всего просмотрено: ${viewed.length}</p></div>`;
}

// Запуск системы
checkAuth();