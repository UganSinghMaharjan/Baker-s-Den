import app, { initServerApp } from '../server/server.js';

export default async function handler(req, res) {
  await initServerApp();
  return app(req, res);
}
