import { createServer as createHttpServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { connect, defaultSeedFile } from './config/connect.mjs';
import { StoreError } from './models/store-error.mjs';
import { dispatchApi } from './routes/index.mjs';

const serverDirectory = fileURLToPath(new URL('.', import.meta.url));
const projectDirectory = resolve(serverDirectory, '..');
const defaultDataFile = join(serverDirectory, 'database', 'store.sqlite');
const staticDirectory = join(projectDirectory, 'dist', 'angular-sales-manager', 'browser');

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

function sendJson(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

async function serveStatic(pathname, response) {
  const decoded = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  let file = resolve(staticDirectory, decoded.replace(/^[/\\]+/, ''));
  const relativePath = relative(staticDirectory, file);
  if (relativePath === '..' || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
    return false;
  }
  try {
    if (!(await stat(file)).isFile()) return false;
  } catch {
    file = join(staticDirectory, 'index.html');
    try {
      await stat(file);
    } catch {
      return false;
    }
  }
  const content = await readFile(file);
  response.writeHead(200, {
    'Content-Type': mimeTypes[extname(file)] ?? 'application/octet-stream',
  });
  response.end(content);
  return true;
}

export function createSalesServer({
  dataFile = process.env.SQLITE_DB_PATH || defaultDataFile,
  seedFile = defaultSeedFile,
  legacyFile,
} = {}) {
  const db = connect(dataFile, { seedFile, legacyFile });
  const server = createHttpServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', 'http://localhost:4200');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    if (request.method === 'OPTIONS') {
      response.writeHead(204);
      response.end();
      return;
    }

    try {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        const { status, data } = await dispatchApi(request, pathname, { db, seedFile });
        sendJson(response, status, data);
      } else if (request.method !== 'GET' || !(await serveStatic(pathname, response))) {
        sendJson(response, 404, { error: 'Frontend chưa được build. Chạy npm run build trước.' });
      }
    } catch (error) {
      if (error instanceof URIError) {
        sendJson(response, 400, { error: 'Đường dẫn không hợp lệ.' });
        return;
      }
      const status = error instanceof StoreError ? error.status : 500;
      if (status === 500) console.error(error);
      sendJson(response, status, {
        error: status === 500 ? 'Lỗi máy chủ nội bộ.' : error.message,
      });
    }
  });
  server.once('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3000);
  const server = createSalesServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`StoreFlow Node API đang chạy tại http://localhost:${port}`);
  });
}
