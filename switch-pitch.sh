#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$ROOT_DIR/db/docker-compose.yml"
ENV_FILE="$ROOT_DIR/api/.env"
ENV_EXAMPLE="$ROOT_DIR/api/.env.example"
CONTAINER_NAME="adama_hotel_db"
PG_USER="adama"

usage() {
  cat <<'EOF'
Usage:
  ./switch-pitch.sh main
  ./switch-pitch.sh <hotel-slug> [--new]

Examples:
  ./switch-pitch.sh main
  ./switch-pitch.sh melka-adama
  ./switch-pitch.sh dembel-view
  ./switch-pitch.sh robi-hotel --new
EOF
}

TARGET_RAW=""
CREATE_NEW=false

for arg in "$@"; do
  case "$arg" in
    --new|-n)
      CREATE_NEW=true
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    -*)
      echo "Error: Unknown option '$arg'" >&2
      usage
      exit 1
      ;;
    *)
      if [[ -n "$TARGET_RAW" ]]; then
        echo "Error: Unexpected extra argument '$arg'" >&2
        usage
        exit 1
      fi
      TARGET_RAW="$arg"
      ;;
  esac
done

if [[ -z "$TARGET_RAW" ]]; then
  usage
  exit 1
fi

if [[ "$TARGET_RAW" == "main" ]]; then
  if [[ "$CREATE_NEW" == true ]]; then
    echo "Error: --new cannot be used with 'main'." >&2
    exit 1
  fi
  BRANCH_NAME="main"
  TARGET_DB="hms_main"
  TARGET_FOLDER="hms/default"
else
  SLUG="${TARGET_RAW#pitch/}"
  SLUG="$(echo "$SLUG" | tr '[:upper:]' '[:lower:]')"
  if [[ ! "$SLUG" =~ ^[a-z0-9][a-z0-9-]*$ ]]; then
    echo "Error: Hotel slug '$TARGET_RAW' must match lowercase letters, numbers, and hyphens (e.g. 'robi-hotel')." >&2
    exit 1
  fi
  BRANCH_NAME="pitch/${SLUG}"
  TARGET_DB="hms_${SLUG//-/_}"
  TARGET_FOLDER="hms/${SLUG}"
fi

CURRENT_BRANCH="$(git -C "$ROOT_DIR" branch --show-current)"
if [[ "$CURRENT_BRANCH" != "$BRANCH_NAME" ]]; then
  if [[ -n "$(git -C "$ROOT_DIR" status --porcelain)" ]]; then
    echo "Error: Uncommitted changes detected on '$CURRENT_BRANCH'. Please commit or stash before switching to '$BRANCH_NAME'." >&2
    exit 1
  fi
fi

# 1. Switch or create Git branch
if [[ "$BRANCH_NAME" == "main" ]]; then
  if [[ "$CURRENT_BRANCH" != "main" ]]; then
    git -C "$ROOT_DIR" checkout main
  fi
elif [[ "$CREATE_NEW" == true ]]; then
  if git -C "$ROOT_DIR" show-ref --verify --quiet "refs/heads/$BRANCH_NAME"; then
    echo "Error: Branch '$BRANCH_NAME' already exists. Run './switch-pitch.sh $SLUG' without --new." >&2
    exit 1
  fi
  git -C "$ROOT_DIR" checkout -b "$BRANCH_NAME" main
else
  if ! git -C "$ROOT_DIR" show-ref --verify --quiet "refs/heads/$BRANCH_NAME"; then
    echo "Error: Branch '$BRANCH_NAME' does not exist. Pass --new to create it from main:" >&2
    echo "  ./switch-pitch.sh $SLUG --new" >&2
    exit 1
  fi
  if [[ "$CURRENT_BRANCH" != "$BRANCH_NAME" ]]; then
    git -C "$ROOT_DIR" checkout "$BRANCH_NAME"
  fi
fi

# 2. Ensure PostgreSQL Docker container is running and healthy
if ! command -v docker >/dev/null 2>&1; then
  echo "Error: docker CLI is required to manage PostgreSQL container '$CONTAINER_NAME'." >&2
  exit 1
fi

docker compose -f "$COMPOSE_FILE" up -d >/dev/null

READY=false
for _ in $(seq 1 20); do
  if docker exec "$CONTAINER_NAME" pg_isready -U "$PG_USER" >/dev/null 2>&1; then
    READY=true
    break
  fi
  sleep 1
done

if [[ "$READY" != true ]]; then
  echo "Error: PostgreSQL container '$CONTAINER_NAME' did not become ready in time." >&2
  exit 1
fi

# 3. Update DATABASE_URL and CLOUDINARY_FOLDER inside api/.env without exposing secrets
if [[ ! -f "$ENV_FILE" ]]; then
  if [[ -f "$ENV_EXAMPLE" ]]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
  else
    echo "Error: Missing $ENV_FILE and $ENV_EXAMPLE" >&2
    exit 1
  fi
fi

node - "$ENV_FILE" "$TARGET_DB" "$TARGET_FOLDER" <<'NODE'
const fs = require('fs');

const [envPath, targetDb, targetFolder] = process.argv.slice(2);
const raw = fs.readFileSync(envPath, 'utf8');
const lines = raw.split(/\r?\n/);

let seenDb = false;
let seenCloudFolder = false;

const updated = lines.map((line) => {
  if (/^\s*DATABASE_URL=/.test(line)) {
    seenDb = true;
    const match = line.match(/^(\s*DATABASE_URL=)(["']?)(.*?)\2\s*$/);
    if (!match) return line;
    const [, prefix, quote, urlVal] = match;
    const qMarkIdx = urlVal.indexOf('?');
    const basePart = qMarkIdx >= 0 ? urlVal.slice(0, qMarkIdx) : urlVal;
    const queryPart = qMarkIdx >= 0 ? urlVal.slice(qMarkIdx) : '';
    const lastSlash = basePart.lastIndexOf('/');
    const newUrl =
      lastSlash >= 0
        ? `${basePart.slice(0, lastSlash + 1)}${targetDb}${queryPart}`
        : `postgresql://adama:adama_secret_2024@localhost:5432/${targetDb}?schema=public`;
    const q = quote || '"';
    return `${prefix}${q}${newUrl}${q}`;
  }

  if (/^\s*CLOUDINARY_FOLDER=/.test(line)) {
    seenCloudFolder = true;
    return `CLOUDINARY_FOLDER="${targetFolder}"`;
  }

  if (/^\s*CLOUDINARY_UPLOAD_FOLDER=/.test(line)) {
    return `CLOUDINARY_UPLOAD_FOLDER="${targetFolder}"`;
  }

  return line;
});

if (!seenDb) {
  updated.unshift(`DATABASE_URL="postgresql://adama:adama_secret_2024@localhost:5432/${targetDb}?schema=public"`);
}

if (!seenCloudFolder) {
  const idx = updated.findIndex((l) => /^\s*CLOUDINARY_API_SECRET=/.test(l));
  const lineToInsert = `CLOUDINARY_FOLDER="${targetFolder}"`;
  if (idx >= 0) {
    updated.splice(idx + 1, 0, lineToInsert);
  } else {
    updated.push(lineToInsert);
  }
}

fs.writeFileSync(envPath, `${updated.join('\n').replace(/\n*$/, '\n')}`, 'utf8');
NODE

# 4. Ensure target PostgreSQL database exists and has migrations applied
DB_EXISTS="$(docker exec "$CONTAINER_NAME" psql -U "$PG_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${TARGET_DB}'")"

DB_CREATED=false
if [[ "$DB_EXISTS" != "1" ]]; then
  docker exec "$CONTAINER_NAME" psql -U "$PG_USER" -d postgres -c "CREATE DATABASE \"${TARGET_DB}\";" >/dev/null
  DB_CREATED=true
  (cd "$ROOT_DIR/api" && npx prisma migrate deploy >/dev/null && npx prisma db push --skip-generate --accept-data-loss >/dev/null)
fi

ACTIVE_BRANCH="$(git -C "$ROOT_DIR" branch --show-current)"
echo "============================================================"
echo "  HMS Pitch Environment Switched"
echo "============================================================"
echo "  Git Branch:        $ACTIVE_BRANCH"
echo "  PostgreSQL DB:     $TARGET_DB"
echo "  Cloudinary Folder: $TARGET_FOLDER"
if [[ "$DB_CREATED" == true ]]; then
  echo "  Database Status:   Created & migrated via Prisma"
else
  echo "  Database Status:   Existing database selected"
fi
echo "============================================================"
