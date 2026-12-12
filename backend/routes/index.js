// Собирает REST-маршруты сообщений и файлов в один роутер.
const Router = require('koa-router');
const messages = require('./messages');
const files = require('./files');

const router = new Router();

router.use(messages.routes(), messages.allowedMethods());
router.use(files.routes(), files.allowedMethods());

module.exports = router;
