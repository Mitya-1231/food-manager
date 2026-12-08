# 第一版预置菜谱
# required 为需要检查库存的材料
# seasonings 为默认具备、不检查库存的基础调味品

RECIPES = [
    {
        "id": 1,
        "name": "番茄炒蛋",
        "required": [
            {"name": "番茄", "quantity": 2, "unit": "个"},
            {"name": "鸡蛋", "quantity": 2, "unit": "个"},
        ],
        "seasonings": ["油", "盐"],
        "steps": [
            "番茄洗净切块，鸡蛋打散。",
            "锅中放油，炒熟鸡蛋后盛出。",
            "翻炒番茄，加入鸡蛋和盐，炒匀即可。",
        ],
    },
    {
        "id": 2,
        "name": "青椒土豆丝",
        "required": [
            {"name": "青椒", "quantity": 1, "unit": "个"},
            {"name": "土豆", "quantity": 1, "unit": "个"},
        ],
        "seasonings": ["油", "盐", "醋"],
        "steps": [
            "土豆和青椒洗净切丝。",
            "锅中放油，先翻炒土豆丝，再加入青椒。",
            "加入盐和适量醋，炒熟即可。",
        ],
    },
    {
        "id": 3,
        "name": "黄瓜炒鸡蛋",
        "required": [
            {"name": "黄瓜", "quantity": 1, "unit": "根"},
            {"name": "鸡蛋", "quantity": 2, "unit": "个"},
        ],
        "seasonings": ["油", "盐"],
        "steps": [
            "黄瓜洗净切片，鸡蛋打散。",
            "锅中放油，炒熟鸡蛋后盛出。",
            "翻炒黄瓜，加入鸡蛋和盐，炒匀即可。",
        ],
    },
]