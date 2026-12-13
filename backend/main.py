from contextlib import closing
from datetime import date
from pathlib import Path
import sqlite3
import json
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, field_validator

app = FastAPI(title="食材管家 API")

# 数据库位于项目文件夹内
DB_PATH = Path(__file__).resolve().parent / "food.db"


class Food(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    category: Literal[
        "蔬菜", "水果", "肉禽", "水产", "蛋奶",
        "主食", "调味品", "零食饮品", "其他"
    ]
    quantity: float = Field(gt=0, le=1000000, allow_inf_nan=False)
    unit: Literal[
        "个", "袋", "盒", "瓶", "克", "千克", "毫升", "升", "份", "根"
    ]
    expiry_date: date | None = None

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value):
        return value.strip() if isinstance(value, str) else value


def initialize_database():
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS foods (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                quantity REAL NOT NULL,
                unit TEXT NOT NULL,
                expiry_date TEXT
            )
        """)

        # 兼容之前创建的数据库，不删除已有食材
        columns = {
            row[1] for row in conn.execute("PRAGMA table_info(foods)")
        }
        if "expiry_date" not in columns:
            conn.execute("ALTER TABLE foods ADD COLUMN expiry_date TEXT")

        conn.commit()


def food_values(food: Food):
    return (
        food.name,
        food.category,
        food.quantity,
        food.unit,
        food.expiry_date.isoformat() if food.expiry_date else None,
    )


@app.get("/health")
def health():
    return {"status": "ok", "message": "食材管家后端连接成功"}


@app.get("/foods")
def list_foods():
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT * FROM foods WHERE quantity > 0 ORDER BY id DESC"
        ).fetchall()
        return [dict(row) for row in rows]


@app.post("/foods", status_code=201)
def add_food(food: Food):
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute(
            """
            INSERT INTO foods (name, category, quantity, unit, expiry_date)
            VALUES (?, ?, ?, ?, ?)
            """,
            food_values(food),
        )
        conn.commit()
        return {"id": cursor.lastrowid, **food.model_dump(mode="json")}


@app.put("/foods/{food_id}")
def update_food(food_id: int, food: Food):
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute(
            """
            UPDATE foods
            SET name = ?, category = ?, quantity = ?, unit = ?, expiry_date = ?
            WHERE id = ?
            """,
            (*food_values(food), food_id),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="食材不存在")
        conn.commit()
        return {"id": food_id, **food.model_dump(mode="json")}


@app.delete("/foods/{food_id}")
def delete_food(food_id: int):
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute("DELETE FROM foods WHERE id = ?", (food_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="食材不存在")
        conn.commit()
        return {"message": "删除成功"}


class StockChange(BaseModel):
    action: Literal["使用", "丢弃"]
    quantity: float = Field(gt=0, le=1000000, allow_inf_nan=False)
    reason: str = Field(default="", max_length=100)

    @field_validator("reason", mode="before")
    @classmethod
    def clean_reason(cls, value):
        return value.strip() if isinstance(value, str) else value


def initialize_history():
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS stock_history (
                id INTEGER PRIMARY KEY,
                food_id INTEGER NOT NULL,
                food_name TEXT NOT NULL,
                action TEXT NOT NULL,
                quantity REAL NOT NULL,
                unit TEXT NOT NULL,
                reason TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()


@app.post("/foods/{food_id}/changes", status_code=201)
def change_stock(food_id: int, change: StockChange):
    if change.action == "丢弃" and not change.reason:
        raise HTTPException(status_code=422, detail="丢弃时请填写原因")

    initialize_history()

    with closing(sqlite3.connect(DB_PATH)) as conn:
        # 在同一事务中检查数量、扣减库存并记录历史
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT name, quantity, unit FROM foods WHERE id = ?",
            (food_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(status_code=404, detail="食材不存在")

        name, current_quantity, unit = row

        if change.quantity > current_quantity:
            raise HTTPException(status_code=400, detail="操作数量超过当前库存")

        remaining = round(current_quantity - change.quantity, 6)

        conn.execute(
            "UPDATE foods SET quantity = ? WHERE id = ?",
            (remaining, food_id),
        )
        conn.execute(
            """
            INSERT INTO stock_history
                (food_id, food_name, action, quantity, unit, reason)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                food_id,
                name,
                change.action,
                change.quantity,
                unit,
                change.reason if change.action == "丢弃" else "",
            ),
        )
        conn.commit()

        return {"message": "记录成功", "remaining": remaining}


@app.get("/history")
def list_history():
    initialize_history()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT * FROM stock_history ORDER BY id DESC"
        ).fetchall()
        return [dict(row) for row in rows]


from backend.recipes import RECIPES


def initialize_favorites():
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS recipe_favorites (
                recipe_id INTEGER PRIMARY KEY
            )
        """)
        conn.execute('CREATE TABLE IF NOT EXISTS custom_recipes (id INTEGER PRIMARY KEY AUTOINCREMENT, content TEXT NOT NULL)')
        conn.execute('CREATE TABLE IF NOT EXISTS preset_recipe_changes (id INTEGER PRIMARY KEY, content TEXT, deleted INTEGER NOT NULL DEFAULT 0)')
        conn.commit()


@app.get("/recipes")
def list_recipes():
    initialize_favorites()

    with closing(sqlite3.connect(DB_PATH)) as conn:
        # 只统计有库存且未过期的食材
        rows = conn.execute(
            """
            SELECT name, unit, SUM(quantity)
            FROM foods
            WHERE quantity > 0
              AND (expiry_date IS NULL OR expiry_date >= date('now', 'localtime'))
            GROUP BY name, unit
            """
        ).fetchall()

        inventory = {(name, unit): quantity for name, unit, quantity in rows}
        favorites = {
            row[0] for row in conn.execute(
                "SELECT recipe_id FROM recipe_favorites"
            ).fetchall()
        }
        custom = [{**json.loads(content), 'id': -recipe_id} for recipe_id, content in conn.execute('SELECT id, content FROM custom_recipes')]
        changes = {row[0]: (row[1], row[2]) for row in conn.execute('SELECT id, content, deleted FROM preset_recipe_changes')}
        presets = [{**(json.loads(changes[recipe['id']][0]) if recipe['id'] in changes and changes[recipe['id']][0] else recipe), 'id': recipe['id']} for recipe in RECIPES if not (recipe['id'] in changes and changes[recipe['id']][1])]

    results = []
    for recipe in [*presets, *custom]:
        ingredients = []
        for ingredient in recipe["required"]:
            available = inventory.get(
                (ingredient["name"], ingredient["unit"]), 0
            )
            ingredients.append({
                **ingredient,
                "available": available,
                "enough": available >= ingredient["quantity"],
            })

        results.append({
            **recipe,
            "ingredients": ingredients,
            "ready": all(item["enough"] for item in ingredients),
            "favorite": recipe["id"] in favorites,
        })

    # 食材齐全的菜排在前面；同一组中喜欢的菜优先
    results.sort(key=lambda item: (not item["ready"], not item["favorite"]))
    return results


class FavoriteUpdate(BaseModel):
    favorite: bool


@app.put("/recipes/{recipe_id}/favorite")
def update_favorite(recipe_id: int, update: FavoriteUpdate):
    initialize_favorites()

    with closing(sqlite3.connect(DB_PATH)) as conn:
        if not (any(recipe['id'] == recipe_id for recipe in RECIPES) and not conn.execute('SELECT 1 FROM preset_recipe_changes WHERE id = ? AND deleted = 1', (recipe_id,)).fetchone()) and not (recipe_id < 0 and conn.execute('SELECT 1 FROM custom_recipes WHERE id = ?', (-recipe_id,)).fetchone()):
            raise HTTPException(status_code=404, detail='菜谱不存在')
        if update.favorite:
            conn.execute(
                "INSERT OR IGNORE INTO recipe_favorites (recipe_id) VALUES (?)",
                (recipe_id,),
            )
        else:
            conn.execute(
                "DELETE FROM recipe_favorites WHERE recipe_id = ?",
                (recipe_id,),
            )
        conn.commit()

    return {"recipe_id": recipe_id, "favorite": update.favorite}

class RecipeIngredient(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    quantity: float = Field(gt=0, le=1000000, allow_inf_nan=False)
    unit: Literal['个', '袋', '盒', '瓶', '克', '千克', '毫升', '升', '份', '根']

    @field_validator('name', mode='before')
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value

class CustomRecipe(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    required: list[RecipeIngredient] = Field(min_length=1, max_length=30)
    seasonings: list[str] = Field(default_factory=list, max_length=30)
    steps: list[str] = Field(min_length=1, max_length=30)
    image_data: str | None = Field(default=None, max_length=700000)

    @field_validator('image_data')
    @classmethod
    def validate_image(cls, value):
        if value is None:
            return None
        import base64
        import binascii
        allowed = {'data:image/jpeg;base64,': b'\xff\xd8\xff', 'data:image/png;base64,': b'\x89PNG\r\n\x1a\n'}
        for prefix, signature in allowed.items():
            if value.startswith(prefix):
                try:
                    raw = base64.b64decode(value[len(prefix):], validate=True)
                except (ValueError, binascii.Error):
                    raise ValueError('图片格式无效')
                if len(raw) > 500 * 1024 or not raw.startswith(signature):
                    raise ValueError('图片无效或超过500KB')
                return value
        raise ValueError('仅支持 JPEG 或 PNG 图片')

    @field_validator('name', mode='before')
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator('steps', 'seasonings')
    @classmethod
    def clean_lines(cls, values):
        if any(not x.strip() or len(x) > 200 for x in values):
            raise ValueError('每项内容须为1至200字')
        return [x.strip() for x in values]

@app.post('/recipes', status_code=201)
def add_recipe(recipe: CustomRecipe):
    initialize_favorites()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute('INSERT INTO custom_recipes (content) VALUES (?)', (json.dumps(recipe.model_dump(), ensure_ascii=False),))
        conn.commit()
        return {'id': -cursor.lastrowid}

@app.put('/recipes/{recipe_id}')
def edit_recipe(recipe_id: int, recipe: CustomRecipe):
    initialize_favorites()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        content = json.dumps(recipe.model_dump(), ensure_ascii=False)
        if recipe_id > 0 and any(r['id'] == recipe_id for r in RECIPES):
            if conn.execute('SELECT 1 FROM preset_recipe_changes WHERE id = ? AND deleted = 1', (recipe_id,)).fetchone():
                raise HTTPException(status_code=404, detail='菜谱不存在')
            conn.execute('INSERT INTO preset_recipe_changes (id, content, deleted) VALUES (?, ?, 0) ON CONFLICT(id) DO UPDATE SET content = excluded.content', (recipe_id, content))
        else:
            cursor = conn.execute('UPDATE custom_recipes SET content = ? WHERE id = ?', (content, -recipe_id if recipe_id < 0 else 0))
            if not cursor.rowcount:
                raise HTTPException(status_code=404, detail='菜谱不存在')
        conn.commit()
    return {'id': recipe_id}

@app.delete('/recipes/{recipe_id}')
def delete_recipe(recipe_id: int):
    initialize_favorites()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        if recipe_id > 0 and any(r['id'] == recipe_id for r in RECIPES):
            if conn.execute('SELECT 1 FROM preset_recipe_changes WHERE id = ? AND deleted = 1', (recipe_id,)).fetchone():
                raise HTTPException(status_code=404, detail='菜谱不存在')
            conn.execute('INSERT INTO preset_recipe_changes (id, deleted) VALUES (?, 1) ON CONFLICT(id) DO UPDATE SET deleted = 1', (recipe_id,))
        else:
            cursor = conn.execute('DELETE FROM custom_recipes WHERE id = ?', (-recipe_id if recipe_id < 0 else 0,))
            if not cursor.rowcount:
                raise HTTPException(status_code=404, detail='菜谱不存在')
        conn.execute('DELETE FROM recipe_favorites WHERE recipe_id = ?', (recipe_id,))
        conn.commit()
    return {'message': '删除成功'}

class ShoppingItem(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    category: Literal['蔬菜', '水果', '肉禽', '水产', '蛋奶', '主食', '调味品', '零食饮品', '其他']
    quantity: float = Field(gt=0, le=1000000, allow_inf_nan=False)
    unit: Literal[
        "个", "袋", "盒", "瓶", "克",
        "千克", "毫升", "升", "份", "根"
    ]

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value):
        return value.strip() if isinstance(value, str) else value


def initialize_shopping():
    initialize_database()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS shopping_items (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                quantity REAL NOT NULL,
                unit TEXT NOT NULL,
                purchased INTEGER NOT NULL DEFAULT 0
            )
        """)
        columns = {row[1] for row in conn.execute('PRAGMA table_info(shopping_items)')}
        if 'category' not in columns:
            conn.execute('ALTER TABLE shopping_items ADD COLUMN category TEXT')
        if 'stocked_in' not in columns:
            conn.execute('ALTER TABLE shopping_items ADD COLUMN stocked_in INTEGER NOT NULL DEFAULT 0')
        conn.commit()


@app.get("/shopping")
def list_shopping():
    initialize_shopping()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT * FROM shopping_items WHERE stocked_in = 0 ORDER BY id DESC"
        ).fetchall()
        return [dict(row) for row in rows]


@app.post("/shopping", status_code=201)
def add_shopping(item: ShoppingItem):
    initialize_shopping()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute(
            """
            INSERT INTO shopping_items (name, quantity, unit, category)
            VALUES (?, ?, ?, ?)
            """,
            (item.name, item.quantity, item.unit, item.category),
        )
        conn.commit()
        return {"id": cursor.lastrowid, **item.model_dump()}


@app.put('/shopping/{item_id}')
def edit_shopping(item_id: int, item: ShoppingItem):
    initialize_shopping()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute(
            'UPDATE shopping_items SET name = ?, quantity = ?, unit = ?, category = ? WHERE id = ? AND stocked_in = 0',
            (item.name, item.quantity, item.unit, item.category, item_id),
        )
        if not cursor.rowcount:
            raise HTTPException(status_code=404, detail='采购项不存在或已经入库')
        conn.commit()
        return {'id': item_id, **item.model_dump()}


class PurchasedUpdate(BaseModel):
    purchased: bool


@app.put("/shopping/{item_id}/purchased")
def set_purchased(item_id: int, update: PurchasedUpdate):
    initialize_shopping()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute(
            "UPDATE shopping_items SET purchased = ? WHERE id = ?",
            (int(update.purchased), item_id),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="采购项不存在")
        conn.commit()
        return {"id": item_id, "purchased": update.purchased}


@app.delete("/shopping/{item_id}")
def delete_shopping(item_id: int):
    initialize_shopping()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cursor = conn.execute(
            "DELETE FROM shopping_items WHERE id = ?", (item_id,)
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="采购项不存在")
        conn.commit()
        return {"message": "删除成功"}

class ShoppingStockIn(BaseModel):
    category: Literal[
        "蔬菜", "水果", "肉禽", "水产", "蛋奶",
        "主食", "调味品", "零食饮品", "其他"
    ] | None = None
    expiry_date: date | None = None


def ensure_stock_in_column():
    initialize_shopping()
    with closing(sqlite3.connect(DB_PATH)) as conn:
        columns = {
            row[1] for row in conn.execute(
                "PRAGMA table_info(shopping_items)"
            )
        }
        if "stocked_in" not in columns:
            conn.execute(
                "ALTER TABLE shopping_items "
                "ADD COLUMN stocked_in INTEGER NOT NULL DEFAULT 0"
            )
        conn.commit()


@app.post("/shopping/{item_id}/stock-in", status_code=201)
def stock_in_shopping(item_id: int, details: ShoppingStockIn):
    ensure_stock_in_column()

    with closing(sqlite3.connect(DB_PATH)) as conn:
        # 加锁并在同一事务内完成检查、入库和标记
        conn.execute("BEGIN IMMEDIATE")

        item = conn.execute(
            """
            SELECT name, quantity, unit, purchased, stocked_in, category
            FROM shopping_items WHERE id = ?
            """,
            (item_id,),
        ).fetchone()

        if item is None:
            raise HTTPException(status_code=404, detail="采购项不存在")

        name, quantity, unit, purchased, stocked_in, saved_category = item

        if stocked_in:
            raise HTTPException(status_code=409, detail="该采购项已经入库")

        category = saved_category or details.category
        if not category:
            raise HTTPException(status_code=400, detail="旧采购项请先选择分类")

        expiry = details.expiry_date.isoformat() if details.expiry_date else None

        cursor = conn.execute(
            """
            INSERT INTO foods (name, category, quantity, unit, expiry_date)
            VALUES (?, ?, ?, ?, ?)
            """,
            (name, category, quantity, unit, expiry),
        )

        conn.execute(
            "UPDATE shopping_items SET stocked_in = 1, purchased = 1 WHERE id = ?",
            (item_id,),
        )
        conn.commit()

        return {"message": "入库成功", "food_id": cursor.lastrowid}
