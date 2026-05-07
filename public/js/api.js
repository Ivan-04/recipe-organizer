const BASE = 'http://localhost:3000/api';

async function http(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Грешка');
  return data;
}


function getStatus() { return http('GET', '/status'); }

function getRecipes(params = {}) {
  const q = new URLSearchParams(params).toString();
  return http('GET', '/recipes' + (q ? '?' + q : ''));
}

function getRecipe(id) { return http('GET', '/recipes/' + id); }

function createRecipe(data) { return http('POST', '/recipes', data); }

function updateRecipe(id, data) { return http('PUT', '/recipes/' + id, data); }

function deleteRecipe(id) { return http('DELETE', '/recipes/' + id); }

function getCategories() { return http('GET', '/categories'); }

function createCategory(data) { return http('POST', '/categories', data); }

function updateCategory(id, data) { return http('PUT', '/categories/' + id, data); }

function deleteCategory(id) { return http('DELETE', '/categories/' + id); }

function getIngredients(search) {
  return http('GET', '/ingredients' + (search ? '?search=' + encodeURIComponent(search) : ''));
}

function createIngredient(data) { return http('POST', '/ingredients', data); }

function updateIngredient(id, data) { return http('PUT', '/ingredients/' + id, data); }

function deleteIngredient(id) { return http('DELETE', '/ingredients/' + id); }

function getUsers() { return http('GET', '/users'); }

function createUser(data) { return http('POST', '/users', data); }

function updateUser(id, data) { return http('PUT', '/users/' + id, data); }

function deleteUser(id) { return http('DELETE', '/users/' + id); }
