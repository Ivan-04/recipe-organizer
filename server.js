const express  = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors     = require('cors');
const path     = require('path');

const app      = express();
const PORT     = 3000;
const URI      = 'mongodb://admin:secret123@localhost:27017';
const DB_NAME  = 'recipe_simple';

let db;

async function connect() {
  const client = new MongoClient(URI);
  await client.connect();
  db = client.db(DB_NAME);
  console.log('MongoDB свързана →', DB_NAME);
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const col = name => db.collection(name);
const oid  = id   => new ObjectId(id);

app.get('/api/status', async (req, res) => {
  try {
    await db.command({ ping: 1 });
    const counts = {};
    for (const c of ['recipes','categories','ingredients','users'])
      counts[c] = await col(c).countDocuments();
    res.json({ ok: true, counts });
  } catch(e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.get('/api/recipes', async (req, res) => {
  try {
    const match = {};
    if (req.query.search)     match.$text       = { $search: req.query.search };
    if (req.query.difficulty) match.difficulty  = req.query.difficulty;
    if (req.query.category) {
      const c = await col('categories').findOne({ slug: req.query.category });
      if (c) match.category_id = c._id;
    }
    const recipes = await col('recipes').aggregate([
      { $match: match },
      { $lookup: { from:'categories', localField:'category_id', foreignField:'_id', as:'category' } },
      { $lookup: { from:'users',      localField:'author_id',   foreignField:'_id', as:'author'   } },
      { $unwind: { path:'$category', preserveNullAndEmptyArrays:true } },
      { $unwind: { path:'$author',   preserveNullAndEmptyArrays:true } },
      { $sort: { created_at: -1 } }
    ]).toArray();
    res.json(recipes);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/recipes/:id', async (req, res) => {
  try {
    const [r] = await col('recipes').aggregate([
      { $match: { _id: oid(req.params.id) } },
      { $lookup: { from:'categories', localField:'category_id', foreignField:'_id', as:'category' } },
      { $lookup: { from:'users',      localField:'author_id',   foreignField:'_id', as:'author'   } },
      { $unwind: { path:'$category', preserveNullAndEmptyArrays:true } },
      { $unwind: { path:'$author',   preserveNullAndEmptyArrays:true } },
    ]).toArray();
    if (!r) return res.status(404).json({ error: 'Не е намерена' });
    res.json(r);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/recipes', async (req, res) => {
  try {
    const b = req.body;
    if (!b.title) return res.status(400).json({ error: 'Заглавието е задължително' });
    const doc = {
      title:         b.title.trim(),
      description:   b.description || '',
      category_id:   b.category_id ? oid(b.category_id) : null,
      author_id:     b.author_id   ? oid(b.author_id)   : null,
      servings:      parseInt(b.servings)      || 1,
      prep_time_min: parseInt(b.prep_time_min) || 0,
      cook_time_min: parseInt(b.cook_time_min) || 0,
      difficulty:    b.difficulty || 'easy',
      cuisine:       b.cuisine    || '',
      ingredients:   b.ingredients || [],
      steps:         (b.steps||[]).map((s,i) => ({ ...s, step_number: i+1 })),
      nutrition:     b.nutrition  || {},
      created_at:    new Date(),
      updated_at:    new Date(),
    };
    const result = await col('recipes').insertOne(doc);
    res.status(201).json({ _id: result.insertedId, ...doc });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/recipes/:id', async (req, res) => {
  try {
    const b = req.body;
    const result = await col('recipes').findOneAndUpdate(
      { _id: oid(req.params.id) },
      { $set: {
          title:         b.title?.trim(),
          description:   b.description || '',
          category_id:   b.category_id ? oid(b.category_id) : null,
          author_id:     b.author_id   ? oid(b.author_id)   : null,
          servings:      parseInt(b.servings)      || 1,
          prep_time_min: parseInt(b.prep_time_min) || 0,
          cook_time_min: parseInt(b.cook_time_min) || 0,
          difficulty:    b.difficulty || 'easy',
          cuisine:       b.cuisine    || '',
          ingredients:   b.ingredients || [],
          steps:         (b.steps||[]).map((s,i) => ({ ...s, step_number: i+1 })),
          nutrition:     b.nutrition  || {},
          updated_at:    new Date(),
      }},
      { returnDocument: 'after' }
    );
    if (!result) return res.status(404).json({ error: 'Не е намерена' });
    res.json(result);
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/recipes/:id', async (req, res) => {
  try {
    const r = await col('recipes').deleteOne({ _id: oid(req.params.id) });
    if (r.deletedCount === 0) return res.status(404).json({ error: 'Не е намерена' });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/categories', async (req, res) => {
  try {
    const cats = await col('categories').find().sort({ name:1 }).toArray();
    for (const c of cats)
      c.recipe_count = await col('recipes').countDocuments({ category_id: c._id });
    res.json(cats);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/categories', async (req, res) => {
  try {
    const { name, slug, description } = req.body;
    if (!name || !slug) return res.status(400).json({ error: 'Името и slug са задължителни' });
    const doc = { name, slug, description: description||'', created_at: new Date() };
    const r   = await col('categories').insertOne(doc);
    res.status(201).json({ _id: r.insertedId, ...doc });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/categories/:id', async (req, res) => {
  try {
    const { name, slug, description } = req.body;
    const r = await col('categories').findOneAndUpdate(
      { _id: oid(req.params.id) },
      { $set: { name, slug, description: description||'' } },
      { returnDocument: 'after' }
    );
    if (!r) return res.status(404).json({ error: 'Не е намерена' });
    res.json(r);
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/categories/:id', async (req, res) => {
  try {
    const used = await col('recipes').countDocuments({ category_id: oid(req.params.id) });
    if (used > 0) return res.status(400).json({ error: `Използва се от ${used} рецепти` });
    await col('categories').deleteOne({ _id: oid(req.params.id) });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/ingredients', async (req, res) => {
  try {
    const q = req.query.search
      ? { name: { $regex: req.query.search, $options:'i' } }
      : {};
    res.json(await col('ingredients').find(q).sort({ name:1 }).toArray());
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/ingredients', async (req, res) => {
  try {
    const { name, unit, calories_per_100g } = req.body;
    if (!name) return res.status(400).json({ error: 'Името е задължително' });
    const doc = { name, unit: unit||'g', calories_per_100g: parseFloat(calories_per_100g)||0 };
    const r   = await col('ingredients').insertOne(doc);
    res.status(201).json({ _id: r.insertedId, ...doc });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/ingredients/:id', async (req, res) => {
  try {
    const { name, unit, calories_per_100g } = req.body;
    const r = await col('ingredients').findOneAndUpdate(
      { _id: oid(req.params.id) },
      { $set: { name, unit, calories_per_100g: parseFloat(calories_per_100g)||0 } },
      { returnDocument: 'after' }
    );
    if (!r) return res.status(404).json({ error: 'Не е намерена' });
    res.json(r);
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/ingredients/:id', async (req, res) => {
  try {
    await col('ingredients').deleteOne({ _id: oid(req.params.id) });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/users', async (req, res) => {
  try {
    const users = await col('users').find().sort({ username:1 }).toArray();
    for (const u of users)
      u.recipe_count = await col('recipes').countDocuments({ author_id: u._id });
    res.json(users);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/users', async (req, res) => {
  try {
    const { username, email } = req.body;
    if (!username || !email) return res.status(400).json({ error: 'Всички полета са задължителни' });
    const doc = { username, email, created_at: new Date() };
    const r   = await col('users').insertOne(doc);
    res.status(201).json({ _id: r.insertedId, ...doc });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    const { username, email } = req.body;
    const r = await col('users').findOneAndUpdate(
      { _id: oid(req.params.id) },
      { $set: { username, email } },
      { returnDocument: 'after' }
    );
    if (!r) return res.status(404).json({ error: 'Не е намерен' });
    res.json(r);
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/users/:id', async (req, res) => {
  try {
    await col('users').deleteOne({ _id: oid(req.params.id) });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

connect().then(() => {
  app.listen(PORT, () => console.log(`\n  http://localhost:${PORT}\n`));
}).catch(err => {
  console.error('✗ MongoDB грешка:', err.message);
  console.error('  Стартирайте: docker start recipe-mongodb');
});
