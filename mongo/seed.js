use("recipe_simple");

["recipes","categories","ingredients","users"].forEach(c => {
  try { db[c].drop(); } catch(e) {}
});

db.createCollection("categories", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "slug"],
      properties: {
        name:        { bsonType: "string" },
        slug:        { bsonType: "string" },
        description: { bsonType: "string" },
        created_at:  { bsonType: "date" }
      }
    }
  }
});

db.categories.insertMany([
  { name: "Закуска",  slug: "breakfast", description: "Сутрешни ястия",      created_at: new Date() },
  { name: "Обяд",     slug: "lunch",     description: "Обедни ястия",         created_at: new Date() },
  { name: "Вечеря",   slug: "dinner",    description: "Вечерни ястия",        created_at: new Date() },
  { name: "Десерти",  slug: "desserts",  description: "Сладкиши и десерти",   created_at: new Date() },
  { name: "Супи",     slug: "soups",     description: "Супи и чорби",         created_at: new Date() },
  { name: "Закуски",  slug: "snacks",    description: "Бързи хапки",          created_at: new Date() },
]);
print(" Categories OK");

db.createCollection("ingredients", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "unit"],
      properties: {
        name:              { bsonType: "string" },
        unit:              { bsonType: "string", enum: ["g","kg","ml","l","tsp","tbsp","cup","piece","pinch"] },
        calories_per_100g: { bsonType: "number" }
      }
    }
  }
});

db.ingredients.insertMany([
  { name: "Яйца",          unit: "piece", calories_per_100g: 155 },
  { name: "Брашно",        unit: "g",     calories_per_100g: 364 },
  { name: "Мляко",         unit: "ml",    calories_per_100g: 42  },
  { name: "Масло",         unit: "g",     calories_per_100g: 717 },
  { name: "Захар",         unit: "g",     calories_per_100g: 387 },
  { name: "Сол",           unit: "pinch", calories_per_100g: 0   },
  { name: "Зехтин",        unit: "tbsp",  calories_per_100g: 884 },
  { name: "Чесън",         unit: "piece", calories_per_100g: 149 },
  { name: "Лук",           unit: "piece", calories_per_100g: 40  },
  { name: "Домати",        unit: "piece", calories_per_100g: 18  },
  { name: "Пилешки гърди", unit: "g",     calories_per_100g: 165 },
  { name: "Паста",         unit: "g",     calories_per_100g: 131 },
  { name: "Пармезан",      unit: "g",     calories_per_100g: 431 },
  { name: "Лимон",         unit: "piece", calories_per_100g: 29  },
  { name: "Сметана",       unit: "ml",    calories_per_100g: 340 },
  { name: "Моркови",       unit: "piece", calories_per_100g: 41  },
  { name: "Картофи",       unit: "piece", calories_per_100g: 77  },
  { name: "Ванилия",       unit: "tsp",   calories_per_100g: 288 },
  { name: "Бакпулвер",     unit: "tsp",   calories_per_100g: 53  },
  { name: "Канела",        unit: "tsp",   calories_per_100g: 247 },
  { name: "Краставица",    unit: "piece", calories_per_100g: 16  },
  { name: "Кайма",         unit: "g",     calories_per_100g: 250 },
  { name: "Ориз",          unit: "g",     calories_per_100g: 130 },
]);
print(" Ingredients OK");

db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["username", "email"],
      properties: {
        username:   { bsonType: "string" },
        email:      { bsonType: "string" },
        created_at: { bsonType: "date" }
      }
    }
  }
});

db.users.insertMany([
  { username: "chef_maria",     email: "maria@example.com", created_at: new Date() },
  { username: "foodlover_ivan", email: "ivan@example.com",  created_at: new Date() },
  { username: "healthy_eli",    email: "eli@example.com",   created_at: new Date() },
]);
print(" Users OK");


db.createCollection("recipes", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["title", "category_id", "servings", "ingredients", "steps"],
      properties: {
        title:         { bsonType: "string" },
        description:   { bsonType: "string" },
        category_id:   { bsonType: "objectId" },
        author_id:     { bsonType: "objectId" },
        servings:      { bsonType: "int", minimum: 1 },
        prep_time_min: { bsonType: "int", minimum: 0 },
        cook_time_min: { bsonType: "int", minimum: 0 },
        difficulty:    { bsonType: "string", enum: ["easy","medium","hard"] },
        cuisine:       { bsonType: "string" },
        ingredients: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["name","amount","unit"],
            properties: {
              name:   { bsonType: "string" },
              amount: { bsonType: "number" },
              unit:   { bsonType: "string" }
            }
          }
        },
        steps: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["step_number","instruction"],
            properties: {
              step_number:  { bsonType: "int" },
              instruction:  { bsonType: "string" },
              duration_min: { bsonType: "int" }
            }
          }
        },
        nutrition: {
          bsonType: "object",
          properties: {
            calories:  { bsonType: "number" },
            protein_g: { bsonType: "number" },
            carbs_g:   { bsonType: "number" },
            fat_g:     { bsonType: "number" }
          }
        },
        created_at: { bsonType: "date" },
        updated_at: { bsonType: "date" }
      }
    }
  }
});

const cats  = {};
db.categories.find().forEach(c => cats[c.slug] = c._id);
const users = {};
db.users.find().forEach(u => users[u.username] = u._id);

db.recipes.insertMany([
  {
    title: "Пухкави палачинки",
    description: "Класически американски палачинки — леки и пухкави.",
    category_id: cats["breakfast"], author_id: users["chef_maria"],
    servings: NumberInt(4), prep_time_min: NumberInt(10), cook_time_min: NumberInt(20),
    difficulty: "easy", cuisine: "Американска",
    ingredients: [
      { name:"Брашно",   amount:200, unit:"g"     },
      { name:"Яйца",     amount:2,   unit:"piece" },
      { name:"Мляко",    amount:300, unit:"ml"    },
      { name:"Масло",    amount:30,  unit:"g"     },
      { name:"Захар",    amount:15,  unit:"g"     },
      { name:"Бакпулвер",amount:2,   unit:"tsp"   },
      { name:"Сол",      amount:1,   unit:"pinch" },
    ],
    steps: [
      { step_number:NumberInt(1), instruction:"Пресейте брашното, бакпулвера, захарта и солта.", duration_min:NumberInt(2) },
      { step_number:NumberInt(2), instruction:"Разбийте яйцата с млякото и разтопеното масло.", duration_min:NumberInt(2) },
      { step_number:NumberInt(3), instruction:"Смесете мокрите към сухите съставки — не разбърквайте прекалено.", duration_min:NumberInt(2) },
      { step_number:NumberInt(4), instruction:"Оставете тестото да почине 5 минути.", duration_min:NumberInt(5) },
      { step_number:NumberInt(5), instruction:"Печете в загрят тиган по 2 минути от всяка страна.", duration_min:NumberInt(10) },
    ],
    nutrition: { calories:280, protein_g:8.5, carbs_g:42, fat_g:9 },
    created_at: new Date(), updated_at: new Date()
  },
  {
    title: "Кремообразна пилешка паста",
    description: "Паста с нежно пиле в чеснов сметанов сос.",
    category_id: cats["dinner"], author_id: users["foodlover_ivan"],
    servings: NumberInt(2), prep_time_min: NumberInt(15), cook_time_min: NumberInt(25),
    difficulty: "medium", cuisine: "Италианска",
    ingredients: [
      { name:"Паста",         amount:200, unit:"g"     },
      { name:"Пилешки гърди",amount:300, unit:"g"     },
      { name:"Сметана",       amount:200, unit:"ml"    },
      { name:"Чесън",         amount:3,   unit:"piece" },
      { name:"Пармезан",      amount:50,  unit:"g"     },
      { name:"Зехтин",        amount:2,   unit:"tbsp"  },
    ],
    steps: [
      { step_number:NumberInt(1), instruction:"Сварете пастата в подсолена вода.", duration_min:NumberInt(10) },
      { step_number:NumberInt(2), instruction:"Запечете нарязаното пиле в зехтин.", duration_min:NumberInt(5)  },
      { step_number:NumberInt(3), instruction:"Добавете чесъна и сметаната, оставете да се сгъсти.", duration_min:NumberInt(5)  },
      { step_number:NumberInt(4), instruction:"Смесете пастата със соса и поръсете с пармезан.", duration_min:NumberInt(3)  },
    ],
    nutrition: { calories:620, protein_g:42, carbs_g:58, fat_g:22 },
    created_at: new Date(), updated_at: new Date()
  },
  {
    title: "Печена доматена супа",
    description: "Кадифена супа от печени домати с дълбок вкус.",
    category_id: cats["soups"], author_id: users["chef_maria"],
    servings: NumberInt(4), prep_time_min: NumberInt(15), cook_time_min: NumberInt(45),
    difficulty: "easy", cuisine: "Средиземноморска",
    ingredients: [
      { name:"Домати",amount:800, unit:"g"     },
      { name:"Лук",   amount:2,   unit:"piece" },
      { name:"Чесън", amount:4,   unit:"piece" },
      { name:"Зехтин",amount:4,   unit:"tbsp"  },
      { name:"Моркови",amount:2,  unit:"piece" },
    ],
    steps: [
      { step_number:NumberInt(1), instruction:"Наредете зеленчуците в тава, поляйте със зехтин.", duration_min:NumberInt(5)  },
      { step_number:NumberInt(2), instruction:"Печете на 200°C около 40 минути.", duration_min:NumberInt(40) },
      { step_number:NumberInt(3), instruction:"Блендирайте с 500мл вода до гладкост.", duration_min:NumberInt(5)  },
    ],
    nutrition: { calories:140, protein_g:3, carbs_g:18, fat_g:7 },
    created_at: new Date(), updated_at: new Date()
  },
  {
    title: "Бананов кейк",
    description: "Влажен кейк с канела и ванилия.",
    category_id: cats["desserts"], author_id: users["healthy_eli"],
    servings: NumberInt(8), prep_time_min: NumberInt(15), cook_time_min: NumberInt(50),
    difficulty: "easy", cuisine: "Американска",
    ingredients: [
      { name:"Брашно",  amount:250, unit:"g"     },
      { name:"Захар",   amount:150, unit:"g"     },
      { name:"Яйца",    amount:2,   unit:"piece" },
      { name:"Масло",   amount:100, unit:"g"     },
      { name:"Мляко",   amount:60,  unit:"ml"    },
      { name:"Бакпулвер",amount:1.5,unit:"tsp"   },
      { name:"Ванилия", amount:1,   unit:"tsp"   },
      { name:"Канела",  amount:0.5, unit:"tsp"   },
    ],
    steps: [
      { step_number:NumberInt(1), instruction:"Разбийте маслото и захарта до крем.", duration_min:NumberInt(5)  },
      { step_number:NumberInt(2), instruction:"Добавете яйцата и намачканите банани.", duration_min:NumberInt(3)  },
      { step_number:NumberInt(3), instruction:"Добавете брашното, бакпулвера, ванилията и канелата.", duration_min:NumberInt(3)  },
      { step_number:NumberInt(4), instruction:"Печете на 175°C около 50 минути.", duration_min:NumberInt(50) },
    ],
    nutrition: { calories:310, protein_g:5, carbs_g:48, fat_g:12 },
    created_at: new Date(), updated_at: new Date()
  },
  {
    title: "Гръцка салата",
    description: "Хрупкави зеленчуци с фета и зехтин.",
    category_id: cats["lunch"], author_id: users["chef_maria"],
    servings: NumberInt(2), prep_time_min: NumberInt(10), cook_time_min: NumberInt(0),
    difficulty: "easy", cuisine: "Гръцка",
    ingredients: [
      { name:"Домати",    amount:3,   unit:"piece" },
      { name:"Краставица",amount:2,   unit:"piece" },
      { name:"Лук",       amount:0.5, unit:"piece" },
      { name:"Зехтин",    amount:3,   unit:"tbsp"  },
      { name:"Лимон",     amount:1,   unit:"piece" },
    ],
    steps: [
      { step_number:NumberInt(1), instruction:"Нарежете зеленчуците на едро.", duration_min:NumberInt(7) },
      { step_number:NumberInt(2), instruction:"Добавете фета и маслини.", duration_min:NumberInt(2) },
      { step_number:NumberInt(3), instruction:"Полейте с зехтин и лимонов сок.", duration_min:NumberInt(1) },
    ],
    nutrition: { calories:220, protein_g:8, carbs_g:10, fat_g:17 },
    created_at: new Date(), updated_at: new Date()
  },
  {
    title: "Пълнени чушки",
    description: "Традиционни български пълнени чушки с кайма и ориз.",
    category_id: cats["dinner"], author_id: users["foodlover_ivan"],
    servings: NumberInt(4), prep_time_min: NumberInt(30), cook_time_min: NumberInt(60),
    difficulty: "medium", cuisine: "Българска",
    ingredients: [
      { name:"Кайма",  amount:500, unit:"g"     },
      { name:"Ориз",   amount:100, unit:"g"     },
      { name:"Лук",    amount:1,   unit:"piece" },
      { name:"Домати", amount:4,   unit:"piece" },
      { name:"Зехтин", amount:2,   unit:"tbsp"  },
      { name:"Сол",    amount:1,   unit:"pinch" },
    ],
    steps: [
      { step_number:NumberInt(1), instruction:"Задушете лука и каймата.", duration_min:NumberInt(10) },
      { step_number:NumberInt(2), instruction:"Добавете ориза и подправките.", duration_min:NumberInt(5)  },
      { step_number:NumberInt(3), instruction:"Напълнете чушките с плънката.", duration_min:NumberInt(10) },
      { step_number:NumberInt(4), instruction:"Печете с доматен сос на 180°C.", duration_min:NumberInt(60) },
    ],
    nutrition: { calories:420, protein_g:28, carbs_g:35, fat_g:18 },
    created_at: new Date(), updated_at: new Date()
  },
]);
print(" Recipes OK");

db.recipes.createIndex({ title:"text", description:"text" }, { name:"recipe_search" });
db.recipes.createIndex({ category_id:1 },  { name:"idx_category"   });
db.recipes.createIndex({ author_id:1 },    { name:"idx_author"     });
db.recipes.createIndex({ difficulty:1 },   { name:"idx_difficulty" });
db.categories.createIndex({ slug:1 },      { unique:true, name:"idx_slug" });
db.ingredients.createIndex({ name:1 },     { unique:true, name:"idx_ing_name" });
db.users.createIndex({ email:1 },          { unique:true, name:"idx_email" });
db.users.createIndex({ username:1 },       { unique:true, name:"idx_username" });
print(" Indexes OK");

print("\n📊 Резултат:");
print("   categories:  " + db.categories.countDocuments());
print("   ingredients: " + db.ingredients.countDocuments());
print("   users:       " + db.users.countDocuments());
print("   recipes:     " + db.recipes.countDocuments());
print("\n Готово!");
