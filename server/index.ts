import { existsSync } from 'node:fs';
import { readConfig } from './config.ts';
import { createApp } from './app.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const cfg = readConfig(process.env);
createApp(cfg).listen(cfg.port, cfg.host, () => {
  const live = [cfg.llm.provider !== 'off' && (cfg.llm.model || cfg.llm.provider), cfg.speech.ttsModel && 'extra voices', cfg.speech.sttModel && 'speech recognition'].filter(Boolean);
  console.log(`\n  Korean is ready at http://${cfg.local ? 'localhost' : cfg.host}:${cfg.port}\n  ${live.length ? `Live: ${live.join(', ')}. Monthly limit $${cfg.budget}.` : 'No keys set, so everything runs from the course itself. See .env.example.'}`);
  if (!cfg.local && !cfg.accessCode && live.length) console.log('  Live features are off: this address is public, so set ACCESS_CODE first.');
  console.log('');
});
