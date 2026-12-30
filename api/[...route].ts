import type { IncomingMessage, ServerResponse } from 'node:http';
import { readConfig } from '../server/config.ts';
import { createHandler } from '../server/app.ts';

const handler = createHandler(readConfig());

export default async function (req: IncomingMessage, res: ServerResponse) {
  await handler(req, res);
}
