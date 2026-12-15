const { recipeImage } = require('./food-images')

function recipeCard(recipe) {
  const { id, name, favorite, ready, image_data } = recipe
  return {
    id, name, favorite, ready,
    hasPhoto: Boolean(image_data),
    image: image_data ? '' : recipeImage(name)
  }
}

// 将上传照片与列表字段分开发送，避免多张 Base64 图片挤在一次 setData 中。
function showRecipeCards(page, field, recipes) {
  const cards = recipes.map(recipeCard)
  page.setData({ [field]: cards })
  recipes.forEach((recipe, index) => {
    if (recipe.image_data) {
      page.setData({ [field + '[' + index + '].image']: recipe.image_data })
    }
  })
}

module.exports = { recipeCard, showRecipeCards }
