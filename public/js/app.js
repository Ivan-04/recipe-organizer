let currentPage = 'recipes';
let modalSaveFn  = null;
let filters      = {};
let searchTimer  = null;
let allCategories = [];
let allUsers      = [];

document.addEventListener('DOMContentLoaded', async () => {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.page));
  });

  document.getElementById('search-input').addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      filters.search = e.target.value || undefined;
      loadPage();
    }, 300);
  });

  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      filters.difficulty = chip.dataset.diff || undefined;
      loadPage();
    });
  });

  document.getElementById('cat-filter').addEventListener('change', e => {
    filters.category = e.target.value || undefined;
    loadPage();
  });

  document.getElementById('btn-add').addEventListener('click', openAddModal);

  await refreshStatus();
  navigate('recipes');
});

function navigate(page) {
  currentPage = page;
  filters = {};

  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === page));

  const titles = { recipes:'Рецепти', categories:'Категории', ingredients:'Съставки', users:'Потребители' };
  document.getElementById('page-title').textContent = titles[page];

  const showToolbar = page === 'recipes';
  document.getElementById('toolbar').style.display     = showToolbar ? 'flex' : 'none';
  document.getElementById('search-input').style.display = showToolbar ? 'block': 'none';

  if (showToolbar) {
    document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', !c.dataset.diff));
  }

  loadPage();
}

async function loadPage() {
  const el = document.getElementById('content');
  el.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
  try {
    if      (currentPage === 'recipes')     await renderRecipes(el);
    else if (currentPage === 'categories')  await renderCategories(el);
    else if (currentPage === 'ingredients') await renderIngredients(el);
    else if (currentPage === 'users')       await renderUsers(el);
  } catch(e) {
    el.innerHTML = `<div class="err-box">${e.message}<br><small>Стартирайте сървъра: node server.js</small></div>`;
  }
}

async function refreshStatus() {
  try {
    const s = await getStatus();
    document.getElementById('db-status').textContent = 'OK';
    document.getElementById('db-status').className = 'ok';
    ['recipes','categories','ingredients','users'].forEach(k => {
      const el = document.getElementById('b-' + k);
      if (el) el.textContent = s.counts[k] || 0;
    });
    allCategories = await getCategories();
    const sel = document.getElementById('cat-filter');
    sel.innerHTML = '<option value="">Всички категории</option>' +
      allCategories.map(c => `<option value="${c.slug}">${c.name}</option>`).join('');
    allUsers = await getUsers();
  } catch {
    document.getElementById('db-status').textContent = 'Грешка';
    document.getElementById('db-status').className = 'err';
  }
}


async function renderRecipes(el) {
  const recipes = await getRecipes(filters);
  if (!recipes.length) {
    el.innerHTML = '<div class="empty">Няма намерени рецепти</div>'; return;
  }
  el.innerHTML = `<div class="cards">${recipes.map(recipeCard).join('')}</div>`;
}

function recipeCard(r) {
  const cat   = r.category?.name || '—';
  const total = (r.prep_time_min||0) + (r.cook_time_min||0);
  const diff  = { easy:'Лесно', medium:'Средно', hard:'Трудно' }[r.difficulty] || r.difficulty;
  return `
    <div class="card">
      <div class="card-top" onclick="openDetail('${r._id}')">
        <div class="card-title">${r.title}</div>
        <div class="card-cat">${cat} · ${r.cuisine||'—'}</div>
        <div class="card-meta">
          <span>⏱ ${total} мин</span>
          <span>👥 ${r.servings} порции</span>
        </div>
      </div>
      <div class="card-bot">
        <span class="diff diff-${r.difficulty}">${diff}</span>
        <div class="card-actions-row">
          <span class="card-author">${r.author?.username||''}</span>
          <button class="btn-edit" onclick="openEditModal('recipes','${r._id}')">✏️</button>
          <button class="btn-del"  onclick="confirmDelete('recipes','${r._id}','${r.title.replace(/'/g,"\\'")}')">🗑</button>
        </div>
      </div>
    </div>`;
}

async function openDetail(id) {
  const bg = document.getElementById('detail-bg');
  const panel = document.getElementById('detail-panel');
  panel.innerHTML = '<div class="loading" style="padding:2rem"><div class="spinner"></div></div>';
  bg.style.display = 'flex';
  try {
    const r = await getRecipe(id);
    const total = (r.prep_time_min||0) + (r.cook_time_min||0);
    const diff  = { easy:'Лесно', medium:'Средно', hard:'Трудно' }[r.difficulty] || r.difficulty;
    panel.innerHTML = `
      <button class="detail-close" onclick="closeDetail()">✕</button>
      <h2>${r.title}</h2>
      <div class="detail-meta">${r.category?.name||'—'} · ${r.cuisine||'—'} · ${r.author?.username||'—'}</div>
      ${r.description ? `<div class="detail-desc">${r.description}</div>` : ''}

      <div class="d-stats">
        <div class="d-stat"><div class="d-stat-val">${r.prep_time_min||0}'</div><div class="d-stat-lbl">Подготовка</div></div>
        <div class="d-stat"><div class="d-stat-val">${r.cook_time_min||0}'</div><div class="d-stat-lbl">Готвене</div></div>
        <div class="d-stat"><div class="d-stat-val">${r.servings}</div><div class="d-stat-lbl">Порции</div></div>
        <div class="d-stat"><div class="d-stat-val"><span class="diff diff-${r.difficulty}" style="font-size:0.65rem">${diff}</span></div><div class="d-stat-lbl">Трудност</div></div>
      </div>

      <div class="d-section">Съставки</div>
      ${(r.ingredients||[]).map(i=>`
        <div class="d-ing-row"><span>${i.name}</span><span class="d-ing-amt">${i.amount} ${i.unit}</span></div>`).join('')}

      <div class="d-section">Начин на приготвяне</div>
      ${(r.steps||[]).map(s=>`
        <div class="d-step">
          <div class="d-step-n">${s.step_number}</div>
          <div>
            <div class="d-step-txt">${s.instruction}</div>
            ${s.duration_min ? `<div class="d-step-dur">⏱ ${s.duration_min} мин</div>` : ''}
          </div>
        </div>`).join('')}

      ${r.nutrition?.calories ? `
        <div class="d-section">Хранителна стойност (на порция)</div>
        <div class="nut-row">
          <div class="nut-cell"><div class="nut-val">${Math.round(r.nutrition.calories)}</div><div class="nut-lbl">Ккал</div></div>
          <div class="nut-cell"><div class="nut-val">${r.nutrition.protein_g||0}г</div><div class="nut-lbl">Протеин</div></div>
          <div class="nut-cell"><div class="nut-val">${r.nutrition.carbs_g||0}г</div><div class="nut-lbl">Въглехидрати</div></div>
          <div class="nut-cell"><div class="nut-val">${r.nutrition.fat_g||0}г</div><div class="nut-lbl">Мазнини</div></div>
        </div>` : ''}

      <div class="detail-btns">
        <button class="btn-save" style="flex:1" onclick="openEditModal('recipes','${r._id}');closeDetail()">✏️ Редактирай</button>
        <button class="btn-danger-sm" onclick="confirmDelete('recipes','${r._id}','${r.title.replace(/'/g,"\\'")}');closeDetail()">🗑 Изтрий</button>
      </div>`;
  } catch(e) {
    panel.innerHTML = `<button class="detail-close" onclick="closeDetail()">✕</button><div class="err-box" style="margin:1rem">${e.message}</div>`;
  }
}

function closeDetail() { document.getElementById('detail-bg').style.display = 'none'; }


async function renderCategories(el) {
  const cats = await getCategories();
  el.innerHTML = `
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Наименование</th><th>Slug</th><th>Описание</th><th>Рецепти</th><th></th></tr></thead>
        <tbody>
          ${cats.map(c=>`
            <tr>
              <td><strong>${c.name}</strong></td>
              <td style="color:#999;font-family:monospace">${c.slug}</td>
              <td style="color:#777">${c.description||'—'}</td>
              <td>${c.recipe_count||0}</td>
              <td><div class="actions">
                <button class="btn-edit" onclick="openEditModal('categories','${c._id}')">✏️</button>
                <button class="btn-del"  onclick="confirmDelete('categories','${c._id}','${c.name}')">🗑</button>
              </div></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}


async function renderIngredients(el, search = '') {
  const ings = await getIngredients(search);
  el.innerHTML = `
    <div style="margin-bottom:0.75rem">
      <input type="text" class="form-input" id="ing-search" value="${search}" placeholder="Търси съставка..." style="width:240px">
    </div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Наименование</th><th>Мерна единица</th><th>Калории / 100г</th><th></th></tr></thead>
        <tbody>
          ${ings.map(i=>`
            <tr>
              <td><strong>${i.name}</strong></td>
              <td style="color:#999;font-family:monospace">${i.unit}</td>
              <td>${i.calories_per_100g||0}</td>
              <td><div class="actions">
                <button class="btn-edit" onclick="openEditModal('ingredients','${i._id}')">✏️</button>
                <button class="btn-del"  onclick="confirmDelete('ingredients','${i._id}','${i.name}')">🗑</button>
              </div></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  let t;
  document.getElementById('ing-search').addEventListener('input', e => {
    clearTimeout(t);
    t = setTimeout(() => renderIngredients(document.getElementById('content'), e.target.value), 300);
  });
}


async function renderUsers(el) {
  const users = await getUsers();
  el.innerHTML = `
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Потребителско име</th><th>Имейл</th><th>Рецепти</th><th>Регистриран</th><th></th></tr></thead>
        <tbody>
          ${users.map(u=>`
            <tr>
              <td><strong>${u.username}</strong></td>
              <td style="color:#777">${u.email}</td>
              <td>${u.recipe_count||0}</td>
              <td style="color:#bbb;font-size:0.78rem">${u.created_at ? new Date(u.created_at).toLocaleDateString('bg-BG') : '—'}</td>
              <td><div class="actions">
                <button class="btn-edit" onclick="openEditModal('users','${u._id}')">✏️</button>
                <button class="btn-del"  onclick="confirmDelete('users','${u._id}','${u.username}')">🗑</button>
              </div></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}


function openModal(title, html, saveFn) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  modalSaveFn = saveFn;
  document.getElementById('btn-save').onclick = saveFn;
  document.getElementById('modal-bg').style.display = 'flex';
}
function closeModal() {
  document.getElementById('modal-bg').style.display = 'none';
  modalSaveFn = null;
}

function openAddModal() {
  if      (currentPage === 'recipes')     openRecipeModal(null);
  else if (currentPage === 'categories')  openCategoryModal(null);
  else if (currentPage === 'ingredients') openIngredientModal(null);
  else if (currentPage === 'users')       openUserModal(null);
}

async function openEditModal(col, id) {
  try {
    if (col === 'recipes') {
      const r = await getRecipe(id);
      openRecipeModal(r);
    } else if (col === 'categories') {
      const cats = await getCategories();
      openCategoryModal(cats.find(c => c._id === id));
    } else if (col === 'ingredients') {
      const ings = await getIngredients();
      openIngredientModal(ings.find(i => i._id === id));
    } else if (col === 'users') {
      const users = await getUsers();
      openUserModal(users.find(u => u._id === id));
    }
  } catch(e) { toast(e.message, 'err'); }
}

function openRecipeModal(r) {
  const isEdit = !!r;
  const catsOpts  = allCategories.map(c => `<option value="${c._id}" ${r?.category?._id===c._id||r?.category_id===c._id?'selected':''}>${c.name}</option>`).join('');
  const usersOpts = allUsers.map(u => `<option value="${u._id}" ${r?.author?._id===u._id||r?.author_id===u._id?'selected':''}>${u.username}</option>`).join('');
  const units = ['g','kg','ml','l','tsp','tbsp','cup','piece','pinch'];

  const ingRows = (r?.ingredients||[{name:'',amount:'',unit:'g'}]).map(i => `
    <div class="dyn-row">
      <input class="form-input" placeholder="Съставка" value="${i.name||''}" style="flex:2">
      <input class="form-input" type="number" placeholder="Кол." value="${i.amount||''}" style="max-width:65px">
      <select class="form-select" style="max-width:75px">${units.map(u=>`<option ${u===i.unit?'selected':''}>${u}</option>`).join('')}</select>
      <button class="btn-rm" onclick="this.closest('.dyn-row').remove()">✕</button>
    </div>`).join('');

  const stepRows = (r?.steps||[{instruction:'',duration_min:''}]).map(s => `
    <div class="dyn-row">
      <textarea class="form-textarea" placeholder="Инструкция" style="flex:3;min-height:46px">${s.instruction||''}</textarea>
      <input class="form-input" type="number" placeholder="Мин" value="${s.duration_min||''}" style="max-width:60px">
      <button class="btn-rm" onclick="this.closest('.dyn-row').remove()">✕</button>
    </div>`).join('');

  const html = `
    <div class="form-row"><div class="form-group" style="grid-column:span 2">
      <label class="form-label">Заглавие *</label>
      <input class="form-input" id="f-title" value="${r?.title||''}">
    </div></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Категория</label>
        <select class="form-select" id="f-cat"><option value="">— без —</option>${catsOpts}</select>
      </div>
      <div class="form-group"><label class="form-label">Автор</label>
        <select class="form-select" id="f-author"><option value="">— без —</option>${usersOpts}</select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Трудност</label>
        <select class="form-select" id="f-diff">
          <option value="easy"   ${r?.difficulty==='easy'  ?'selected':''}>Лесно</option>
          <option value="medium" ${r?.difficulty==='medium'?'selected':''}>Средно</option>
          <option value="hard"   ${r?.difficulty==='hard'  ?'selected':''}>Трудно</option>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Кухня</label>
        <input class="form-input" id="f-cuisine" value="${r?.cuisine||''}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Порции</label><input class="form-input" id="f-srv" type="number" value="${r?.servings||2}"></div>
      <div class="form-group"><label class="form-label">Подготовка (мин)</label><input class="form-input" id="f-prep" type="number" value="${r?.prep_time_min||0}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Готвене (мин)</label><input class="form-input" id="f-cook" type="number" value="${r?.cook_time_min||0}"></div>
      <div class="form-group"></div>
    </div>
    <div class="form-row full"><div class="form-group"><label class="form-label">Описание</label>
      <textarea class="form-textarea" id="f-desc">${r?.description||''}</textarea>
    </div></div>

    <hr class="form-sep">
    <div class="form-group"><label class="form-label">Съставки</label>
      <div class="dyn-list" id="ing-list">${ingRows}</div>
      <button class="btn-add-row" onclick="addIngRow()">+ Добави съставка</button>
    </div>

    <hr class="form-sep">
    <div class="form-group"><label class="form-label">Стъпки</label>
      <div class="dyn-list" id="step-list">${stepRows}</div>
      <button class="btn-add-row" onclick="addStepRow()">+ Добави стъпка</button>
    </div>

    <hr class="form-sep">
    <div class="form-row">
      <div class="form-group"><label class="form-label">Калории</label><input class="form-input" id="f-cal" type="number" value="${r?.nutrition?.calories||''}"></div>
      <div class="form-group"><label class="form-label">Протеин (г)</label><input class="form-input" id="f-pro" type="number" value="${r?.nutrition?.protein_g||''}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Въглехидрати (г)</label><input class="form-input" id="f-carbs" type="number" value="${r?.nutrition?.carbs_g||''}"></div>
      <div class="form-group"><label class="form-label">Мазнини (г)</label><input class="form-input" id="f-fat" type="number" value="${r?.nutrition?.fat_g||''}"></div>
    </div>`;

  openModal(isEdit ? 'Редактирай рецепта' : 'Нова рецепта', html, async () => {
    const units2 = ['g','kg','ml','l','tsp','tbsp','cup','piece','pinch'];
    const ings   = [...document.querySelectorAll('#ing-list .dyn-row')].map(row => {
      const ins = row.querySelectorAll('input,select');
      return { name: ins[0].value.trim(), amount: parseFloat(ins[1].value)||0, unit: ins[2].value };
    }).filter(i => i.name);
    const steps  = [...document.querySelectorAll('#step-list .dyn-row')].map((row,idx) => {
      const [ta, inp] = row.querySelectorAll('textarea, input');
      return { step_number: idx+1, instruction: ta.value.trim(), duration_min: parseInt(inp.value)||null };
    }).filter(s => s.instruction);

    const data = {
      title:         document.getElementById('f-title').value.trim(),
      category_id:   document.getElementById('f-cat').value    || null,
      author_id:     document.getElementById('f-author').value  || null,
      difficulty:    document.getElementById('f-diff').value,
      cuisine:       document.getElementById('f-cuisine').value.trim(),
      servings:      parseInt(document.getElementById('f-srv').value)  ||1,
      prep_time_min: parseInt(document.getElementById('f-prep').value) ||0,
      cook_time_min: parseInt(document.getElementById('f-cook').value) ||0,
      description:   document.getElementById('f-desc').value.trim(),
      ingredients:   ings,
      steps:         steps,
      nutrition: {
        calories:  parseFloat(document.getElementById('f-cal').value)  ||0,
        protein_g: parseFloat(document.getElementById('f-pro').value)  ||0,
        carbs_g:   parseFloat(document.getElementById('f-carbs').value)||0,
        fat_g:     parseFloat(document.getElementById('f-fat').value)  ||0,
      },
    };
    if (!data.title) return toast('Заглавието е задължително','err');
    try {
      isEdit ? await updateRecipe(r._id, data) : await createRecipe(data);
      toast(isEdit ? 'Рецептата е обновена!' : 'Рецептата е добавена!', 'ok');
      closeModal(); await refreshStatus(); loadPage();
    } catch(e) { toast(e.message, 'err'); }
  });
}

function addIngRow() {
  const units = ['g','kg','ml','l','tsp','tbsp','cup','piece','pinch'];
  document.getElementById('ing-list').insertAdjacentHTML('beforeend', `
    <div class="dyn-row">
      <input class="form-input" placeholder="Съставка" style="flex:2">
      <input class="form-input" type="number" placeholder="Кол." style="max-width:65px">
      <select class="form-select" style="max-width:75px">${units.map(u=>`<option>${u}</option>`).join('')}</select>
      <button class="btn-rm" onclick="this.closest('.dyn-row').remove()">✕</button>
    </div>`);
}

function addStepRow() {
  document.getElementById('step-list').insertAdjacentHTML('beforeend', `
    <div class="dyn-row">
      <textarea class="form-textarea" placeholder="Инструкция" style="flex:3;min-height:46px"></textarea>
      <input class="form-input" type="number" placeholder="Мин" style="max-width:60px">
      <button class="btn-rm" onclick="this.closest('.dyn-row').remove()">✕</button>
    </div>`);
}

function openCategoryModal(c) {
  const isEdit = !!c;
  const html = `
    <div class="form-row">
      <div class="form-group"><label class="form-label">Наименование *</label><input class="form-input" id="f-name" value="${c?.name||''}"></div>
      <div class="form-group"><label class="form-label">Slug *</label><input class="form-input" id="f-slug" value="${c?.slug||''}" placeholder="breakfast"></div>
    </div>
    <div class="form-row full"><div class="form-group"><label class="form-label">Описание</label>
      <input class="form-input" id="f-desc" value="${c?.description||''}">
    </div></div>`;
  openModal(isEdit ? 'Редактирай категория' : 'Нова категория', html, async () => {
    const data = { name: document.getElementById('f-name').value.trim(), slug: document.getElementById('f-slug').value.trim(), description: document.getElementById('f-desc').value.trim() };
    if (!data.name || !data.slug) return toast('Името и slug са задължителни','err');
    try {
      isEdit ? await updateCategory(c._id, data) : await createCategory(data);
      toast(isEdit ? 'Категорията е обновена!' : 'Категорията е добавена!', 'ok');
      closeModal(); await refreshStatus(); loadPage();
    } catch(e) { toast(e.message, 'err'); }
  });
}

function openIngredientModal(i) {
  const isEdit = !!i;
  const units = ['g','kg','ml','l','tsp','tbsp','cup','piece','pinch'];
  const html = `
    <div class="form-row">
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Наименование *</label>
        <input class="form-input" id="f-name" value="${i?.name||''}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Мерна единица</label>
        <select class="form-select" id="f-unit">${units.map(u=>`<option ${u===i?.unit?'selected':''}>${u}</option>`).join('')}</select>
      </div>
      <div class="form-group"><label class="form-label">Калории / 100г</label>
        <input class="form-input" id="f-cal" type="number" value="${i?.calories_per_100g||0}">
      </div>
    </div>`;
  openModal(isEdit ? 'Редактирай съставка' : 'Нова съставка', html, async () => {
    const data = { name: document.getElementById('f-name').value.trim(), unit: document.getElementById('f-unit').value, calories_per_100g: parseFloat(document.getElementById('f-cal').value)||0 };
    if (!data.name) return toast('Името е задължително','err');
    try {
      isEdit ? await updateIngredient(i._id, data) : await createIngredient(data);
      toast(isEdit ? 'Съставката е обновена!' : 'Съставката е добавена!', 'ok');
      closeModal(); loadPage();
    } catch(e) { toast(e.message, 'err'); }
  });
}

function openUserModal(u) {
  const isEdit = !!u;
  const html = `
    <div class="form-row">
      <div class="form-group"><label class="form-label">Потребителско име *</label><input class="form-input" id="f-username" value="${u?.username||''}"></div>
      <div class="form-group"><label class="form-label">Имейл *</label><input class="form-input" id="f-email" type="email" value="${u?.email||''}"></div>
    </div>`;
  openModal(isEdit ? 'Редактирай потребител' : 'Нов потребител', html, async () => {
    const data = { username: document.getElementById('f-username').value.trim(), email: document.getElementById('f-email').value.trim() };
    if (!data.username || !data.email) return toast('Всички полета са задължителни','err');
    try {
      isEdit ? await updateUser(u._id, data) : await createUser(data);
      toast(isEdit ? 'Потребителят е обновен!' : 'Потребителят е добавен!', 'ok');
      closeModal(); await refreshStatus(); loadPage();
    } catch(e) { toast(e.message, 'err'); }
  });
}

function confirmDelete(col, id, name) {
  const html = `<p>Изтриване на <strong>${name}</strong>?<br><span style="color:#aaa;font-size:0.8rem">Действието е необратимо.</span></p>`;
  openModal('Потвърди изтриване', html, async () => {
    try {
      const fns = { recipes: deleteRecipe, categories: deleteCategory, ingredients: deleteIngredient, users: deleteUser };
      await fns[col](id);
      toast(`"${name}" е изтрит`, 'ok');
      closeModal(); await refreshStatus(); loadPage();
    } catch(e) { toast(e.message,'err'); closeModal(); }
  });
  document.getElementById('btn-save').textContent = 'Изтрий';
  document.getElementById('btn-save').style.background = '#c62828';
}

let toastTimer;
function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + type;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.style.display = 'none', 3000);
}
