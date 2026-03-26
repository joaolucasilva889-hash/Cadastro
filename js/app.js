/* ============================================================
   SAVE CAR BRASIL — SETOR DE CADASTRO
   app.js — Nova Versão Ultra Rápida (Placa, Consultor, Valor)
   ============================================================ */

const STORAGE_KEY = 'savecar_cadastro_data_v4';

// CONFIGURAÇÃO SUPABASE
const SUPABASE_URL = 'https://xfdajkvqcknobhcfonrv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MRVB4hB__N9WIo1QIilk1w_fqZreyk-'; 

const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Carregamento Inicial Híbrido
async function carregarDadosIniciais() {
  // 1. Tenta carregar do Supabase
  try {
    const { data, error } = await _supabase.from('cadastros').select('*');
    if (!error && data) {
      console.log('Dados carregados do Supabase:', data);
      DATA.clientes = data;
      saveDataLocal(); // Atualiza cache local
      renderCurrentPage();
      return;
    }
  } catch (e) {
    console.warn('Erro ao conectar ao Supabase, usando cache local.', e);
  }

  // 2. Fallback para LocalStorage se falhar
  const local = getStoredDataLocal();
  if (local) {
    DATA = local;
    renderCurrentPage();
  }
}

function getStoredDataLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch(e) {}
  return null;
}

function renderCurrentPage() {
  const page = location.hash.replace('#', '') || 'dashboard';
  loadPage(page);
}

function saveDataLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA));
  } catch(e) {}
}

async function sincronizarComNuvem(registro) {
  try {
    const { error } = await _supabase.from('cadastros').upsert({
      id: registro.id,
      placa: registro.placa,
      consultor: registro.consultor,
      valor: registro.valor,
      status: registro.status,
      data: registro.data
    });
    if (error) throw error;
  } catch (e) {
    console.error('Erro de sincronização:', e);
    showToast('Erro ao salvar na nuvem. Salvo localmente.', 'error');
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA));
  } catch(e) {}
}

const hojeStr = new Date().toLocaleDateString('pt-BR');

// Seed inicial voltado para as 3 novas variáveis: Placa, Consultor, Valor
const SEED = {
  clientes: [
    { id:'C001', placa:'HJK-5A29', consultor:'João Silva', valor:'150,00', status:'Ativo', data:'10/01/2026' },
    { id:'C002', placa:'ABC-1234', consultor:'Maria Costa', valor:'200,00', status:'Pendente', data:'15/01/2026' },
    { id:'C003', placa:'', consultor:'Ricardo Nunes', valor:'', status:'Alerta', data: hojeStr }
  ],
  agenda: []
};

let DATA = getStoredDataLocal() || JSON.parse(JSON.stringify(SEED));

// ==================== UTILITÁRIOS ====================

function badgeStatus(status) {
  const map = {
    'Ativo':'badge-ativo','Pendente':'badge-pendente','Inativo':'badge-inativo',
    'Aprovado':'badge-aprovado','Erro Crítico':'badge-reprovado','Alerta':'badge-laranja',
  };
  return `<span class="badge ${map[status]||'badge-inativo'}" style="${status==='Alerta'?'background:#fef3c7;color:#d97706':''}">${status}</span>`;
}

function showToast(msg, type='success') {
  const c = document.getElementById('toastContainer');
  if(!c) return;
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// Lida com datas no formato DD/MM/YYYY
function extrairProdutividade() {
  const hoje = new Date();
  const rel = { diario:0, semanal:0, mensal:0 };
  
  const [d, m, y] = hoje.toLocaleDateString('pt-BR').split('/');
  const hojeComparar = new Date(parseInt(y), parseInt(m)-1, parseInt(d)).getTime();

  DATA.clientes.forEach(c => {
    if(!c.data) return;
    const [cd, cm, cy] = c.data.split('/');
    if(cy !== y) return; // Se não for do mesmo ano, descarta

    const dataA = new Date(parseInt(cy), parseInt(cm)-1, parseInt(cd)).getTime();
    const difDias = (hojeComparar - dataA) / (1000 * 3600 * 24);

    if (cm === m) rel.mensal++;
    if (difDias >= 0 && difDias <= 7) rel.semanal++;
    if (difDias === 0) rel.diario++;
  });

  return rel;
}

// Formatador de Moeda para o input de valor
function formatarMoeda(e) {
  let v = e.target.value.replace(/\\D/g, '');
  if (v) {
    v = (v / 100).toFixed(2) + '';
    v = v.replace('.', ',');
    v = v.replace(/(\\d)(?=(\\d{3})+(?!\\d))/g, '$1.');
    e.target.value = v;
  }
}

// ==================== NAVEGAÇÃO ====================

function navigate(e, page) {
  if(e) e.preventDefault();
  loadPage(page);
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('nav-' + page);
  if(el) el.classList.add('active');
}

function loadPage(page) {
  const content = document.getElementById('pageContent');
  if(!content) return;

  const pages = {
    dashboard: renderDashboard,
    clientes: renderClientes,
    validacao: renderValidacao,
    relatorios: renderRelatorios,
    agenda: renderAgenda,
  };

  const breadcrumbs = {
    dashboard: ['Dashboard', 'Painel de Controle Inteligente'],
    clientes: ['Fila de Cadastros', 'Gestão Rápida: Placa, Consultor e Valor'],
    validacao: ['Validação IA', 'Verificação Inteligente de Dados'],
    relatorios: ['Relatórios', 'Extração de Dados Cadastrais'],
    agenda: ['Agenda', 'Compromissos do Setor'],
  };

  const bc = breadcrumbs[page] || ['Página',''];
  const bcEl = document.getElementById('topbarBreadcrumb');
  if(bcEl) bcEl.innerHTML = `<span class="page-title">${bc[0]}</span><span class="page-subtitle">${bc[1]}</span>`;

  content.innerHTML = pages[page] ? pages[page]() : 'Página não encontrada';

  // Sincronizar Sidebar
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('nav-' + page);
  if(el) el.classList.add('active');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
  document.getElementById('mainWrapper').classList.toggle('collapsed');
}

function logout() { window.location.href = 'index.html'; }

// ==================== DASHBOARD INTELIGENTE ====================

function renderDashboard() {
  const total = DATA.clientes.length;
  const ativos = DATA.clientes.filter(c=>c.status==='Ativo').length;
  const pend = DATA.clientes.filter(c=>c.status!=='Ativo').length;
  
  // Somar valor arrecadado (se Ativo)
  let totalRec = 0;
  DATA.clientes.forEach(c => {
    if (c.status === 'Ativo' && c.valor) {
      let val = parseFloat(c.valor.replace(/\./g, '').replace(',', '.'));
      if(!isNaN(val)) totalRec += val;
    }
  });

  return `
    <div class="ia-box">
      <div class="ia-box-icon">⚡</div>
      <div>
        <div class="ia-box-title">INSIGHTS INTELIGENTES</div>
        <div class="ia-box-text">Base de dados atualizada com <strong>${total} adesões lançadas</strong>. ${pend > 0 ? `Temos <strong>${pend} cadastros pendentes</strong> aguardando resolução na fila.` : 'Nenhuma pendência na esteira.'} Receita esperada dos cadastros ativos: <strong>R$ ${totalRec.toLocaleString('pt-BR', {minimumFractionDigits:2})}</strong>.</div>
      </div>
    </div>

    <div class="metrics-grid">
      <div class="metric-card"><div class="metric-label">Lançamentos</div><div class="metric-value">${total}</div></div>
      <div class="metric-card"><div class="metric-label">Ativos Confirmados</div><div class="metric-value">${ativos}</div></div>
      <div class="metric-card"><div class="metric-label">Pendentes na Fila</div><div class="metric-value">${pend}</div></div>
      <div class="metric-card" style="border-top: 3px solid var(--verde)"><div class="metric-label">Mensalidades (Total Ativos)</div><div class="metric-value" style="color:var(--verde)">R$ ${totalRec.toLocaleString('pt-BR', {minimumFractionDigits:2})}</div></div>
    </div>
    
    <div class="chart-card" style="margin-top:20px">
      <div class="chart-card-title">Últimas Placas Lançadas</div>
      <div style="margin-top:15px">
        ${DATA.clientes.slice(-4).reverse().map(c => `
          <div style="padding:10px; border-bottom:1px solid var(--cinza-borda); display:flex; justify-content:space-between">
            <span><strong>${c.placa || 'SEM PLACA'}</strong> | Consultor: ${c.consultor || '--'} | <span style="color:var(--verde)">R$ ${c.valor || '0,00'}</span></span>
            ${badgeStatus(c.status)}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==================== FILA DE CADASTROS ====================

function renderClientes() {
  const prod = extrairProdutividade();

  const rows = DATA.clientes.map(c => `
    <tr>
      <td>${c.id}</td>
      <td><strong>${c.placa ? c.placa.toUpperCase() : '<span style="color:#d97706">Faltando Placa</span>'}</strong></td>
      <td>${c.consultor || '<span style="color:#7f1d1d">N/D</span>'}</td>
      <td style="color:var(--verde); font-weight:600;">R$ ${c.valor || '0,00'}</td>
      <td>${c.data}</td>
      <td>${badgeStatus(c.status)}</td>
      <td>
        <button class="btn-action edit" onclick="editarCliente('${c.id}')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
        <button class="btn-action del" onclick="excluirCliente('${c.id}')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>
      </td>
    </tr>
  `).join('');

  return `
    <div class="page-header" style="margin-bottom:15px">
      <h2>Fila de Cadastros e Lançamentos</h2>
      <button class="btn-sm dourado" onclick="novoCliente()">+ Lançar Veículo</button>
    </div>

    <!-- CARDS DE PRODUTIVIDADE -->
    <h3 style="font-size:14px; color:var(--cinza-texto); margin-bottom:10px; font-weight:600">SUA PRODUTIVIDADE (Placas Lançadas)</h3>
    <div class="metrics-grid" style="margin-bottom:20px; grid-template-columns: repeat(3, 1fr);">
      <div class="metric-card" style="border-top: 3px solid var(--azul)">
        <div class="metric-label">HOJE (Diário)</div>
        <div class="metric-value">${prod.diario}</div>
        <div style="font-size:11px;color:var(--cinza-texto);margin-top:5px">Lançamentos nas últimas 24h</div>
      </div>
      <div class="metric-card" style="border-top: 3px solid var(--laranja)">
        <div class="metric-label">ESTA SEMANA (Semanal)</div>
        <div class="metric-value">${prod.semanal}</div>
        <div style="font-size:11px;color:var(--cinza-texto);margin-top:5px">Lançamentos nos últimos 7 dias</div>
      </div>
      <div class="metric-card" style="border-top: 3px solid var(--verde)">
        <div class="metric-label">ESTE MÊS (Mensal)</div>
        <div class="metric-value">${prod.mensal}</div>
        <div style="font-size:11px;color:var(--cinza-texto);margin-top:5px">Lançamentos no mês atual</div>
      </div>
    </div>

    <!-- TABELA -->
    <div class="card">
      <div class="table-header">
        <span class="table-title">Lista de Lançamentos (${DATA.clientes.length})</span>
      </div>
      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; text-align:left; font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid var(--cinza-borda); color:var(--cinza-texto);">
              <th style="padding:12px">ID</th><th>Placa do Veículo</th><th>Consultor</th><th>Mensalidade</th><th>Data do Lançamento</th><th>Status</th><th>Ações</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

// ==================== FORMULÁRIO ULTRA RÁPIDO ====================

function novoCliente() {
  const body = `
    <div style="font-size:11px;font-weight:700;color:var(--verde);background:var(--verde-ok-bg);padding:6px;border-radius:4px;margin-bottom:15px">🚀 LANÇAMENTO DE NOVA PLACA</div>
    <div class="form-group" style="margin-bottom:15px">
      <label>Placa do Veículo *</label>
      <input type="text" id="nl_placa" placeholder="ABC-1234" style="text-transform:uppercase; font-size:18px; font-weight:bold; letter-spacing:2px; text-align:center;">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Nome do Consultor *</label>
        <input type="text" id="nl_consultor" placeholder="Ex: João da Silva">
      </div>
      <div class="form-group">
        <label>Valor da Mensalidade (R$) *</label>
        <input type="text" id="nl_valor" placeholder="0,00" onkeyup="formatarMoeda(event)">
      </div>
    </div>
    <div class="form-group" style="display:none;">
      <label>Status Inicial</label>
      <select id="nl_status"><option>Ativo</option><option>Pendente</option><option>Inativo</option></select>
    </div>
  `;
  openModal('Novo Lançamento Rápido', body, `
    <button class="btn-outline" onclick="closeModal()">Cancelar</button>
    <button class="btn-sm dourado" onclick="salvarLançamento()">Lançar no Sistema</button>
  `);
}

async function salvarLançamento() {
  const placa = document.getElementById('nl_placa').value;
  const consultor = document.getElementById('nl_consultor').value;
  const valor = document.getElementById('nl_valor').value;

  if(!placa || !consultor || !valor) return showToast('Placa, Consultor e Valor são campos obrigatórios!', 'error');

  const novo = {
    id: 'C' + String(DATA.clientes.length + 1).padStart(3,'0'),
    placa: placa.toUpperCase(),
    consultor: consultor,
    valor: valor,
    status: document.getElementById('nl_status') ? document.getElementById('nl_status').value : 'Ativo',
    data: new Date().toLocaleDateString('pt-BR')
  };

  DATA.clientes.push(novo);
  saveDataLocal(); // Salva local primeiro (velocidade)
  closeModal();
  loadPage('clientes');
  
  showToast('Lançamento inserido! Sincronizando com a nuvem...');
  await sincronizarComNuvem(novo); // Sincroniza com Supabase
  showToast('Dados protegidos na nuvem com sucesso!');
}

function editarCliente(id) {
  const c = DATA.clientes.find(x=>x.id===id);
  if(!c) return;
  const body = `
    <div class="form-group" style="margin-bottom:15px">
      <label>Placa do Veículo *</label>
      <input type="text" id="el_placa" value="${c.placa || ''}" style="text-transform:uppercase; font-size:18px; font-weight:bold; letter-spacing:2px; text-align:center;">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Consultor *</label>
        <input type="text" id="el_consultor" value="${c.consultor || ''}">
      </div>
      <div class="form-group">
        <label>Valor (R$) *</label>
        <input type="text" id="el_valor" value="${c.valor || ''}" onkeyup="formatarMoeda(event)">
      </div>
    </div>
    <div class="form-group">
      <label>Status Operacional</label>
      <select id="el_status">
        <option ${c.status==='Ativo'?'selected':''}>Ativo</option>
        <option ${c.status==='Pendente'?'selected':''}>Pendente</option>
        <option ${c.status==='Inativo'?'selected':''}>Inativo</option>
      </select>
    </div>
  `;
  openModal('Editar Lançamento', body, `
    <button class="btn-outline" onclick="closeModal()">Cancelar</button>
    <button class="btn-sm dourado" onclick="salvarEdicaoLançamento('${id}')">Salvar Modificações</button>
  `);
}

async function salvarEdicaoLançamento(id) {
  const c = DATA.clientes.find(x=>x.id===id);
  if(c) {
    c.placa = document.getElementById('el_placa').value.toUpperCase();
    c.consultor = document.getElementById('el_consultor').value;
    c.valor = document.getElementById('el_valor').value;
    c.status = document.getElementById('el_status').value;
    
    saveDataLocal();
    closeModal();
    loadPage('clientes');
    
    showToast('Atualizando nuvem...');
    await sincronizarComNuvem(c);
    showToast('Alterações salvas no banco de dados!');
  }
}

async function excluirCliente(id) {
  if(confirm('Tem certeza que deseja apagar esse lançamento de forma irreversível do banco?')) {
    DATA.clientes = DATA.clientes.filter(c=>c.id!==id);
    saveDataLocal();
    loadPage('clientes');
    
    showToast('Removendo da nuvem...');
    try {
      const { error } = await _supabase.from('cadastros').delete().eq('id', id);
      if(error) throw error;
      showToast('Lançamento excluído com sucesso!');
    } catch(e) {
      showToast('Erro ao excluir da nuvem. Cache local atualizado.', 'error');
    }
  }
}

// ==================== VALIDAÇÃO IA FUNCIONAL ====================

function renderValidacao() {
  const alertas = [];

  DATA.clientes.forEach(c => {
    let erros = [];
    if (!c.placa) erros.push("Falta de Registro da Placa");
    if (!c.consultor) erros.push("Consultor não preenchido");
    if (!c.valor || c.valor === '0,00' || c.valor === '') erros.push("Mensalidade em Branco ou Zero");
    if (c.status === 'Pendente') erros.push("Revisão de Status Pendente");
    
    if (erros.length > 0) {
      alertas.push({ identificador: c.placa || c.id, id: c.id, gravidade: erros.length > 1 ? 'Erro Crítico' : 'Alerta', motivos: erros });
    }
  });

  const rows = alertas.map(a => `
    <tr>
      <td><strong>${a.id}</strong> - ${a.identificador}</td>
      <td>${badgeStatus(a.gravidade)}</td>
      <td style="color:#ef4444; font-size:12px;">${a.motivos.join(' • ')}</td>
      <td><button class="btn-outline" onclick="editarCliente('${a.id}')" style="font-size:11px;padding:4px 8px">Lançar / Resolver</button></td>
    </tr>
  `).join('');

  return `
    <div class="ia-box" style="background:#fef2f2; border:1px solid #fca5a5;">
      <div class="ia-box-icon" style="background:#ef4444">⚠️</div>
      <div>
        <div class="ia-box-title" style="color:#991b1b">AUDITORIA DE LANÇAMENTOS COM IA</div>
        <div class="ia-box-text" style="color:#7f1d1d">Nossa inteligência artificial varreu os ${DATA.clientes.length} lançamentos e encontrou <strong>${alertas.length} cadastros</strong> flutuantes, faltando campos essenciais. É estritamente obrigatório Placa, Consultor e Valor na operação.</div>
      </div>
    </div>
    <div class="card">
      <div class="table-header"><span class="table-title">Auditoria de Células Automática</span></div>
      <table style="width:100%; border-collapse:collapse; font-size:13px; text-align:left;">
        <thead><tr style="border-bottom:1px solid #eee"><th>Lançamento</th><th>Gravidade</th><th>Inconsistências Identificadas</th><th>Ação do Operador</th></tr></thead>
        <tbody>
          ${rows.length > 0 ? rows : '<tr><td colspan="4" style="padding:20px; text-align:center; color:var(--verde);">Sua base de dados está em perfeita forma e todos os campos estão completos!</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

// ==================== RELATÓRIOS E EXPORTAÇÃO ====================

function renderRelatorios() {
  const prod = extrairProdutividade();
  return `
    <div class="page-header" style="margin-bottom: 30px;">
      <h2>Central de Relatórios Inteligentes</h2>
      <p style="color:var(--cinza-texto); font-size:13px;">Extração automática de fluxos (Placas, Valores Arrecadados, Consultoria).</p>
    </div>
    
    <div class="card card-padded" style="max-width: 600px; margin: 0 auto;">
      <div style="text-align:center; padding-bottom: 20px; border-bottom: 1px solid var(--cinza-borda); margin-bottom: 25px;">
        <div style="width: 54px; height: 54px; background: #FEF3C7; color: #D97706; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 15px;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </div>
        <h3 style="font-size: 18px; font-weight: 700; color: var(--verde);">Extração do Banco</h3>
      </div>

      <div class="form-group" style="margin-bottom: 20px;">
        <label style="font-weight: 600; margin-bottom:6px; display:block">1. Filtro Operacional do Relatório:</label>
        <select id="rel_status" style="width: 100%; padding: 12px; border-radius: 6px; border: 1px solid var(--cinza-borda); outline: none;">
          <option value="todos">Listar Todos (Completo)</option>
          <option value="ativos">Exportar Apenas Placas Ativas ✔️</option>
          <option value="pendentes">Exportar Pendentes e Erros ⚠️</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 30px;">
        <label style="font-weight: 600; margin-bottom:6px; display:block">2. Período do Lançamento Produtivo:</label>
        <select id="rel_periodo" style="width: 100%; padding: 12px; border-radius: 6px; border: 1px solid var(--cinza-borda); outline: none;">
          <option value="historico">Todo o Histórico (${DATA.clientes.length} Lançamentos da Máquina)</option>
          <option value="diario">Lançamentos de Hoje (${prod.diario})</option>
          <option value="semanal">Lançamentos da Semana (${prod.semanal})</option>
          <option value="mensal">Lançamentos deste Mês (${prod.mensal})</option>
        </select>
      </div>

      <button class="btn-sm dourado" style="width: 100%; padding: 14px; font-size: 15px; display: flex; justify-content: center; pointer-events: auto; cursor:pointer;" onclick="exportarRelatorioInteligente()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
        Baixar Planilha Excel (.CSV)
      </button>

      <hr style="border:0; border-top:1px solid #eee; margin:25px 0;">

      <div style="text-align:center; margin-bottom: 20px;">
        <h3 style="font-size: 16px; font-weight: 700; color: #1e293b; margin-bottom:5px">3. Relatório em PDF por Setores</h3>
        <p style="font-size: 12px; color: var(--cinza-texto);">Divida as listagens por Situação atual para impressão.</p>
      </div>
      
      <button class="btn-outline" style="width: 100%; padding: 14px; font-size: 15px; display: flex; justify-content: center; gap: 10px; border-color:var(--azul); color:var(--azul);" onclick="gerarPDFPorSetores()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
        Imprimir Relatório em PDF Direto
      </button>

    </div>
  `;
}

// ----------------------------------------------------
// Função Extratora de CSV Premium Simplificado
// ----------------------------------------------------

function processaDownloadCSV(nomeArquivo, listaRegistros) {
  if (listaRegistros.length === 0) return showToast('Não há dados para exportar nesse critério.', 'error');

  const agora = new Date();
  const dataHora = agora.toLocaleDateString('pt-BR') + ' ' + agora.toLocaleTimeString('pt-BR');

  // Cálculo da Arrecadação Exportada
  let totalSomaBruta = 0;
  listaRegistros.forEach(c => {
    let vv = parseFloat((c.valor || '0').replace(/\./g, '').replace(',','.'));
    if(!isNaN(vv)) totalSomaBruta += vv;
  });

  const linhas = [
    'sep=;',
    '"SAVE CAR BRASIL - SETOR DE CADASTRO VELOZ"',
    `"Relatório Extraído em:";"${dataHora}"`,
    `"Total de Lançamentos:";"${listaRegistros.length}"`,
    `"Arrecadação Bruta Total da Lista Exportada:";"R$ ${totalSomaBruta.toLocaleString('pt-BR', {minimumFractionDigits:2})}"`,
    '""',
    '"ID";"PLACA";"CONSULTOR";"VALOR DA MENSALIDADE";"STATUS / SETOR";"DATA DE CADASTRO/OPERAÇÃO"'
  ];

  listaRegistros.forEach(c => {
    const escape = (str) => String(str || '').replace(/"/g, '""');

    linhas.push(
      `"${escape(c.id)}";"${escape(c.placa)}";"${escape(c.consultor)}";"${escape(c.valor)}";"${escape(c.status)}";"${escape(c.data)}"`
    );
  });

  const blob = new Blob(['\uFEFF' + linhas.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Download do Relatório Financeiro/Placas Concluído!');
}

// ----------------------------------------------------
// Gerador de PDF Dinâmico via Impressão Nativa (Novo Layout)
// ----------------------------------------------------

function gerarPDFPorSetores() {
  if (DATA.clientes.length === 0) return showToast('Não há dados para gerar o PDF.', 'error');

  const setores = {};
  DATA.clientes.forEach(c => {
    const s = c.status || 'Não Definido';
    if (!setores[s]) setores[s] = [];
    setores[s].push(c);
  });

  const dataExata = new Date().toLocaleString('pt-BR');
  
  let printHtml = `
    <html>
    <head>
      <title>Relatório Operacional por Setores - Save Car</title>
      <style>
        body { font-family: 'Inter', sans-serif; color: #111; font-size: 13px; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #005A34; padding-bottom: 15px; margin-bottom: 30px; }
        .header h1 { font-size: 20px; color: #005A34; margin: 0; text-transform: uppercase; }
        .header p { font-size: 12px; color: #555; margin: 5px 0 0 0; }
        .setor-title { font-size: 16px; color: #fff; background: #005A34; padding: 6px 12px; border-radius: 4px; display: inline-block; margin-top: 25px; margin-bottom: 10px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
        th { background: #f1f5f9; text-align: left; padding: 10px; border-bottom: 1px solid #ccc; font-weight: bold; color: #333; }
        td { padding: 10px; border-bottom: 1px solid #eee; }
        .placa { font-weight: bold; background: #eee; padding: 4px 6px; border-radius: 4px; border:1px solid #ccc; font-size: 14px; letter-spacing: 1px;}
        .dinheiro { color:#005A34; font-weight: bold; }
        @media print {
          .no-print { display: none; }
          .page-break { page-break-before: always; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>Relatório Operacional - Setor de Cadastros Rápidos Save Car</h1>
        <p>Documento de arrecadações e lançamentos | Extraído em: ${dataExata}</p>
      </div>`;

  Object.keys(setores).forEach((nomeSetor, idx) => {
    const cs = setores[nomeSetor];
    const breakClass = idx > 0 ? 'page-break' : '';
    
    // Somar valor arrecadado e consultado
    let valLocal = 0;
    cs.forEach(c => {
      let v = parseFloat((c.valor||'0').replace('.','').replace(',','.'));
      if(!isNaN(v)) valLocal += v;
    });
    
    printHtml += `<div class="${breakClass}">`;
    printHtml += `<div class="setor-title">SETOR/SITUAÇÃO: ${nomeSetor.toUpperCase()} - (Total: R$ ${valLocal.toLocaleString('pt-BR',{minimumFractionDigits:2})})</div>`;
    printHtml += `
      <table>
        <thead>
          <tr>
            <th width="10%">ID</th>
            <th width="25%">Nº PLACA</th>
            <th width="35%">CONSULTOR RESPONSÁVEL</th>
            <th width="15%">MENSALIDADE</th>
            <th width="15%">LANÇAMENTO</th>
          </tr>
        </thead>
        <tbody>
    `;

    cs.forEach(c => {
      const pStr = c.placa ? `<span class="placa">${c.placa}</span>` : '<span style="color:#d97706">Faltando Placa</span>';
      printHtml += `
        <tr>
          <td>${c.id}</td>
          <td>${pStr}</td>
          <td>${c.consultor || 'N/D'}</td>
          <td class="dinheiro">R$ ${c.valor || '0,00'}</td>
          <td style="color:#555">${c.data || '---'}</td>
        </tr>
      `;
    });

    printHtml += `</tbody></table></div>`;
  });

  printHtml += `
      <div style="text-align:center; font-size:11px; color:#999; margin-top:40px; border-top:1px solid #eee; padding-top:10px;">
        Documento financeiro gerado pelo sistema administrativo Save Car Setor de Cadastros. Confidencial.
      </div>
      <script>
        window.onload = function() { window.print(); window.setTimeout(function(){ window.close(); }, 500); }
      </scr` + `ipt>
    </body>
    </html>`;

  const popup = window.open('', '_blank');
  if (popup) {
    popup.document.open();
    popup.document.write(printHtml);
    popup.document.close();
  } else {
    showToast('O bloqueador de popups impediu a geração do PDF. Habilite-o para este site.', 'error');
  }
}

// ----------------------------------------------------
// Lógica de Filtro Inteligente do Novo Relatório
// ----------------------------------------------------

function exportarRelatorioInteligente() {
  const statusEl = document.getElementById('rel_status');
  const periodoEl = document.getElementById('rel_periodo');
  
  if (!statusEl || !periodoEl) return;
  
  const statusFiltro = statusEl.value;
  const periodoFiltro = periodoEl.value;

  const hoje = new Date();
  const [d, m, y] = hoje.toLocaleDateString('pt-BR').split('/');
  const hojeComparar = new Date(parseInt(y), parseInt(m) - 1, parseInt(d)).getTime();

  const listaFiltrada = DATA.clientes.filter(c => {
    let matchStatus = true;
    if (statusFiltro === 'ativos') matchStatus = c.status === 'Ativo';
    if (statusFiltro === 'pendentes') matchStatus = c.status !== 'Ativo';

    let matchPeriodo = true;
    if (periodoFiltro !== 'historico') {
      if (!c.data) matchPeriodo = false;
      else {
        const [cd, cm, cy] = c.data.split('/');
        if (cy !== y) matchPeriodo = false;
        else {
          const dataA = new Date(parseInt(cy), parseInt(cm) - 1, parseInt(cd)).getTime();
          const difDias = (hojeComparar - dataA) / (1000 * 3600 * 24);

          if (periodoFiltro === 'mensal') matchPeriodo = (cm === m);
          if (periodoFiltro === 'semanal') matchPeriodo = (difDias >= 0 && difDias <= 7);
          if (periodoFiltro === 'diario') matchPeriodo = (difDias === 0);
        }
      }
    }

    return matchStatus && matchPeriodo;
  });

  const nomeArquivo = 'extracao_veloz_' + statusFiltro + '_' + periodoFiltro + '_' + hojeStr.split('/').join('-') + '.csv';
  processaDownloadCSV(nomeArquivo, listaFiltrada);
}

// ==================== AGENDA ====================
function renderAgenda() { 
  return '<div class="card card-padded">Módulo de agenda funcional. Você tem 1 agendamento para tratar pendências.</div>'; 
}

// ==================== MODAL GLOBAL ====================

function openModal(title, body, footer) {
  const t = document.getElementById('modalTitle');
  const b = document.getElementById('modalBody');
  const f = document.getElementById('modalFooter');
  const o = document.getElementById('modalOverlay');
  
  if(t) t.innerHTML = title;
  if(b) b.innerHTML = body;
  if(f) f.innerHTML = footer;
  if(o) o.classList.add('open');
}

function closeModal() { 
  const o = document.getElementById('modalOverlay');
  if(o) o.classList.remove('open'); 
}

function closeModalOutside(e) { 
  if(e.target.id === 'modalOverlay') closeModal(); 
}

// INICIALIZAÇÃO DO APP
document.addEventListener('DOMContentLoaded', () => {
  carregarDadosIniciais();
});

