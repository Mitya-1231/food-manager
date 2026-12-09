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
    {
        "id": 4,
        "name": "清炒小白菜",
        "required": [{"name": "小白菜", "quantity": 300, "unit": "克"}],
        "seasonings": ["油", "盐"],
        "steps": ["小白菜洗净并沥干，切成适口的段。", "锅中放油，加小白菜翻炒至熟。", "加入适量盐，炒匀后盛出。"],
    },
    {
        "id": 5,
        "name": "蒸鸡蛋羹",
        "required": [{"name": "鸡蛋", "quantity": 2, "unit": "个"}],
        "seasonings": ["盐", "酱油"],
        "steps": ["鸡蛋打散，加入适量温水和少许盐，轻轻搅匀。", "将蛋液放入蒸锅，蒸至完全凝固。", "按口味加入少许酱油。"],
    },
    {
        "id": 6,
        "name": "青椒炒鸡蛋",
        "required": [{"name": "青椒", "quantity": 1, "unit": "个"}, {"name": "鸡蛋", "quantity": 2, "unit": "个"}],
        "seasonings": ["油", "盐"],
        "steps": ["青椒洗净切块，鸡蛋打散。", "锅中放油，将鸡蛋炒至凝固后盛出。", "将青椒炒熟，加入鸡蛋和盐，炒匀。"],
    },
    {
        "id": 7,
        "name": "番茄豆腐汤",
        "required": [{"name": "番茄", "quantity": 1, "unit": "个"}, {"name": "豆腐", "quantity": 200, "unit": "克"}],
        "seasonings": ["油", "盐"],
        "steps": ["番茄洗净切块，豆腐切成小块。", "锅中放少许油翻炒番茄，加入适量水煮沸。", "放入豆腐煮熟，加入盐调味。"],
    },
    {
        "id": 8,
        "name": "胡萝卜炒鸡蛋",
        "required": [{"name": "胡萝卜", "quantity": 1, "unit": "根"}, {"name": "鸡蛋", "quantity": 2, "unit": "个"}],
        "seasonings": ["油", "盐"],
        "steps": ["胡萝卜洗净切薄片，鸡蛋打散。", "锅中放油炒熟鸡蛋后盛出。", "翻炒胡萝卜至熟，加入鸡蛋和盐炒匀。"],
    },
]
