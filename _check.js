const{Pool}=require('pg');
const p=new Pool({connectionString:'postgresql://flow182:flow182_dev@127.0.0.1:5432/flow182'});
p.query("SELECT tablename, tableowner FROM pg_tables WHERE tablename IN ('integrations','integration_events','users')").then(r=>{console.log(r.rows);p.end();}).catch(e=>{console.error(e.message);process.exit(1);});
