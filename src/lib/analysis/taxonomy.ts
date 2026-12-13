/**
 * Curated skills taxonomy.
 *
 * Each skill has a canonical id, display name, category and the aliases people
 * actually write ("Postgres", "PostgreSQL", "psql"). `family` groups skills that
 * are interchangeable enough to earn partial, *transferable* credit: a resume
 * with MySQL is not a perfect match for a PostgreSQL role, but it is not a zero
 * either. `strict` aliases are matched case-sensitively with tighter boundaries,
 * which is how ambiguous words such as "Go", "React" or "Excel" avoid matching
 * ordinary English ("go to market", "react quickly", "excel at").
 */

export type SkillCategory =
  | "language"
  | "frontend"
  | "backend"
  | "database"
  | "cloud"
  | "devops"
  | "data"
  | "ai"
  | "mobile"
  | "testing"
  | "practice"
  | "tool"
  | "soft";

export interface SkillDefinition {
  id: string;
  name: string;
  category: SkillCategory;
  /** Case-insensitive aliases. The display name is always included. */
  aliases: string[];
  /** Case-sensitive aliases with strict boundaries, for ambiguous words. */
  strict?: string[];
  /** Skills in the same family earn partial transferable credit. */
  family?: string;
}

export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  language: "Languages",
  frontend: "Frontend",
  backend: "Backend",
  database: "Databases",
  cloud: "Cloud",
  devops: "DevOps & Infra",
  data: "Data",
  ai: "AI & ML",
  mobile: "Mobile",
  testing: "Testing",
  practice: "Engineering practices",
  tool: "Tools",
  soft: "Collaboration",
};

type Opts = Pick<SkillDefinition, "strict" | "family">;

function s(
  id: string,
  name: string,
  category: SkillCategory,
  aliases: string[] = [],
  opts: Opts = {},
): SkillDefinition {
  // `strict` aliases replace the display name as a loose alias, otherwise
  // "React" would be matched case-insensitively and defeat the point.
  const loose = opts.strict?.includes(name) ? aliases : [name, ...aliases];
  return { id, name, category, aliases: loose, ...opts };
}

export const SKILLS: SkillDefinition[] = [
  // Languages
  s("javascript", "JavaScript", "language", ["JS", "ECMAScript", "ES6"]),
  s("typescript", "TypeScript", "language", ["TS"]),
  s("python", "Python", "language", ["Python3"]),
  s("java", "Java", "language", [], { family: "jvm" }),
  s("kotlin", "Kotlin", "language", [], { family: "jvm" }),
  s("scala", "Scala", "language", [], { family: "jvm" }),
  s("csharp", "C#", "language", ["C Sharp", "CSharp"]),
  s("cpp", "C++", "language", ["CPP", "C/C++"]),
  s("c", "C", "language", ["C programming", "ANSI C", "Embedded C"], { strict: ["C"] }),
  s("go", "Go", "language", ["Golang"], { strict: ["Go"] }),
  s("rust", "Rust", "language", [], { strict: ["Rust"] }),
  s("ruby", "Ruby", "language"),
  s("php", "PHP", "language"),
  s("swift", "Swift", "language", [], { strict: ["Swift"], family: "mobile-native" }),
  s("r", "R", "language", ["RStudio", "R programming"], { strict: ["R"] }),
  s("sql", "SQL", "language", ["T-SQL", "PL/SQL"]),
  s("bash", "Bash", "language", ["Shell scripting", "shell script", "Zsh"]),
  s("html", "HTML", "frontend", ["HTML5"]),
  s("css", "CSS", "frontend", ["CSS3"], { family: "styling" }),

  // Frontend
  s("react", "React", "frontend", ["React.js", "ReactJS", "React 18", "React 19"], {
    strict: ["React"],
    family: "spa-framework",
  }),
  s("nextjs", "Next.js", "frontend", ["NextJS", "Next 14", "Next 15", "App Router"], {
    family: "meta-framework",
  }),
  s("vue", "Vue", "frontend", ["Vue.js", "VueJS", "Vue 3"], { family: "spa-framework" }),
  s("nuxt", "Nuxt", "frontend", ["Nuxt.js"], { family: "meta-framework" }),
  s("angular", "Angular", "frontend", ["AngularJS"], { family: "spa-framework" }),
  s("svelte", "Svelte", "frontend", ["SvelteKit"], { family: "spa-framework" }),
  s("redux", "Redux", "frontend", ["Redux Toolkit", "RTK"], { family: "state" }),
  s("zustand", "Zustand", "frontend", [], { family: "state" }),
  s("tailwind", "Tailwind CSS", "frontend", ["Tailwind", "TailwindCSS"], { family: "styling" }),
  s("sass", "Sass", "frontend", ["SCSS"], { family: "styling" }),
  s("webpack", "Webpack", "frontend", [], { family: "bundler" }),
  s("vite", "Vite", "frontend", [], { family: "bundler" }),
  s("a11y", "Accessibility", "frontend", ["a11y", "WCAG", "ARIA"]),
  s("responsive", "Responsive design", "frontend", ["responsive web design", "mobile-first"]),

  // Backend
  s("nodejs", "Node.js", "backend", ["NodeJS", "Node.js"], { strict: ["Node"], family: "js-runtime" }),
  s("express", "Express", "backend", ["Express.js", "ExpressJS"], {
    strict: ["Express"],
    family: "node-web",
  }),
  s("nestjs", "NestJS", "backend", ["Nest.js"], { family: "node-web" }),
  s("fastify", "Fastify", "backend", [], { family: "node-web" }),
  s("django", "Django", "backend", ["Django REST Framework", "DRF"], { family: "py-web" }),
  s("flask", "Flask", "backend", [], { family: "py-web" }),
  s("fastapi", "FastAPI", "backend", [], { family: "py-web" }),
  s("spring", "Spring Boot", "backend", ["Spring Framework", "Spring MVC"]),
  s("rails", "Ruby on Rails", "backend", ["RoR"], { strict: ["Rails"] }),
  s("dotnet", ".NET", "backend", ["ASP.NET", "dotnet", ".NET Core"]),
  s("rest", "REST APIs", "backend", ["REST", "RESTful", "REST API", "RESTful API"]),
  s("graphql", "GraphQL", "backend", ["Apollo"]),
  s("grpc", "gRPC", "backend", ["protobuf", "Protocol Buffers"]),
  s("websockets", "WebSockets", "backend", ["WebSocket", "Socket.io", "Socket.IO"]),
  s("microservices", "Microservices", "backend", ["microservice", "service-oriented architecture", "SOA"]),
  s("auth", "Authentication", "backend", ["OAuth", "OAuth2", "JWT", "SSO", "OpenID Connect", "OIDC"]),

  // Databases
  s("postgresql", "PostgreSQL", "database", ["Postgres", "psql"], { family: "relational" }),
  s("mysql", "MySQL", "database", ["MariaDB"], { family: "relational" }),
  s("sqlite", "SQLite", "database", [], { family: "relational" }),
  s("sqlserver", "SQL Server", "database", ["MSSQL", "Microsoft SQL Server"], { family: "relational" }),
  s("oracle", "Oracle Database", "database", ["Oracle DB"], { family: "relational" }),
  s("mongodb", "MongoDB", "database", ["Mongo", "Mongoose"], { family: "document" }),
  s("dynamodb", "DynamoDB", "database", [], { family: "document" }),
  s("cassandra", "Cassandra", "database", [], { family: "document" }),
  s("redis", "Redis", "database", ["Memcached"]),
  s("elasticsearch", "Elasticsearch", "database", ["OpenSearch", "Elastic Stack", "ELK"]),
  s("supabase", "Supabase", "database", [], { family: "baas" }),
  s("firebase", "Firebase", "database", ["Firestore"], { family: "baas" }),
  s("prisma", "Prisma", "database", [], { family: "orm" }),
  s("orm", "ORMs", "database", ["ORM", "Sequelize", "TypeORM", "SQLAlchemy", "Hibernate", "Drizzle"], {
    family: "orm",
  }),

  // Cloud
  s("aws", "AWS", "cloud", ["Amazon Web Services", "EC2", "S3", "Lambda", "CloudFront"], { family: "cloud" }),
  s("gcp", "Google Cloud", "cloud", ["GCP", "Google Cloud Platform", "Cloud Run"], { family: "cloud" }),
  s("azure", "Azure", "cloud", ["Microsoft Azure"], { family: "cloud" }),
  s("vercel", "Vercel", "cloud", ["Netlify"], { family: "paas" }),
  s("serverless", "Serverless", "cloud", ["serverless functions", "edge functions"]),

  // DevOps & infrastructure
  s("docker", "Docker", "devops", ["containers", "containerization", "Dockerfile"], { family: "containers" }),
  s("kubernetes", "Kubernetes", "devops", ["K8s", "EKS", "GKE", "AKS", "Helm"], { family: "orchestration" }),
  s("terraform", "Terraform", "devops", ["CloudFormation", "Pulumi", "infrastructure as code", "IaC"]),
  s("cicd", "CI/CD", "devops", [
    "continuous integration",
    "continuous delivery",
    "continuous deployment",
    "GitHub Actions",
    "Jenkins",
    "GitLab CI",
    "CircleCI",
  ]),
  s("linux", "Linux", "devops", ["Unix", "Ubuntu"]),
  s("nginx", "Nginx", "devops", ["Apache HTTP"]),
  s("observability", "Observability", "devops", [
    "monitoring",
    "Prometheus",
    "Grafana",
    "Datadog",
    "OpenTelemetry",
    "Sentry",
  ]),
  s("kafka", "Kafka", "devops", ["Apache Kafka", "RabbitMQ", "SQS", "message queue", "Pub/Sub"]),

  // Data
  s("pandas", "pandas", "data", ["Pandas"], { family: "dataframe" }),
  s("numpy", "NumPy", "data"),
  s("spark", "Apache Spark", "data", ["Spark", "PySpark"], { strict: ["Spark"] }),
  s("airflow", "Airflow", "data", ["Apache Airflow", "Dagster", "Prefect"]),
  s("dbt", "dbt", "data", ["data build tool"]),
  s("snowflake", "Snowflake", "data", [], { family: "warehouse" }),
  s("bigquery", "BigQuery", "data", [], { family: "warehouse" }),
  s("redshift", "Redshift", "data", [], { family: "warehouse" }),
  s("etl", "ETL pipelines", "data", ["ETL", "ELT", "data pipeline", "data pipelines"]),
  s("tableau", "Tableau", "data", [], { family: "bi" }),
  s("powerbi", "Power BI", "data", ["PowerBI"], { family: "bi" }),
  s("looker", "Looker", "data", [], { family: "bi" }),
  s("excel", "Excel", "data", ["Microsoft Excel", "spreadsheets"], { strict: ["Excel"] }),
  s("statistics", "Statistics", "data", ["statistical analysis", "hypothesis testing", "regression"]),
  s("abtesting", "A/B testing", "data", ["A/B tests", "AB testing", "experimentation"]),
  s("dataviz", "Data visualization", "data", ["data visualisation", "Matplotlib", "Seaborn", "D3.js", "D3", "Chart.js", "Recharts"]),

  // AI & ML
  s("ml", "Machine learning", "ai", ["ML", "machine-learning"]),
  s("dl", "Deep learning", "ai", ["neural networks", "neural network"]),
  s("nlp", "NLP", "ai", ["natural language processing"]),
  s("cv", "Computer vision", "ai", ["OpenCV", "image classification", "object detection"]),
  s("pytorch", "PyTorch", "ai", [], { family: "dl-framework" }),
  s("tensorflow", "TensorFlow", "ai", ["Keras"], { family: "dl-framework" }),
  s("sklearn", "scikit-learn", "ai", ["sklearn", "scikit learn"]),
  s("llm", "LLMs", "ai", ["LLM", "large language models", "large language model", "GPT", "OpenAI API", "Anthropic API", "Claude API"]),
  s("rag", "RAG", "ai", ["retrieval-augmented generation", "retrieval augmented generation", "vector database", "embeddings", "pgvector", "Pinecone"]),
  s("prompt", "Prompt engineering", "ai", ["prompt design"]),
  s("mlops", "MLOps", "ai", ["model deployment", "MLflow", "model serving"]),

  // Mobile
  s("reactnative", "React Native", "mobile", [], { family: "cross-platform" }),
  s("flutter", "Flutter", "mobile", ["Dart"], { family: "cross-platform" }),
  s("ios", "iOS", "mobile", ["SwiftUI", "UIKit", "Xcode"], { family: "mobile-native" }),
  s("android", "Android", "mobile", ["Jetpack Compose", "Android Studio"], { family: "mobile-native" }),

  // Testing
  s("unittesting", "Unit testing", "testing", ["unit tests", "unit test", "unit and integration tests"]),
  s("jest", "Jest", "testing", [], { family: "js-test" }),
  s("vitest", "Vitest", "testing", [], { family: "js-test" }),
  s("rtl", "Testing Library", "testing", ["React Testing Library", "RTL"]),
  s("cypress", "Cypress", "testing", [], { family: "e2e" }),
  s("playwright", "Playwright", "testing", ["Selenium", "Puppeteer"], { family: "e2e" }),
  s("pytest", "pytest", "testing", ["PyTest", "unittest"]),
  s("tdd", "TDD", "testing", ["test-driven development", "test driven development"]),
  s("integrationtesting", "Integration testing", "testing", ["integration tests", "end-to-end testing", "e2e tests", "E2E testing"]),

  // Engineering practices
  s("git", "Git", "practice", ["GitHub", "GitLab", "Bitbucket", "version control"]),
  s("agile", "Agile", "practice", ["Scrum", "Kanban", "sprint planning"]),
  s("systemdesign", "System design", "practice", ["distributed systems", "scalability", "high availability"]),
  s("dsa", "Data structures & algorithms", "practice", ["data structures", "algorithms", "DSA"]),
  s("oop", "Object-oriented programming", "practice", ["OOP", "object oriented", "object-oriented design", "design patterns"]),
  s("security", "Application security", "practice", ["OWASP", "web security", "secure coding", "threat modeling"]),
  s("performance", "Performance optimization", "practice", ["performance tuning", "Core Web Vitals", "profiling", "caching"]),
  s("codereview", "Code review", "practice", ["code reviews", "pull requests", "pull request"]),
  s("apidesign", "API design", "practice", ["OpenAPI", "Swagger", "API documentation"]),

  // Tools
  s("figma", "Figma", "tool"),
  s("jira", "Jira", "tool", ["Confluence"]),
  s("postman", "Postman", "tool", ["Insomnia"]),

  // Collaboration (soft skills are weighted lower; they are easy to claim)
  s("communication", "Communication", "soft", ["communicated", "presenting", "presented", "written communication"]),
  s("leadership", "Leadership", "soft", ["led a team", "team lead", "tech lead"]),
  s("collaboration", "Cross-functional collaboration", "soft", ["cross-functional", "collaborated", "collaboration", "stakeholders"]),
  s("mentoring", "Mentoring", "soft", ["mentored", "coached", "onboarded new"]),
  s("problemsolving", "Problem solving", "soft", ["problem-solving", "troubleshooting", "debugging"]),
];

export const SKILL_BY_ID: ReadonlyMap<string, SkillDefinition> = new Map(
  SKILLS.map((skill) => [skill.id, skill]),
);

/** Relative weight of a skill category when computing coverage. */
export function categoryWeight(category: SkillCategory): number {
  return category === "soft" ? 0.5 : 1;
}
