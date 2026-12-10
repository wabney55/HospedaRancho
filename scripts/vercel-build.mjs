import { spawnSync } from "node:child_process";

function run(script, env = process.env) {
  const packageManagerCli = process.env.npm_execpath;
  if (!packageManagerCli) {
    console.error("Execute este script pelo comando de build do gerenciador de pacotes.");
    process.exit(1);
  }

  const result = spawnSync(process.execPath, [packageManagerCli, "run", script], {
    stdio: "inherit",
    env,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DATABASE_URL) {
    console.error("Configure DATABASE_URL no ambiente de produção antes do deploy.");
    process.exit(1);
  }
  if (!process.env.SUPER_ADMIN_PASSWORD) {
    console.error("Configure SUPER_ADMIN_PASSWORD antes do primeiro deploy de produção.");
    process.exit(1);
  }

  const migrationEnvironment = {
    ...process.env,
    DIRECT_URL: process.env.DIRECT_URL || process.env.DATABASE_URL,
  };

  run("db:migrate", migrationEnvironment);
  run("db:seed", migrationEnvironment);
}

run("build:app");
