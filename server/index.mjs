import { createServer } from 'node:http';
import { marketPricesMiddleware } from './market-prices.mjs';

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '127.0.0.1';
createServer((request, response) => {
  marketPricesMiddleware(request, response, () => {
    response.writeHead(404).end();
  }).catch(error => {
    console.error('Prices API:', error.message);
    response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }).end('{"error":"internal_error"}');
  });
}).listen(port, host, () => console.log(`Prices API listening at http://${host}:${port}/api/prices`));
