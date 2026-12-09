import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';
import pg from 'pg';
import * as pageCountSql from '../../lib/admin/scan-page-count-sql';
import * as sort from './admin-users-sort';
import * as workspaceUsageWindow from './admin-workspace-usage-window';

const repository = readFileSync('apps/web/server/admin/repository.ts', 'utf8');
const databaseUrl = process.env.ADMIN_PERFORMANCE_TEST_DATABASE_URL;

async function loadRepository(db: pg.Client) {
  const { code } = await transform(repository, { loader: 'ts', format: 'cjs' });
  const query = (sql: string, values: unknown[]) => db.query(sql.replaceAll('promotion_active(', 'pg_temp.promotion_active('), values);
  const fixtures: Record<string, unknown> = {
    '@website-signal-risk-scanner/db': {
      query,
      queryOne: async (sql: string, values: unknown[]) => (await query(sql, values)).rows[0] ?? null
    },
    '../../lib/admin/scan-page-count-sql': pageCountSql,
    './admin-users-sort': sort,
    './admin-workspace-usage-window': workspaceUsageWindow,
    './admin-no-go': { adminNoGoSql: () => '' }
  };
  const module = { exports: {} };
  runInNewContext(code, { module, require: (name: string) => fixtures[name] ?? {} });
  return module.exports as typeof import('./repository');
}

async function connect() {
  assert.ok(['localhost','127.0.0.1'].includes(new URL(databaseUrl!).hostname));
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  return db;
}

test('Users preserves submitted/claimed/request counts and sorting with grouped history', { skip: !databaseUrl }, async () => {
  const db = await connect();
  try {
    await db.query(`create temp table users(id uuid, email text, full_name text, auth_provider text, created_at timestamptz, updated_at timestamptz);
      create temp table organization_members(user_id uuid, organization_id uuid, role text, created_at timestamptz);
      create temp table organizations(id uuid, name text, slug text, plan text, plan_status text, marketplace_browser boolean, scan_usage_reset_anchor date, scan_usage_transition_start date, manual_rescan_limit_override integer);
      create temp table promotion_applications(id uuid, organization_id uuid, activated_at timestamptz, entitlement_end timestamptz);
      create function pg_temp.promotion_active(uuid, timestamptz) returns boolean language sql as $$ select false $$;
      create temp table better_auth_users(id text, email text);
      create temp table better_auth_sessions(user_id text, created_at timestamptz);
      create temp table mcp_oauth_clients(client_id text, client_name text);
      create temp table mcp_oauth_refresh_tokens(owner_user_id text, client_id text, revoked_at timestamptz, expires_at timestamptz, created_at timestamptz, last_used_at timestamptz);
      create temp table scans(domain_id uuid, submitted_by_user_id uuid, claimed_by_user_id uuid, created_at timestamptz, completed_at timestamptz, id uuid default gen_random_uuid(), organization_id uuid, pages_scanned integer);
      create temp table full_site_crawls(scan_id uuid);
      create temp table full_site_pages(scan_id uuid, status text);
      create temp table scan_requests(requested_by jsonb, requested_at timestamptz);
      create temp table pulse_requests(requested_by jsonb, requested_at timestamptz);
      create temp table product_analytics_events(event_id text, user_id uuid, occurred_at timestamptz, event_name text, feature text, outcome text);
      insert into users select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, chr(96+n)||'@example.test',null,'password',now(),now() from generate_series(1,4) n;
      insert into organizations values ('10000000-0000-4000-8000-000000000000','Fixture','fixture','individual','active',false,'2026-09-10','2026-08-01');
      insert into organization_members select users.id, organizations.id, 'member', now() from users cross join organizations where email <> 'd@example.test';
      insert into scans(domain_id,submitted_by_user_id,claimed_by_user_id,created_at,completed_at,organization_id,pages_scanned)
      select id,id,id,'2026-09-01','2026-09-01','10000000-0000-4000-8000-000000000000',9 from users where email='a@example.test';
      insert into scans(domain_id,submitted_by_user_id,claimed_by_user_id,created_at,completed_at,organization_id,pages_scanned)
      select b.id,a.id,b.id,'2026-09-11',null,'10000000-0000-4000-8000-000000000000',1 from users a,users b where a.email='a@example.test' and b.email='b@example.test';
      insert into scans(domain_id,claimed_by_user_id,created_at,completed_at,pages_scanned)
      select id,id,'2026-09-03','2026-09-03',8 from users where email='a@example.test';
      with crawl as (
        insert into scans(domain_id,submitted_by_user_id,created_at,completed_at,organization_id,pages_scanned)
        select id,id,'2026-09-12','2026-09-12','10000000-0000-4000-8000-000000000000',1 from users where email='b@example.test' returning id
      ) insert into full_site_crawls select id from crawl;
      insert into full_site_pages select scan_id,status from full_site_crawls cross join (values ('completed'),('partial'),('failed')) as captures(status);
      insert into scan_requests select jsonb_build_object('userId',id),'2026-09-04' from users where email='a@example.test';
      insert into pulse_requests select jsonb_build_object('userId',id),'2026-09-05' from users where email='a@example.test';
      insert into product_analytics_events select 'event-a',id,'2026-09-07','mcp_tools_listed','mcp:claude','success' from users where email='a@example.test';
      insert into better_auth_users values ('login-a','a@example.test');
      insert into better_auth_sessions values ('login-a','2026-09-06');`);
    const { loadAdminUsersPageData } = await loadRepository(db);
    const now = new Date('2026-09-15T12:00:00.000Z');
    for (const sortKey of ['user','activity','lastLogin','lastScan','access','assign','plan','userPagesSinceReset','userPagesAllTime'] as const) {
      for (const direction of ['asc','desc'] as const) {
        const { users: rows } = await loadAdminUsersPageData(10, 0, sortKey, direction, now);
        assert.equal(rows.length,4);
        const a = rows.find(row => row.email==='a@example.test')!;
        assert.equal(a.total_scans,2); assert.equal(a.completed_scans,1); assert.equal(a.domain_count,2);
        assert.equal(a.associated_scan_count,3, 'self-claimed submitted scans count once');
        assert.equal(a.scan_request_count,2, 'logical scan and API requests both count');
        assert.equal(rows.find(row=>row.email==='b@example.test')?.associated_scan_count,2);
        assert.equal(rows.find(row=>row.email==='c@example.test')?.total_scans,0);
        if (sortKey==='lastLogin') assert.equal(rows[0]?.email,'a@example.test', 'null login dates remain last in either direction');
        if (sortKey === 'userPagesSinceReset') {
          const order = rows.map(row => row.email[0]).join('');
          assert.equal(order, direction === 'desc' ? 'bacd' : 'cabd');
          assert.equal(a.user_pages_since_reset, '1');
          assert.equal(rows.find(row => row.email === 'd@example.test')?.user_pages_since_reset, null);
        }
        if (sortKey === 'userPagesAllTime') {
          const order = rows.map(row => row.email[0]).join('');
          assert.equal(order, direction === 'desc' ? 'abcd' : 'cdba');
          assert.equal(a.user_pages_all_time, '10');
          assert.equal(rows.find(row => row.email === 'b@example.test')?.user_pages_all_time, '2');
        }
        const { users: firstPage } = await loadAdminUsersPageData(1, 0, sortKey, direction, now);
        const { users: secondPage } = await loadAdminUsersPageData(1, 1, sortKey, direction, now);
        assert.equal(firstPage[0]?.id, rows[0]?.id, 'the highest or lowest result is on the first page');
        assert.equal(secondPage[0]?.id, rows[1]?.id, 'pagination follows the global sort');
      }
    }
  } finally { await db.end(); }
});

test('per-user page count sorts default to descending and keep stable, nulls-last order', () => {
  for (const [key, column] of [['userPagesSinceReset', 'user_pages_since_reset'], ['userPagesAllTime', 'user_pages_all_time']] as const) {
    assert.equal(sort.normalizeAdminUsersSortKey(key), key);
    assert.equal(sort.defaultAdminUsersSortDirection(key), 'desc');
    assert.equal(sort.getAdminUsersOrderBy(key, 'asc'), `${column} asc nulls last, selected_users.email asc, selected_users.id asc`);
  }
});


test('admin read paths rely on the existing scan-request migration rather than runtime DDL', () => {
  assert.doesNotMatch(repository, /ensureScanRequestLogTable/);
  const migration=readFileSync('packages/db/migrations/0105_scan_requests.sql','utf8');
  assert.match(migration, /create table if not exists public\.scan_requests/);
  assert.match(repository, /recent_users as materialized/);
});


test('admin navigation does not prefetch expensive background telemetry pages', () => {
  const layout=readFileSync('apps/web/app/app/admin/layout.tsx','utf8');
  assert.match(layout, /prefetch=\{false\}/);
  assert.doesNotMatch(layout, /prefetch=\{item\.href/);
});
