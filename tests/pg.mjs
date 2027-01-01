import { PGlite } from '@electric-sql/pglite'; import fs from 'fs';
export async function banco(){
  const db=new PGlite();
  await db.exec(`create schema auth; create role anon; create role authenticated;
  create table auth.users(id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;
  grant usage on schema auth, public to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
  create publication supabase_realtime;`);
  const sql=fs.readFileSync(new URL('../database/schema.sql', import.meta.url),'utf8');
  await db.exec(sql); await db.exec(sql);
  return db;
}
