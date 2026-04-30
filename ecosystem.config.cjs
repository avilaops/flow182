// Load env vars from shared file (PM2's env_file is unreliable across versions)
const fs = require('fs');
const envPath = '/opt/root/avilaops/flow182/shared/.env';
const env = {};
try {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
} catch (e) {
  console.error('env load failed:', e.message);
}

module.exports = {
  apps: [
    {
      name: 'flow182',
      script: 'server.js',
      cwd: '/opt/root/avilaops/flow182/current',
      instances: 1,
      exec_mode: 'fork',
      env,
      max_memory_restart: '512M',
      out_file: '/var/log/flow182/out.log',
      error_file: '/var/log/flow182/err.log',
      merge_logs: true,
      time: true,
    },
  ],
};
