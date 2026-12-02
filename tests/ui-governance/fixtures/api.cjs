const { createServer } = require('node:http');

const origin = new URL(process.argv[2]);
if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || !origin.port) {
  throw new Error('The UI governance fixture requires a loopback HTTP origin with an explicit port');
}

createServer((request, response) => {
  const { pathname } = new URL(request.url, origin);
  if (request.method === 'GET' && pathname === '/') {
    response.writeHead(204).end();
    return;
  }

  response.setHeader('Content-Type', 'application/json');
  if (request.method === 'GET' && pathname === '/api/events') {
    response.end(JSON.stringify({ data: { events: [] } }));
    return;
  }

  response.writeHead(404).end(JSON.stringify({ message: 'No UI governance fixture for this request' }));
}).listen(Number(origin.port), origin.hostname);
