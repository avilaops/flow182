module.exports = {
  apps: [
    {
      name: 'flow182',
      script: 'server.js',
      cwd: '/opt/flow182/current',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/opt/flow182/shared/.env',
      max_memory_restart: '512M',
      out_file: '/var/log/flow182/out.log',
      error_file: '/var/log/flow182/err.log',
      merge_logs: true,
      time: true,
    },
  ],
};
