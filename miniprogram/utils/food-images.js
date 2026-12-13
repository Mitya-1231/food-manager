const recipeImages = {
  '番茄炒蛋': '/assets/food-photos/tomato-egg.jpg',
  '清炒小白菜': '/assets/food-photos/greens-new.jpg',
  '炒青菜': '/assets/food-photos/stir-fried-greens.jpg',
  '蒸鸡蛋羹': '/assets/food-photos/steamed-egg.jpg',
  '青椒炒鸡蛋': '/assets/food-photos/pepper-egg.jpg',
  '胡萝卜炒鸡蛋': '/assets/food-photos/carrot-egg.jpg',
  '番茄豆腐汤': '/assets/food-photos/tomato-tofu-soup.jpg',
  '青椒土豆丝': '/assets/food-photos/pepper-potato.jpg',
  '黄瓜炒鸡蛋': '/assets/food-photos/cucumber-egg.jpg'
}
const ingredientImages = {
  '鸡蛋': '/assets/food-photos/eggs.jpg',
  '番茄': '/assets/food-photos/tomato.jpg',
  '西红柿': '/assets/food-photos/tomato.jpg',
  '黄瓜': '/assets/food-photos/cucumber.jpg',
  '青椒': '/assets/food-photos/pepper.jpg',
  '胡萝卜': '/assets/food-photos/carrot.jpg',
  '土豆': '/assets/food-photos/potato.jpg',
  '小白菜': '/assets/food-photos/bokchoy.jpg',
  '青菜': '/assets/food-photos/bokchoy.jpg',
  '白菜': '/assets/food-photos/napa-cabbage.jpg',
  '大白菜': '/assets/food-photos/napa-cabbage.jpg',
  '豆腐': '/assets/food-photos/tofu.jpg'
}
module.exports = { recipeImage: name => recipeImages[name] || '', ingredientImage: name => ingredientImages[name] || '' }
