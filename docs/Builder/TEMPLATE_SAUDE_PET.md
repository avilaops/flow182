# TEMPLATE_SAUDE_PET — Decomposição do caso de referência

> **Status:** spec canônica derivada do transcript real (`docs/Exemplo de um chat.md`). Semente da 4ª categoria de template do Builder: **SaaS Marketplace**. Código instanciável fica para Fase 26 (Marketplace).
> **Última revisão:** 27/abr/2026.

## Visão geral

O Saúde Pet é um PWA mobile-first que conecta **tutores de pets** com **veterinários** para atendimento domiciliar/teleconsulta, modelo Uber, com painel **admin** web para curadoria. É o caso real mais completo já construído no Flow182 (~30 iterações de chat) e serve como **gold standard** para qualquer marketplace 2-sided.

Este documento é a **decomposição estruturada** do que foi entregue, organizada para que o Builder possa instanciar marketplaces similares (PetCare, FreelaTask, HomeCare, AulaParticular etc.) trocando apenas vocabulário e regras de match.

## Mapeamento ao template "SaaS Marketplace"

| Componente do template | Implementação no Saúde Pet |
|---|---|
| Dual-role auth | Tutor + Veterinário + Admin (3 roles) |
| Catálogo de oferta | Lista de veterinários online com filtros |
| Solicitação de demanda | `Atendimento` (emergência / domiciliar / teleorientação) |
| Lógica de match | First-come-first-served entre vets online |
| Chat em tempo real | Subscriptions na entidade `Atendimento.mensagens` |
| Avaliação bilateral | `Avaliacao` (tutor→vet) + `AvaliacaoTutor` (vet→tutor) |
| Pagamento split | `Pagamento` com 80/20 (vet/app) |
| Status flow | 9 status do atendimento (procurando → finalizado / cancelado / nao_compareceu) |
| Curadoria admin | AdminWeb com aprovação, pausa, revogação, repasses |

## 8 Entidades canônicas

### 1. PerfilUsuario

```
id (uuid)
usuario_id (uuid → users.id)
tipo_usuario: tutor | veterinario | admin
nome, email, telefone, cidade
foto_perfil, foto_capa
sobre_mim (text)        -- bio livre
bio_curta (varchar 50)  -- exibida no perfil público
created_at, updated_at
```

### 2. Pet

```
id (uuid), tutor_id (uuid → users.id)
nome, tipo, raca, idade, peso, sexo
foto, cartao_vacina_url, microchip
alergias, medicamentos_continuos, condicoes_preexistentes, historico_saude
```

### 3. Veterinario

```
id (uuid), usuario_id (uuid → users.id)
crmv, especialidade, tipos_atendimento (jsonb: consultas/vacinas/microchipagem/teleorientacao/emergencias)
veiculo: carro | moto | ambos | nenhum
aprovado_admin (bool), pausado (bool), bloqueado (bool)
online (bool), latitude, longitude
avaliacao_media (numeric), total_atendimentos (int)
horarios (jsonb seg-dom + janelas), valores (jsonb completo: consultas/vacinas/teleorientacao)
pix_tipo, pix_chave, emite_nf (bool)
doc_rg, doc_selfie, doc_comprovante, doc_crmv (urls)
docs_enviados (bool)
sobre_mim (text), galeria (jsonb urls)
```

### 4. Atendimento

```
id (uuid), tutor_id, veterinario_id, pet_id
tipo_atendimento: emergencia | consulta_domiciliar | teleorientacao
servicos_adicionais (jsonb)
status: aguardando_aprovacao_vet | procurando_veterinario | veterinario_encontrado
      | a_caminho | chegou | atendimento_em_andamento
      | finalizado | cancelado | nao_compareceu
data_agendada, hora_agendada (para agendamentos)
localizacao_cliente (text + lat/lng)
valor_estimado (numeric)
mensagens (jsonb array: {autor, texto, foto_url, hora})
foto_atendimento_url           -- vet anexa para finalizar
prescricao_url, prescricao_crmv, prescricao_data, prescricao_vet_nome
prescricao_digital (jsonb: medicamentos[], instrucoes, data_emissao)
created_at
```

### 5. Avaliacao (tutor → vet)

```
id, atendimento_id, veterinario_id
nota (1-5), comentario, created_at
```

### 6. AvaliacaoTutor (vet → tutor)

```
id, atendimento_id, tutor_id, veterinario_id, veterinario_nome
nota (1-5), comentario, created_at
```

### 7. Pagamento

```
id, atendimento_id, tutor_id, veterinario_id
valor_total, taxa_app (20%), valor_repasse (80%)
metodo: pix | cartao
status: pendente | aprovado | repassado | reembolsado
cupom_aplicado, valor_desconto
created_at, repassado_em
```

### 8. Prontuario

```
id, pet_id, veterinario_id, atendimento_id
data, peso, temperatura, diagnostico, tratamento
vacinas (jsonb), retorno (date), observacoes
created_at
```

## Páginas — 30 totais em 6 grupos

### Grupo 1 — Auth & Onboarding (3)
- `Home` (login + cadastre-se + esqueci-senha)
- `Onboarding` (escolha de role + cadastro Tutor / Veterinário com campos completos)
- `TutorialOnboarding` (overlay primeira entrada com mascote 3D)

### Grupo 2 — Tutor (10)
- `TutorDashboard` (CTA chamar vet, próximas consultas, histórico, dicas, atendimento ativo)
- `SolicitarAtendimento` (3 steps: tipo → endereço/descrição → vet com mapa+filtros)
- `Pagamento` (checkout: cupom, Pix/Cartão, resumo)
- `AcompanhamentoAtendimento` (status visual + chat + avaliação obrigatória ao final)
- `MeusPets` (CRUD pet com foto, vacinas, sexo, saúde)
- `Agendamentos` (4 steps: tipo → data/hora → serviços → vet+filtros)
- `MensagensTutor` (lista conversas + chat com foto)
- `HistoricoTutor` (lista + ver prescrição + avaliar pendentes)
- `PerfilTutor` (edit: foto, capa, sobre-mim, sair)
- `PerfilPublicoTutor` (visão pública: bio curta, galeria, avaliações, stats)
- `PagamentoTutor` (histórico do tutor: quantidade de atendimentos)

### Grupo 3 — Veterinário (10)
- `VetDashboard` (botão online central, agendamentos pendentes destacados, próximas, histórico (3+ver-mais), saldo, dicas, NotificacoesPush, ClubeVet teaser)
- `VetAtendimento` (atendimento ativo: cheguei → iniciar → finalizar com foto+avaliação obrigatória)
- `AgendamentosVet` (lista de agendamentos recebidos com aprovar/recusar)
- `MensagensVet` (espelho de MensagensTutor)
- `HistoricoVet` (lista + anexar prescrição + avaliar tutor pendente)
- `PerfilVetEdit` (edit: foto, capa, sobre-mim, galeria, link público)
- `PerfilVeterinario` (visão pública: foto, CRMV, bio curta, avaliações com paginação, sem tabela de preços)
- `ConfiguracoesVet` (5 tabs: Documentação / Horários&Valores / Dados Bancários (PIX) / Senha / App)
- `PagamentoVet` (saldo + receber comissão com aviso 72h)
- `EstatisticasVet` (gráficos ganhos, distribuição de avaliações, pets recentes)
- `Prontuario` (registro clínico do pet por consulta)
- `ClubeVet` (área premium roxo+dourado — teaser "Em breve")

### Grupo 4 — Admin (1 página com tabs)
- `AdminWeb` — desktop full-width, sidebar fixa, tabs:
  - Dashboard inicial (saudação por horário, KPIs, meta diária, pódio top-3, baixo desempenho em vermelho, crescimento por período, deletados, pausados, bloqueados, sem cadastro)
  - Veterinários (busca + ações: ver perfil, pausar, revogar)
  - Tutores (busca + ações)
  - Atendimentos (filtro data+serviço + Reportar via WhatsApp + Ver Prescrição)
  - Avaliações
  - Pagamentos (resumo financeiro + Repassar + Reembolsar)
  - Configurações (modo escuro, PIX da empresa, alterar senha, regras, política)

### Grupo 5 — Compartilhadas (3)
- `Configuracoes` (tutor: localização, push, regras, dicas, privacidade, modo escuro, alterar senha, deletar conta)
- `Layout` (safe-area, dark mode auto+manual, motion routes, user-select, bottom-nav padding)
- `Mensagens` (router que despacha para MensagensTutor / MensagensVet)

### Grupo 6 — Modais & Componentes domain (12)
- `BottomNavTutor` (Início, Mensagens, Pets, Perfil)
- `BottomNavVet` (Início, Stats, Agenda, Perfil, Clube)
- `MenuHamburguer` (tutor)
- `MenuVet` (vet, com badge de mensagens não lidas + Suporte WhatsApp)
- `TutorialOnboarding` (slides com mascote 3D)
- `NotificacoesPush` (Notification API + toast in-app + localStorage queue)
- `NotificacoesTutor` (banner in-app específico tutor)
- `NaoCompareceuBanner` (consultas perdidas com Reagendar/Cancelar)
- `PullToRefresh` (gesto nativo)
- `MapaVetsDisponiveis` (Leaflet + OSM)
- `AvaliacaoModal` / `AvaliacaoTutorModal` (estrelas + comentário)
- `PrescricaoModal` (upload PDF/imagem + selo CRMV) e `PrescricaoDigitalModal` (form medicamentos)

## 12 Blocos UI extraídos para a Component Library

| # | Bloco | Saúde Pet usa em | Reusável em |
|---|---|---|---|
| 1 | DualRoleAuth | Onboarding + Home | qualquer marketplace 2-sided |
| 2 | StatusFlowVisual | AcompanhamentoAtendimento | qualquer pedido (delivery, freela) |
| 3 | RealtimeChatInline | Mensagens + Acompanhamento | suporte, atendimento |
| 4 | RatingBidirectional | Avaliacao + AvaliacaoTutor | qualquer marketplace |
| 5 | PaymentSplitCheckout | Pagamento | comissão app |
| 6 | OnlineToggleGated | VetDashboard (gated por docs+aprovação) | profissional sob demanda |
| 7 | DashboardKPIWithGoal | AdminWeb / EstatisticasVet | qualquer painel operacional |
| 8 | ProfilePublicEditable | PerfilTutor / PerfilVet | rede social, marketplace |
| 9 | NotificationCenter | NotificacoesPush | qualquer app |
| 10 | DocumentVerification | ConfiguracoesVet → Documentação | KYC, onboarding profissional |
| 11 | ScheduleAndPricing | ConfiguracoesVet → Horários&Valores | profissional sob demanda |
| 12 | MapAvailability | MapaVetsDisponiveis | delivery, ride-hailing, atendimento local |

## Tabela feature → entidade → página → bloco

| Feature | Entidade | Página | Bloco |
|---|---|---|---|
| Cadastro dual | PerfilUsuario, Veterinario | Onboarding | DualRoleAuth |
| Solicitar atendimento | Atendimento | SolicitarAtendimento | StatusFlowVisual, MapAvailability |
| Match first-come | Atendimento (status) | VetDashboard | OnlineToggleGated |
| Pagamento | Pagamento | Pagamento | PaymentSplitCheckout |
| Acompanhamento | Atendimento | AcompanhamentoAtendimento | StatusFlowVisual, RealtimeChatInline |
| Avaliação bilateral | Avaliacao, AvaliacaoTutor | AcompanhamentoAtendimento, HistoricoVet | RatingBidirectional |
| Prescrição | Atendimento (prescricao_*) | AcompanhamentoAtendimento, HistoricoTutor | PrescricaoDigitalModal |
| Curadoria vet | Veterinario (aprovado, pausado) | AdminWeb → Veterinários | DocumentVerification |
| Repasse | Pagamento (status) | AdminWeb → Pagamentos | PaymentSplitCheckout |
| Estatísticas vet | Pagamento, Atendimento, Avaliacao | EstatisticasVet | DashboardKPIWithGoal |
| Prontuário | Prontuario | Prontuario | (form padrão) |

## Diferenciais de produto extraídos do caso

1. **Tutorial primeira entrada** — overlay com mascote 3D (não emojis Apple) por role.
2. **Dicas diárias** — banner turquesa com tip rotativa por dia.
3. **Status com gating de gating** — vet só fica online se: aprovado + horários + valores + docs + dados bancários.
4. **No-show automático** — atendimento com `agendado` >1h passou vira `nao_compareceu` ao recarregar dashboard.
5. **Avaliação obrigatória bilateral** — sheet sem botão fechar ao finalizar, dos dois lados.
6. **AdminWeb full-width** — exceção do Layout `max-w-lg` (regra documentada em ANTIPADROES).

## Como instanciar este template

Quando o usuário pedir "marketplace de freelas" ou similar:

1. Builder reconhece padrão "2-sided com solicitação imediata + agendada".
2. Carrega este template como base.
3. Renomeia entidades (Pet → Tarefa, Veterinario → Freela etc.).
4. Mantém os 12 blocos UI 1:1.
5. Ajusta status flow se necessário (pode reduzir de 9 para 6).
6. Reconfigura paleta e copy via Plan na fase Discovery.

## Referências cruzadas

- `CHAT_PLAYBOOK.md` — fluxo que produziu este caso.
- `GOVERNANCA.md` — regras seguidas durante construção.
- `CHECKLIST_CHAT.md` — checklist que validou cada turno.
- `ANTIPADROES.md` — erros cometidos no transcript que esta spec previne.
- `docs/Exemplo de um chat.md` — transcript bruto.
- `docs/Fase 01- Core ou Builder` — onde os templates e blocos vivem.
- `docs/Fase 26 - Template marketplace.md` — quando o código vira marketplace público.
