/**
 * Gerador heurístico de schema Postgres a partir de descrição NL.
 *
 * Política Flow182: queremos um schema **previsível** sem chamar LLM —
 * só blocos pré-aprovados, padrões corretos (PK serial, timestamps,
 * relações 1:N detectadas por palavras-chave em pt-BR).
 *
 * Funciona como um classificador de domínio: "clientes e pedidos"
 * → tabelas `clients` e `orders`, com FK `client_id` em `orders`.
 */

export interface SchemaColumn {
  name: string;
  type: string;
  notNull?: boolean;
  references?: { table: string; column: string };
}

export interface SchemaTable {
  name: string;
  label: string;
  columns: SchemaColumn[];
}

export interface SchemaPlan {
  tables: SchemaTable[];
  /** Comando SQL `CREATE TABLE` completo, pronto para inspeção. */
  sql: string;
}

interface DomainEntity {
  /** Palavra-chave em pt-BR (já em singular ou raiz). */
  match: RegExp;
  /** Nome canônico da tabela (snake_case, en). */
  table: string;
  label: string;
  columns: SchemaColumn[];
  /** Tabelas das quais essa entidade depende (FK). */
  dependsOn?: string[];
}

const TIMESTAMPS: SchemaColumn[] = [
  { name: 'created_at', type: 'timestamptz', notNull: true },
  { name: 'updated_at', type: 'timestamptz', notNull: true },
];

const PK: SchemaColumn = { name: 'id', type: 'serial', notNull: true };

const ENTITIES: DomainEntity[] = [
  {
    match: /\bclient(e|es)?\b/i,
    table: 'clients',
    label: 'Clientes',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\busu[áa]rio(s)?\b|\bcolaborador(es)?\b|\bfuncion[áa]rio(s)?\b/i,
    table: 'users',
    label: 'Usuários',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'email', type: 'text', notNull: true },
      { name: 'role', type: 'text', notNull: true },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bproduto(s)?\b|\bitem(ns)?\b/i,
    table: 'products',
    label: 'Produtos',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'price_cents', type: 'integer', notNull: true },
      { name: 'stock', type: 'integer' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bpedido(s)?\b|\bvenda(s)?\b|\border(s)?\b/i,
    table: 'orders',
    label: 'Pedidos',
    columns: [
      PK,
      { name: 'client_id', type: 'integer', notNull: true, references: { table: 'clients', column: 'id' } },
      { name: 'total_cents', type: 'integer', notNull: true },
      { name: 'status', type: 'text', notNull: true },
      ...TIMESTAMPS,
    ],
    dependsOn: ['clients'],
  },
  {
    match: /\bprojeto(s)?\b/i,
    table: 'projects',
    label: 'Projetos',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'owner_id', type: 'integer', references: { table: 'users', column: 'id' } },
      { name: 'status', type: 'text' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\btarefa(s)?\b|\bticket(s)?\b/i,
    table: 'tasks',
    label: 'Tarefas',
    columns: [
      PK,
      { name: 'title', type: 'text', notNull: true },
      { name: 'description', type: 'text' },
      { name: 'project_id', type: 'integer', references: { table: 'projects', column: 'id' } },
      { name: 'assignee_id', type: 'integer', references: { table: 'users', column: 'id' } },
      { name: 'status', type: 'text', notNull: true },
      { name: 'priority', type: 'text' },
      ...TIMESTAMPS,
    ],
    dependsOn: ['projects', 'users'],
  },
  {
    match: /\bevento(s)?\b|\bagendamento(s)?\b/i,
    table: 'events',
    label: 'Eventos',
    columns: [
      PK,
      { name: 'title', type: 'text', notNull: true },
      { name: 'starts_at', type: 'timestamptz', notNull: true },
      { name: 'ends_at', type: 'timestamptz' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bpost(s)?\b|\bartigo(s)?\b|\bblog\b/i,
    table: 'posts',
    label: 'Posts',
    columns: [
      PK,
      { name: 'title', type: 'text', notNull: true },
      { name: 'slug', type: 'text', notNull: true },
      { name: 'body', type: 'text' },
      { name: 'author_id', type: 'integer', references: { table: 'users', column: 'id' } },
      { name: 'published_at', type: 'timestamptz' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bfatura(s)?\b|\bnota(s)? fiscal(is)?\b|\binvoice(s)?\b|\bcobran[çc]a(s)?\b/i,
    table: 'invoices',
    label: 'Faturas',
    columns: [
      PK,
      { name: 'client_id', type: 'integer', notNull: true, references: { table: 'clients', column: 'id' } },
      { name: 'amount_cents', type: 'integer', notNull: true },
      { name: 'status', type: 'text', notNull: true },
      { name: 'due_date', type: 'date' },
      { name: 'paid_at', type: 'timestamptz' },
      ...TIMESTAMPS,
    ],
    dependsOn: ['clients'],
  },
  {
    match: /\bpagamento(s)?\b|\bpayment(s)?\b/i,
    table: 'payments',
    label: 'Pagamentos',
    columns: [
      PK,
      { name: 'invoice_id', type: 'integer', references: { table: 'invoices', column: 'id' } },
      { name: 'amount_cents', type: 'integer', notNull: true },
      { name: 'method', type: 'text', notNull: true },
      { name: 'paid_at', type: 'timestamptz', notNull: true },
      ...TIMESTAMPS,
    ],
    dependsOn: ['invoices'],
  },
  {
    match: /\bcategoria(s)?\b|\bcategory|\bcategories\b/i,
    table: 'categories',
    label: 'Categorias',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'slug', type: 'text', notNull: true },
      { name: 'parent_id', type: 'integer', references: { table: 'categories', column: 'id' } },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bdepartamento(s)?\b|\bequipe(s)?\b|\btime(s)?\b|\bdepartment(s)?\b|\bteam(s)?\b/i,
    table: 'departments',
    label: 'Departamentos',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'manager_id', type: 'integer', references: { table: 'users', column: 'id' } },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bfornecedor(es)?\b|\bsupplier(s)?\b|\bvendor(s)?\b/i,
    table: 'suppliers',
    label: 'Fornecedores',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'tax_id', type: 'text' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\blead(s)?\b|\boportunidade(s)?\b|\bprospect(s)?\b/i,
    table: 'leads',
    label: 'Leads',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'source', type: 'text' },
      { name: 'status', type: 'text', notNull: true },
      { name: 'assignee_id', type: 'integer', references: { table: 'users', column: 'id' } },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bcontato(s)?\b|\bcontact(s)?\b/i,
    table: 'contacts',
    label: 'Contatos',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'company', type: 'text' },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bcoment[áa]rio(s)?\b|\bcomment(s)?\b/i,
    table: 'comments',
    label: 'Comentários',
    columns: [
      PK,
      { name: 'body', type: 'text', notNull: true },
      { name: 'author_id', type: 'integer', references: { table: 'users', column: 'id' } },
      { name: 'post_id', type: 'integer', references: { table: 'posts', column: 'id' } },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\barquivo(s)?\b|\bdocumento(s)?\b|\bupload(s)?\b|\bfile(s)?\b|\bdocument(s)?\b/i,
    table: 'files',
    label: 'Arquivos',
    columns: [
      PK,
      { name: 'name', type: 'text', notNull: true },
      { name: 'path', type: 'text', notNull: true },
      { name: 'mime_type', type: 'text' },
      { name: 'size_bytes', type: 'integer' },
      { name: 'uploaded_by', type: 'integer', references: { table: 'users', column: 'id' } },
      ...TIMESTAMPS,
    ],
  },
  {
    match: /\bestoque\b|\binvent[áa]rio\b|\binventory\b|\bstock\b/i,
    table: 'stock_movements',
    label: 'Movimentações de estoque',
    columns: [
      PK,
      { name: 'product_id', type: 'integer', notNull: true, references: { table: 'products', column: 'id' } },
      { name: 'quantity', type: 'integer', notNull: true },
      { name: 'kind', type: 'text', notNull: true },
      { name: 'note', type: 'text' },
      ...TIMESTAMPS,
    ],
    dependsOn: ['products'],
  },
];

export function renderSql(tables: SchemaTable[]): string {
  return tables
    .map(t => {
      const cols = t.columns
        .map(c => {
          let line = `  ${c.name} ${c.type}`;
          if (c.name === 'id' && c.type === 'serial') line += ' PRIMARY KEY';
          if (c.notNull && c.name !== 'id') line += ' NOT NULL';
          if (c.references) line += ` REFERENCES ${c.references.table}(${c.references.column})`;
          if (c.name === 'created_at' || c.name === 'updated_at') line += ' DEFAULT now()';
          return line;
        })
        .join(',\n');
      return `CREATE TABLE IF NOT EXISTS ${t.name} (\n${cols}\n);`;
    })
    .join('\n\n');
}

/**
 * Detecta entidades em descrição NL (pt-BR) e devolve plano de schema.
 * Garante que dependências (ex.: clients antes de orders) entrem no plano
 * mesmo quando o texto não as mencionou explicitamente.
 */
export function generateSchema(domain: string): SchemaPlan {
  const detected = new Map<string, SchemaTable>();

  function addEntity(e: DomainEntity) {
    if (detected.has(e.table)) return;
    detected.set(e.table, { name: e.table, label: e.label, columns: e.columns });
    for (const dep of e.dependsOn ?? []) {
      const depEntity = ENTITIES.find(x => x.table === dep);
      if (depEntity) addEntity(depEntity);
    }
  }

  for (const e of ENTITIES) {
    if (e.match.test(domain)) addEntity(e);
  }

  // Fallback: se nada bateu, gera tabela genérica `records`.
  if (detected.size === 0) {
    detected.set('records', {
      name: 'records',
      label: 'Registros',
      columns: [
        PK,
        { name: 'name', type: 'text', notNull: true },
        { name: 'description', type: 'text' },
        { name: 'metadata', type: 'jsonb' },
        ...TIMESTAMPS,
      ],
    });
  }

  // Ordena: tabelas sem FK primeiro.
  const tables = Array.from(detected.values()).sort((a, b) => {
    const aHasFk = a.columns.some(c => c.references);
    const bHasFk = b.columns.some(c => c.references);
    return Number(aHasFk) - Number(bHasFk);
  });

  return { tables, sql: renderSql(tables) };
}
