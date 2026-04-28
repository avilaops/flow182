import pg from 'pg';
const c = new pg.Client({ connectionString: 'postgresql://flow182:flow182_dev@127.0.0.1:5432/flow182' });
await c.connect();
const r = await c.query(`
  SELECT p.id, p.name, p.slug, p.status,
         (SELECT length(content) FROM project_files WHERE project_id=p.id AND path='index.html' LIMIT 1) AS html_len,
         (SELECT count(*) FROM chat_messages WHERE project_id=p.id) AS msgs
  FROM projects p
  WHERE p.user_id=33
  ORDER BY p.id DESC LIMIT 8`);
console.table(r.rows);
await c.end();
