/* HappyHolidays — локальная конфигурация сборки.
   Здесь нет и не должно быть ключей: ключ DeepSeek живёт в переменной окружения
   DEEPSEEK_API_KEY на Netlify (serverless-функция netlify/functions/chat.js).

   aiProxyUrl — адрес ИИ-сервера:
     ''                                       — искать api/chat на том же домене
                                                (работает само на Netlify);
     'https://<ваш-сайт>.netlify.app/api/chat' — использовать Netlify-функцию
                                                со статической GitHub Pages.
   Функция отдаёт CORS, поэтому GitHub Pages может обращаться к ней напрямую. */
window.HH_CONFIG = {
  aiProxyUrl: 'https://happyholidays-leonid4d.netlify.app/api/chat',
  trackUrl: 'https://happyholidays-leonid4d.netlify.app/api/track'
};
