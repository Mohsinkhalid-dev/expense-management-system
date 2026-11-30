/**
 * Deletes one calendar month of data from every module, with a JSON backup first.
 *
 *   node scripts/purge-month.mjs                      # dry run: counts only, touches nothing
 *   node scripts/purge-month.mjs --backup             # dry run + write the backup file
 *   node scripts/purge-month.mjs --backup --apply     # back up, then delete (one transaction)
 *
 * Options: --year=2026 --month=11 --out=<dir> --env=.env.local
 *
 * Order matters: bills, card payments, installments, committee payments and savings
 * contributions all reference their paid transaction with ON DELETE RESTRICT, so the module
 * rows go first and `transactions` last. A transaction dated in the month but still referenced
 * by a row from another month (a December bill paid in November) is skipped, not force-deleted.
 *
 * `loans.remaining_balance` and `credit_cards.outstanding_balance` are caches the app keeps in
 * sync inside its own write transactions; both are recomputed here after the delete.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const YEAR = Number(opt("year", "2026"));
const MONTH = Number(opt("month", "11"));
const APPLY = flag("apply");
const BACKUP = flag("backup") || APPLY;
const OUT_DIR = opt("out", "backups");
const ENV_FILE = opt("env", ".env.local");

if (!Number.isInteger(YEAR) || YEAR < 2000 || YEAR > 2100 || !Number.isInteger(MONTH) || MONTH < 1 || MONTH > 12) {
  console.error("--year must be a 4-digit year and --month must be 1-12");
  process.exit(1);
}

const from = `${YEAR}-${String(MONTH).padStart(2, "0")}-01`;
const to = new Date(Date.UTC(YEAR, MONTH, 0)).toISOString().slice(0, 10);

function loadEnv(file) {
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .filter((l) => l.trim() && !l.trimStart().startsWith("#"))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
      }),
  );
}

/**
 * Month-scoped tables: the predicate that selects this month, and its parameters.
 * Period tables are keyed on (period_year, period_month); the rest on a date column.
 */
const PERIOD = [YEAR, MONTH];
const RANGE = [from, to];
const TABLES = [
  ["bills", "period_year = $1 and period_month = $2", PERIOD],
  ["credit_card_statements", "period_year = $1 and period_month = $2", PERIOD],
  ["credit_card_payments", "payment_date between $1 and $2", RANGE],
  ["loan_installments", "due_date between $1 and $2", RANGE],
  ["committee_payments", "period_year = $1 and period_month = $2", PERIOD],
  ["savings_contributions", "date between $1 and $2", RANGE],
];

/** The five tables that hold a transaction_id, with the predicate for rows OUTSIDE this month. */
const OTHER_MONTH = [
  ["bills", `not (period_year = ${YEAR} and period_month = ${MONTH})`],
  ["credit_card_payments", `payment_date not between '${from}' and '${to}'`],
  ["loan_installments", `due_date not between '${from}' and '${to}'`],
  ["committee_payments", `not (period_year = ${YEAR} and period_month = ${MONTH})`],
  ["savings_contributions", `date not between '${from}' and '${to}'`],
];

const env = loadEnv(ENV_FILE);
const url = env.DIRECT_URL || env.DATABASE_URL;
if (!url) {
  console.error(`No DIRECT_URL or DATABASE_URL in ${ENV_FILE}`);
  process.exit(1);
}

const host = new URL(url).hostname;
const isLocal = host === "localhost" || host === "127.0.0.1";
const client = new pg.Client({ connectionString: url, ssl: isLocal ? false : { rejectUnauthorized: false } });
await client.connect();

console.log(`target : ${new URL(url).host}`);
console.log(`period : ${from} .. ${to}`);
console.log(`mode   : ${APPLY ? "APPLY — rows will be deleted" : "dry run — no writes"}\n`);

const backup = { period: { from, to }, takenAt: new Date().toISOString(), tables: {} };

for (const [table, where, params] of TABLES) {
  const { rows } = await client.query(`select * from ${table} where ${where}`, params);
  backup.tables[table] = rows;
  console.log(`${table.padEnd(24)} ${rows.length}`);
}

const stillReferenced = OTHER_MONTH.map(
  ([t, where]) => `select transaction_id from ${t} where transaction_id is not null and ${where}`,
).join(" union all ");

const { rows: txAll } = await client.query(`select * from transactions where date between $1 and $2`, RANGE);
const { rows: txKeep } = await client.query(
  `select id from transactions where date between $1 and $2 and id in (${stillReferenced})`,
  RANGE,
);
const keepIds = new Set(txKeep.map((r) => r.id));
const txDelete = txAll.filter((r) => !keepIds.has(r.id));
backup.tables.transactions = txDelete;

console.log(`${"transactions".padEnd(24)} ${txDelete.length}`);
if (txKeep.length) console.log(`${"".padEnd(24)} (${txKeep.length} kept — still linked from another month)`);
console.log(`\ntotal rows: ${Object.values(backup.tables).reduce((n, r) => n + r.length, 0)}`);

if (BACKUP) {
  mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `purge-${YEAR}-${String(MONTH).padStart(2, "0")}-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify(backup, null, 2));
  console.log(`\nbackup written: ${file}`);
}

if (!APPLY) {
  console.log("\nDry run — nothing was deleted. Re-run with --backup --apply to delete.");
  await client.end();
  process.exit(0);
}

const affectedLoans = [...new Set(backup.tables.loan_installments.map((r) => r.loan_id))];
const affectedCards = [
  ...new Set([
    ...backup.tables.credit_card_statements.map((r) => r.card_id),
    ...backup.tables.credit_card_payments.map((r) => r.card_id),
  ]),
];

try {
  await client.query("begin");

  for (const [table, where, params] of TABLES) {
    const res = await client.query(`delete from ${table} where ${where}`, params);
    console.log(`deleted ${String(res.rowCount).padStart(5)} from ${table}`);
  }

  if (txDelete.length) {
    const res = await client.query(`delete from transactions where id = any($1::uuid[])`, [txDelete.map((r) => r.id)]);
    console.log(`deleted ${String(res.rowCount).padStart(5)} from transactions`);
  }

  if (affectedLoans.length) {
    await client.query(
      `update loans l
          set remaining_balance = greatest(0, round((l.total_payable - coalesce(s.paid_total, 0))::numeric, 2)),
              status = case
                when greatest(0, round((l.total_payable - coalesce(s.paid_total, 0))::numeric, 2)) = 0 then 'closed'
                when l.loan_type <> 'personal' and coalesce(s.unpaid_count, 0) = 0 then 'closed'
                else 'active' end
         from (select i.loan_id,
                      coalesce(sum(i.paid_amount) filter (where i.status = 'paid'), 0) as paid_total,
                      count(*) filter (where i.status = 'unpaid') as unpaid_count
                 from loan_installments i group by i.loan_id) s
        where s.loan_id = l.id and l.id = any($1::uuid[])`,
      [affectedLoans],
    );
    // A loan whose entire schedule sat in this month has no rows left to join against.
    await client.query(
      `update loans l set remaining_balance = l.total_payable, status = 'active'
        where l.id = any($1::uuid[])
          and not exists (select 1 from loan_installments i where i.loan_id = l.id)`,
      [affectedLoans],
    );
    console.log(`recomputed remaining_balance on ${affectedLoans.length} loan(s)`);
  }

  if (affectedCards.length) {
    // Outstanding = the newest surviving statement's total due, less its non-market payments
    // (a market-agent payment never lowered the balance), or 0 when no statement is left.
    await client.query(
      `update credit_cards c
          set outstanding_balance = coalesce((
            select greatest(0, round((s.total_due - coalesce((
                     select sum(p.amount) from credit_card_payments p
                      where p.statement_id = s.id and p.method <> 'market'), 0))::numeric, 2))
              from credit_card_statements s
             where s.card_id = c.id
             order by s.period_year desc, s.period_month desc
             limit 1), 0)
        where c.id = any($1::uuid[])`,
      [affectedCards],
    );
    console.log(`recomputed outstanding_balance on ${affectedCards.length} card(s)`);
  }

  await client.query("commit");
  console.log("\ncommitted.");
} catch (e) {
  await client.query("rollback");
  console.error("\nrolled back — nothing was deleted.");
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
