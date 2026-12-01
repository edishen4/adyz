// РЕДАКТИРУЕМЫЙ ТУТОРИАЛ ПО FATSECRET
// Что менять:
//  - title / intro — заголовок и вступительный текст;
//  - steps[].title / steps[].text — текст каждого шага;
//  - steps[].image — путь к вашему скриншоту в public/images/fatsecret/.
// Просто замените файлы screenshot-1.png ... screenshot-4.png своими изображениями —
// код менять не нужно.

export const FATSECRET_GUIDE = {
  title: 'Как записывать еду в FatSecret',
  intro: 'Здесь будет ваша инструкция: как добавлять продукты, искать их в базе и указывать вес порции. Текст и скриншоты можно заменить в src/data/fatsecretGuide.js и public/images/fatsecret/.',
  steps: [
    {
      id: 1,
      title: 'Шаг 1. Установите приложение',
      text: 'Скачайте FatSecret, создайте профиль и укажите свой текущий вес и цель. ',
      image: '/images/fatsecret-img/screenshot-1.jpeg',
    },
    {
      id: 2,
      title: 'Шаг 2. Найдите продукт',
      text: 'Выбираем прием пищи (завтрак, обед, ужин), нажимаем «+» и ищем его в базе FatSecret. (ВАЖНО: Считаем продукты в сыром и в сухом виде)',
      image: '/images/fatsecret-img/screenshot-2.jpeg',
    },
    {
      id: 3,
      title: 'Шаг 3. Укажите вес порции',
      text: 'Взвесьте порцию и укажите точное количество граммов. Так расчёт БЖУ будет точнее.',
      image: '/images/fatsecret-img/screenshot-3.jpeg',
    },
    {
      id: 4,
      title: 'Шаг 4. Проверьте итог за день',
      text: 'В конце дня посмотрите сумму калорий и БЖУ.',
      image: '/images/fatsecret-img/screenshot-4.jpeg',
    },
  ],
}
