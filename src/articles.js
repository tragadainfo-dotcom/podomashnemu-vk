// Материал открывается внутри приложения, если у поста в data.json стоит отметка `article: true`
// (её ставит публикация статьи из админки). Текст отдаёт облачная функция (адрес — DATA_API_URL в config.js).
export const hasArticle = (post) => !!post.article;
