# LabQueue — Sistema de Controle de Atendimento em Filas

Frontend Angular 17 (standalone) para gerenciamento de filas em laboratórios médicos.

---

## Pré-requisitos

- **Node.js** ≥ 18
- **npm** ≥ 9
- **Angular CLI** 17: `npm install -g @angular/cli@17`

---

## Instalação e execução

```bash
# 1. Instalar dependências
npm install

# 2. Subir servidor de desenvolvimento
ng serve

# 3. Acessar no navegador
http://localhost:4200
```

---

## Estrutura do projeto

```
src/
├── main.ts                         # Bootstrap standalone
├── index.html
├── styles.css                      # Design tokens globais
└── app/
    ├── app.component.ts            # Shell + navegação
    ├── app.config.ts               # provideRouter, provideAnimations
    ├── app.routes.ts               # Lazy-loaded routes
    ├── models/
    │   └── queue.model.ts          # Ticket, Guiche, DailyReport, MonthlyReport
    ├── services/
    │   └── queue.service.ts        # Toda a lógica de negócio (signals)
    └── components/
        ├── totem/                  # AC – Emissão de senhas
        ├── panel/                  # Painel público (últimas 5 chamadas)
        ├── attendant/              # AA – Abertura/encerramento + chamada
        └── reports/                # Relatórios diário, mensal, detalhe, TM
```

---

## Rotas

| Rota          | Componente   | Agente | Descrição                                      |
|---------------|--------------|--------|------------------------------------------------|
| `/totem`      | Totem        | AC     | Emite senha SP / SE / SG                       |
| `/panel`      | Panel        | Painel | Exibe últimas 5 chamadas + status dos guichês  |
| `/attendant`  | Attendant    | AA     | Abre expediente, chama próximos, vê log        |
| `/reports`    | Reports      | AS/AA  | Relatórios diário, mensal, detalhe e TM        |

---

## Regras de negócio implementadas

### Tipos de senha
| Tipo | TM Base | Variação | Prioridade |
|------|---------|----------|------------|
| SP – Prioritária | 15 min | ±5 min uniforme | Máxima |
| SG – Geral | 5 min | ±3 min uniforme | Mínima |
| SE – Exames | 1 min (95%) / 5 min (5%) | — | Intermediária |

### Rotação de chamadas
```
[SP] → [SE | SG] → [SP] → [SE | SG] → ...
```
- Após SP: tenta SE primeiro, depois SG.
- SE tem precedência sobre SG.
- SG só é chamada quando não há SP nem SE.

### Expediente
- Abre: **07:00** | Fecha: **17:00**
- Senhas restantes ao fechar são **descartadas** (campo `cancelled: true`).
- Um **relatório diário** é gerado automaticamente ao encerrar.

### Descarte automático (no-show)
5% das senhas emitidas são automaticamente descartadas — entram em `allTickets` com `discarded: true` e **não entram na fila**.

### Numeração de senhas
Formato: `YYMMDD-PPSQ`  
Exemplo: `250604-SP03` → dia 04/06/2025, Prioritária, sequência 3.

### Guichês
- 3 guichês, todos polivalentes (atendem qualquer tipo).
- Barra de progresso em tempo real baseada no TM simulado.

---

## Relógio simulado

O sistema usa um **relógio simulado** (1 segundo real = 1 minuto simulado) para permitir testar o fluxo completo sem esperar 10 horas.  
Ajuste a constante `tickClock` em `queue.service.ts` para variar a velocidade.

---

## Integração com backend (Node.js + MySQL 8)

O serviço `QueueService` está preparado para substituição das chamadas locais por requisições HTTP. Para integrar:

1. Injete `HttpClient` no serviço.
2. Substitua os `signal.update` por chamadas `this.http.post/get`.
3. Persista `Ticket` e `DailyReport` nas tabelas MySQL conforme o modelo de dados.

### Sugestão de tabelas

```sql
CREATE TABLE tickets (
  id           VARCHAR(20) PRIMARY KEY,
  type         ENUM('SP','SG','SE') NOT NULL,
  sequence     INT NOT NULL,
  issued_at    DATETIME NOT NULL,
  called_at    DATETIME,
  attended_at  DATETIME,
  finished_at  DATETIME,
  guiche       TINYINT,
  discarded    BOOLEAN DEFAULT FALSE,
  cancelled    BOOLEAN DEFAULT FALSE
);

CREATE TABLE daily_reports (
  report_date   DATE PRIMARY KEY,
  total_issued  INT, total_attended INT,
  sp_issued INT, sp_attended INT,
  se_issued INT, se_attended INT,
  sg_issued INT, sg_attended INT,
  avg_tm_sp DECIMAL(5,2),
  avg_tm_sg DECIMAL(5,2),
  avg_tm_se DECIMAL(5,2)
);
```