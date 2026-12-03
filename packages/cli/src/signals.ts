// What the fit assessment looks for. Each category is a kind of code where the
// order of events, a crash, or a retry can change what a caller was promised.
// The patterns are deliberately plain: this is a first sort of the repository,
// not a judgement. A person (or an agent reading the code) makes the decision.

export interface SignalCategory {
  id: string;
  label: string;
  weight: number;
  pattern: RegExp;
  /** Which tool usually goes first for this kind of code. */
  startWith: "TLA+" | "Lean" | "Bend2";
  /** A property template in plain words. */
  property: string;
}

export const CATEGORIES: SignalCategory[] = [
  {
    id: "durability",
    label: "durability and crash recovery",
    weight: 5,
    pattern:
      /\b(fsync|fdatasync|sync_all|sync_data|o_dsync|write[-_ ]?ahead|wal|journal(ing)?|checkpoint|crash[-_ ]?(safe|safety|recover\w*)|recovery|torn[-_ ]write)\b/gi,
    startWith: "TLA+",
    property: "an acknowledged write survives a crash at any point",
  },
  {
    id: "distributed",
    label: "leases, replication, consensus",
    weight: 5,
    pattern:
      /\b(lease|fencing|quorum|raft|paxos|leader[-_ ]?election|replica(s|tion)?|consensus|heartbeat|vector[-_ ]?clock|split[-_ ]?brain)\b/gi,
    startWith: "TLA+",
    property: "two nodes never both act as the holder of the same lease or term",
  },
  {
    id: "idempotency",
    label: "retries and idempotency",
    weight: 4,
    pattern:
      /\b(idempoten\w+|retry|retries|retried|dedup\w*|at[-_ ]least[-_ ]once|exactly[-_ ]once|outbox)\b/gi,
    startWith: "Lean",
    property: "replaying a request after any history changes nothing",
  },
  {
    id: "two-phase",
    label: "two-phase operations",
    weight: 4,
    pattern:
      /\b(two[-_ ]?phase|2pc|saga|compensat\w+|prepare[-_ ]?commit|reservation|plan[-_ ]?apply|tombstone)\b/gi,
    startWith: "TLA+",
    property: "nothing acknowledged between the two phases is undone by the second",
  },
  {
    id: "concurrency",
    label: "shared state under concurrency",
    weight: 3,
    pattern:
      /\b(mutex|rwlock|semaphore|atomic\w*|compare[-_ ]?and[-_ ]?swap|cas|synchronized|goroutine|threading|race[-_ ]condition|lock[-_ ]?free)\b/gi,
    startWith: "TLA+",
    property: "a reader never observes a state that no writer produced",
  },
  {
    id: "transactions",
    label: "transactions",
    weight: 3,
    pattern:
      /\b(transaction(s|al)?|rollback|savepoint|isolation[-_ ]level|serializable|begin[-_ ]immediate|optimistic[-_ ]lock\w*)\b/gi,
    startWith: "TLA+",
    property: "a committed transaction is never partially visible",
  },
  {
    id: "queue",
    label: "queues and delivery",
    weight: 3,
    pattern:
      /\b(queue|visibility[-_ ]?timeout|nack|dead[-_ ]?letter|consumer[-_ ]?group|redeliver\w*|ack(ed|nowledg\w+))\b/gi,
    startWith: "TLA+",
    property: "a message is never lost and never completed twice",
  },
  {
    id: "ledger",
    label: "balances and ledgers",
    weight: 3,
    pattern: /\b(ledger|balance|double[-_ ]?entry|settle(ment)?|refund|overdraft)\b/gi,
    startWith: "Lean",
    property: "the total is conserved and no balance goes negative",
  },
  {
    id: "state-machine",
    label: "explicit state machines",
    weight: 2,
    pattern: /\b(state[-_ ]?machine|fsm|transition(s|ed)?)\b/gi,
    startWith: "TLA+",
    property: "no sequence of events reaches a forbidden state",
  },
  {
    id: "cache",
    label: "caches and invalidation",
    weight: 2,
    pattern: /\b(invalidat\w+|evict\w*|stale[-_ ]?(read|data|cache)|ttl)\b/gi,
    startWith: "Bend2",
    property: "a read after an acknowledged write never returns the old value",
  },
];

export const LANGUAGES: Record<string, string> = {
  ".ts": "TypeScript", ".mts": "TypeScript", ".cts": "TypeScript", ".tsx": "TypeScript",
  ".js": "JavaScript", ".mjs": "JavaScript", ".cjs": "JavaScript", ".jsx": "JavaScript",
  ".py": "Python", ".go": "Go", ".rs": "Rust", ".zig": "Zig",
  ".java": "Java", ".kt": "Kotlin", ".scala": "Scala", ".cs": "C#",
  ".c": "C", ".h": "C", ".cc": "C++", ".cpp": "C++", ".hpp": "C++",
  ".rb": "Ruby", ".php": "PHP", ".ex": "Elixir", ".exs": "Elixir", ".erl": "Erlang",
  ".swift": "Swift", ".sql": "SQL",
  ".vue": "Vue", ".svelte": "Svelte",
};

export const UI_EXTENSIONS = new Set([".tsx", ".jsx", ".vue", ".svelte", ".css", ".scss", ".html"]);

export const SKIP_DIRS = new Set([
  ".git", "node_modules", "vendor", "dist", "build", "target", "out", ".venv", "venv",
  "__pycache__", ".next", ".nuxt", "coverage", "third_party", ".idea", ".vscode",
  "zig-cache", ".zig-cache", "zig-out", "Pods", ".gradle", "trinity",
]);

/** Manifest file -> [needle, framework name] pairs. Plain substring matches. */
export const FRAMEWORKS: Record<string, [string, string][]> = {
  "package.json": [
    ['"express"', "Express"], ['"fastify"', "Fastify"], ['"@nestjs/core"', "NestJS"],
    ['"next"', "Next.js"], ['"react"', "React"], ['"vue"', "Vue"],
    ['"prisma"', "Prisma"], ['"@prisma/client"', "Prisma"], ['"typeorm"', "TypeORM"],
    ['"sequelize"', "Sequelize"], ['"knex"', "Knex"], ['"pg"', "PostgreSQL"],
    ['"mysql2"', "MySQL"], ['"mongodb"', "MongoDB"], ['"ioredis"', "Redis"],
    ['"redis"', "Redis"], ['"kafkajs"', "Kafka"], ['"bullmq"', "BullMQ"],
    ['"amqplib"', "RabbitMQ"], ['"better-sqlite3"', "SQLite"],
  ],
  "requirements.txt": [
    ["django", "Django"], ["flask", "Flask"], ["fastapi", "FastAPI"],
    ["sqlalchemy", "SQLAlchemy"], ["celery", "Celery"], ["psycopg", "PostgreSQL"],
    ["redis", "Redis"], ["kafka", "Kafka"], ["pika", "RabbitMQ"],
  ],
  "pyproject.toml": [
    ["django", "Django"], ["flask", "Flask"], ["fastapi", "FastAPI"],
    ["sqlalchemy", "SQLAlchemy"], ["celery", "Celery"], ["psycopg", "PostgreSQL"],
    ["redis", "Redis"], ["kafka", "Kafka"],
  ],
  "go.mod": [
    ["gin-gonic/gin", "Gin"], ["google.golang.org/grpc", "gRPC"], ["jackc/pgx", "PostgreSQL"],
    ["go.etcd.io", "etcd"], ["hashicorp/raft", "Raft"], ["nats-io", "NATS"],
    ["segmentio/kafka-go", "Kafka"], ["redis/go-redis", "Redis"], ["gorm.io", "GORM"],
  ],
  "Cargo.toml": [
    ["tokio", "Tokio"], ["sqlx", "SQLx"], ["diesel", "Diesel"], ["raft", "Raft"],
    ["sled", "sled"], ["rocksdb", "RocksDB"], ["axum", "Axum"], ["actix-web", "Actix"],
    ["rdkafka", "Kafka"], ["redis", "Redis"],
  ],
  "pom.xml": [["spring-boot", "Spring Boot"], ["kafka", "Kafka"], ["hibernate", "Hibernate"]],
  "build.gradle": [["spring-boot", "Spring Boot"], ["kafka", "Kafka"], ["hibernate", "Hibernate"]],
  "build.gradle.kts": [["spring-boot", "Spring Boot"], ["kafka", "Kafka"], ["hibernate", "Hibernate"]],
  "mix.exs": [[":phoenix", "Phoenix"], [":ecto", "Ecto"], [":broadway", "Broadway"]],
  "Gemfile": [["rails", "Rails"], ["sidekiq", "Sidekiq"]],
};

/** Manifest file -> test command, first match wins. */
export const TEST_COMMANDS: [string, string][] = [
  ["build.zig", "zig build test"],
  ["Cargo.toml", "cargo test"],
  ["go.mod", "go test ./..."],
  ["package.json", "npm test"],
  ["pyproject.toml", "pytest"],
  ["requirements.txt", "pytest"],
  ["pom.xml", "mvn test"],
  ["build.gradle", "./gradlew test"],
  ["build.gradle.kts", "./gradlew test"],
  ["mix.exs", "mix test"],
  ["Gemfile", "bundle exec rake test"],
];
