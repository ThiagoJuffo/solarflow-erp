import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Sun, ChevronRight, Search, CheckCircle, Clock, Zap, X, Lock, Package, Trash2, AlertTriangle, Pencil, MapPin } from "lucide-react";
import PrazoDocumentacao from "../components/projeto/PrazoDocumentacao";
import LembreteVistoria from "../components/projeto/LembreteVistoria";

const CHECKLIST_OBRIGATORIOS = [
  { key: "procuracao", label: "Procuração" },
  { key: "art", label: "ART" },
  { key: "memorial_tecnico", label: "Memorial Técnico" },
  { key: "inmetro", label: "INMETRO" },
  { key: "projeto_unifilar", label: "Unifilar" },
];

// Retorna lista de labels dos itens obrigatórios faltando
const getItensFaltando = (documentos = [], temInmetro = false) => {
  return CHECKLIST_OBRIGATORIOS.filter(item => {
    if (item.key === "inmetro" && temInmetro) return false;
    const tipos = item.key === "art" ? ["art", "solicitacao_art"] : [item.key];
    const doc = documentos.find(d => tipos.includes(d.tipo));
    const ok = doc && (doc.status === "assinado" || doc.status === "nao_aplicavel");
    return !ok;
  }).map(item => item.label);
};

const STATUS_LABELS = {
  rascunho: "Rascunho",
  aguardando_pagamento: "Aguard. Pagamento",
  pago_projeto_iniciado: "Projeto Iniciado",
  kit_confirmado: "Kit Confirmado",
  documentos_gerados: "Docs Gerados",
  assinaturas_pendentes: "Assinaturas Pend.",
  assinaturas_concluidas: "Assinaturas OK",
  dossie_ok: "Dossiê OK",
  protocolado_edp: "Protocolado EDP",
  aguardando_aprovacao: "Aguard. Aprovação",
  aprovado: "Aprovado EDP",
  instalacao_agendada: "Instal. Agendada",
  sistema_instalado: "Instalado",
  vistoria_solicitada: "Vistoria Solic.",
  aguardando_vistoria: "Aguard. Vistoria",
  vistoria_aprovada: "Vistoria Aprovada",
  monitoramento_cadastrado: "Monitoramento OK",
  concluido: "Concluído"
};

const STATUS_GROUPS = {
  "Pré-Projeto": ["rascunho", "aguardando_pagamento"],
  "Em Andamento": ["pago_projeto_iniciado", "kit_confirmado", "documentos_gerados", "assinaturas_pendentes", "assinaturas_concluidas", "dossie_ok"],
  "EDP": ["protocolado_edp", "aguardando_aprovacao", "aprovado"],
  "Instalação": ["instalacao_agendada"],
  "Finalização": ["sistema_instalado", "protocolo_vistoria", "vistoria_solicitada", "aguardando_vistoria", "vistoria_aprovada", "monitoramento_cadastrado"],
  "Finalizado": ["concluido"]
};

const TIPO_TELHADO_LABELS = {
  ceramica: "Cerâmica",
  fibrocimento: "Fibrocimento",
  metalico: "Metálico",
  laje: "Laje",
  sanduiche: "Sanduíche",
  outro: "Outro",
};

const ADMIN_SENHA = "2200001122";

const statusColor = (status) => {
  if (["concluido", "vistoria_aprovada", "monitoramento_cadastrado", "aprovado"].includes(status)) return "bg-emerald-400/10 text-emerald-400 border-emerald-400/20";
  if (["aguardando_pagamento", "rascunho"].includes(status)) return "bg-slate-400/10 text-slate-400 border-slate-400/20";
  if (["aguardando_aprovacao", "aguardando_vistoria", "assinaturas_pendentes"].includes(status)) return "bg-amber-400/10 text-amber-400 border-amber-400/20";
  if (["protocolado_edp", "vistoria_solicitada"].includes(status)) return "bg-blue-400/10 text-blue-400 border-blue-400/20";
  return "bg-violet-400/10 text-violet-400 border-violet-400/20";
};

export default function Projetos() {
  const [projetos, setProjetos] = useState([]);
  const [preProjetos, setPreProjetos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroGrupo, setFiltroGrupo] = useState("Todos");
  const [user, setUser] = useState(null);
  const [avisoSemPermissao, setAvisoSemPermissao] = useState(false);
  const [documentosPorProjeto, setDocumentosPorProjeto] = useState({});
  const [inmetroPorProjeto, setInmetroPorProjeto] = useState({});
  const [cidadePorItem, setCidadePorItem] = useState({});
  const [editValorItem, setEditValorItem] = useState(null);
  const [editVendedorItem, setEditVendedorItem] = useState(null);
  const [vendedores, setVendedores] = useState([]);
  const [novoVendedorId, setNovoVendedorId] = useState("");
  const [salvandoVendedor, setSalvandoVendedor] = useState(false);
  const [senhaAdmin, setSenhaAdmin] = useState("");
  const [senhaVerificada, setSenhaVerificada] = useState(false);
  const [senhaErro, setSenhaErro] = useState(false);
  const [novoValor, setNovoValor] = useState("");
  const [salvandoValor, setSalvandoValor] = useState(false);

  useEffect(() => {
    Promise.all([
      base44.entities.Projeto.list("-created_date", 200),
      base44.entities.PreProjeto.list("-created_date", 100),
      base44.entities.Documento.list("-created_date", 1000),
      base44.entities.Produto.filter({ ativo: true }),
      base44.entities.UC.list("-created_date", 500),
      base44.entities.Vendedor.list("-created_date", 100),
      base44.auth.me()
    ]).then(([p, pp, docs, produtos, ucs, vends, u]) => {
      setProjetos(p);
      setPreProjetos(pp);
      setVendedores(vends);
      setUser(u);
      // Mapear cidade por projeto_id e pre_projeto_id
      const cidadeMap = {};
      ucs.forEach(uc => {
        if (uc.cidade) {
          if (uc.projeto_id) cidadeMap[uc.projeto_id] = uc.cidade;
          if (uc.pre_projeto_id) cidadeMap[uc.pre_projeto_id] = uc.cidade;
        }
      });
      setCidadePorItem(cidadeMap);
      // Agrupar documentos por projeto_id
      const grouped = {};
      docs.forEach(d => {
        if (!grouped[d.projeto_id]) grouped[d.projeto_id] = [];
        grouped[d.projeto_id].push(d);
      });
      setDocumentosPorProjeto(grouped);
      // Calcular temInmetro por projeto
      const ppMap = {};
      pp.forEach(pre => { ppMap[pre.id] = pre; });
      const inmetroMap = {};
      p.forEach(proj => {
        const docInmetro = (grouped[proj.id] || []).some(d => d.tipo === "inmetro" && (d.url_gerado || d.url_assinado));
        if (docInmetro) { inmetroMap[proj.id] = true; return; }
        const pre = ppMap[proj.pre_projeto_id];
        if (pre?.inversor_marca_modelo) {
          const inv = produtos.find(prod => `${prod.fabricante} ${prod.modelo}` === pre.inversor_marca_modelo);
          inmetroMap[proj.id] = !!(inv?.inmetro_url);
        } else {
          inmetroMap[proj.id] = false;
        }
      });
      setInmetroPorProjeto(inmetroMap);
      setLoading(false);
    });
  }, []);

  const confirmarPagamento = async (pp) => {
    // Criar Projeto a partir do Pré-Projeto
    const projeto = await base44.entities.Projeto.create({
      pre_projeto_id: pp.id,
      nome_cliente: pp.nome_cliente,
      cpf: pp.cpf,
      telefone: pp.telefone,
      email: pp.email,
      status: "pago_projeto_iniciado",
      data_pagamento: new Date().toISOString().split("T")[0],
      pagamento_confirmado_por: user?.email,
      timeline_eventos: [{ tipo: "pagamento_confirmado", data: new Date().toISOString(), usuario: user?.email }]
    });
    const centroProjeto = await base44.entities.CentroCusto.create({
      nome: `Projeto — ${pp.nome_cliente}`,
      codigo: `PRJ-${String(projeto.id).slice(-6).toUpperCase()}`,
      tipo: "projeto_cliente",
      projeto_id: projeto.id,
      cliente_nome: pp.nome_cliente,
      orcamento: 0,
      ativo: true,
      observacoes: "Centro principal criado automaticamente com o projeto.",
    });
    const subcentrosPadrao = [
      ["Equipamentos / Kit", "KIT"],
      ["Mão de obra", "MO"],
      ["Frete / Logística", "FRETE"],
      ["Comissão comercial", "COM"],
      ["ART / Taxas", "TAXAS"],
      ["Materiais extras", "MAT"],
      ["Deslocamento", "DESL"],
      ["Combustível", "COMB"],
      ["Hospedagem", "HOSP"],
      ["String Box", "STRBOX"],
      ["Cabos e infraestrutura", "CAB"],
      ["Pós-venda / Manutenção", "POS"],
    ];
    await Promise.all(subcentrosPadrao.map(([nome, sufixo]) =>
      base44.entities.CentroCusto.create({
        nome,
        codigo: `${centroProjeto.codigo}-${sufixo}`,
        tipo: "subcentro",
        centro_pai_id: centroProjeto.id,
        projeto_id: projeto.id,
        cliente_nome: pp.nome_cliente,
        orcamento: 0,
        ativo: true,
        observacoes: "Subcentro padrão criado automaticamente com o projeto.",
      })
    ));
    await base44.entities.PreProjeto.update(pp.id, { status: "pago_projeto_iniciado", projeto_id: projeto.id });

    // Vincular a UC do pré-projeto ao projeto recém criado
    const ucs = await base44.entities.UC.filter({ pre_projeto_id: pp.id });
    if (ucs.length > 0) {
      await base44.entities.UC.update(ucs[0].id, { projeto_id: projeto.id });
    }

    setPreProjetos(prev => prev.map(p => p.id === pp.id ? { ...p, status: "pago_projeto_iniciado" } : p));
    setProjetos(prev => [...prev, projeto]);
  };

  // Combinar pré-projetos não convertidos com projetos
  const prePendentes = preProjetos.filter(pp => pp.status !== "pago_projeto_iniciado");
  const allItems = [
    ...prePendentes.map(pp => ({ ...pp, _tipo: "pre_projeto" })),
    ...projetos.map(p => ({ ...p, _tipo: "projeto" }))
  ].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const matchesSearch = (item, query) => {
    if (!query) return true;
    const q = query.toLowerCase().trim();
    const nome = (item.nome_cliente || "").toLowerCase();
    const cpf = (item.cpf || "").replace(/\D/g, "");
    const telefone = (item.telefone || "").replace(/\D/g, "");
    const cpfQuery = q.replace(/\D/g, "");

    // CPF parcial (apenas dígitos)
    if (cpfQuery.length >= 3 && cpf.includes(cpfQuery)) return true;

    // Telefone parcial (apenas dígitos)
    if (cpfQuery.length >= 3 && telefone.includes(cpfQuery)) return true;

    // Nome: match exato por inclusão
    if (nome.includes(q)) return true;

    // Fuzzy: cada palavra da busca precisa estar "perto" de alguma palavra do nome
    const queryWords = q.split(/\s+/).filter(Boolean);
    const nomeWords = nome.split(/\s+/).filter(Boolean);

    const levenshtein = (a, b) => {
      const m = a.length, n = b.length;
      const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      for (let i = 1; i <= m; i++)
        for (let j = 1; j <= n; j++)
          dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j-1], dp[i-1][j], dp[i][j-1]);
      return dp[m][n];
    };

    return queryWords.every(qw =>
      nomeWords.some(nw => {
        if (nw.includes(qw) || qw.includes(nw)) return true;
        const maxErr = qw.length <= 4 ? 1 : 2;
        return levenshtein(qw, nw) <= maxErr;
      })
    );
  };

  const filtered = allItems.filter(item => {
    const searchMatch = matchesSearch(item, search);
    const groupStatuses = filtroGrupo !== "Todos" ? STATUS_GROUPS[filtroGrupo] : null;
    const groupMatch = !groupStatuses || groupStatuses.includes(item.status);
    return searchMatch && groupMatch;
  });

  const canConfirmPayment = user?.role === "admin" || user?.role === "financeiro";

  const handleDeletar = async (item, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm(`Tem certeza que deseja apagar o projeto de "${item.nome_cliente}"? Esta ação não pode ser desfeita.`)) return;
    if (item._tipo === "projeto") {
      await base44.entities.Projeto.delete(item.id);
      setProjetos(prev => prev.filter(p => p.id !== item.id));
    } else {
      await base44.entities.PreProjeto.delete(item.id);
      setPreProjetos(prev => prev.filter(p => p.id !== item.id));
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Modal editar valor */}
      {editValorItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center shrink-0">
                <Lock size={18} className="text-amber-400" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm">Editar Valor do Projeto</p>
                <p className="text-slate-400 text-xs mt-1">
                  {editValorItem.item.nome_cliente}
                </p>
              </div>
              <button onClick={() => setEditValorItem(null)} className="text-slate-500 hover:text-white transition-colors shrink-0">
                <X size={16} />
              </button>
            </div>

            {!senhaVerificada ? (
              <>
                <p className="text-slate-400 text-xs mb-3">Digite a senha de administrador para continuar:</p>
                <input
                  type="password"
                  value={senhaAdmin}
                  onChange={e => { setSenhaAdmin(e.target.value); setSenhaErro(false); }}
                  placeholder="Senha admin"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-amber-500 transition-colors mb-3"
                  autoFocus
                />
                {senhaErro && <p className="text-red-400 text-xs mb-3">Senha incorreta.</p>}
                <button
                  onClick={() => {
                    if (senhaAdmin === ADMIN_SENHA) {
                      setSenhaVerificada(true);
                      setSenhaErro(false);
                    } else {
                      setSenhaErro(true);
                    }
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-white font-semibold py-2.5 rounded-xl transition-all text-sm"
                >
                  Verificar
                </button>
              </>
            ) : (
              <>
                <p className="text-slate-400 text-xs mb-3">Valor atual: <span className="text-emerald-400">R$ {editValorItem.item.valor_projeto}</span></p>
                <label className="text-slate-400 text-xs font-medium block mb-1.5">Novo valor:</label>
                <input
                  value={novoValor}
                  onChange={e => setNovoValor(e.target.value)}
                  placeholder="R$ 25.000,00"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-amber-500 transition-colors mb-4"
                  autoFocus
                />
                <div className="flex gap-3">
                  <button
                    onClick={() => setEditValorItem(null)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-sm font-medium transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={async () => {
                      setSalvandoValor(true);
                      if (editValorItem._tipo === "pre_projeto") {
                        await base44.entities.PreProjeto.update(editValorItem.item.id, { valor_projeto: novoValor });
                        setPreProjetos(prev => prev.map(p => p.id === editValorItem.item.id ? { ...p, valor_projeto: novoValor } : p));
                      } else {
                        // Projeto: atualizar o pré-projeto vinculado
                        const ppId = editValorItem.item.id;
                        if (ppId) {
                          await base44.entities.PreProjeto.update(ppId, { valor_projeto: novoValor });
                          setPreProjetos(prev => prev.map(p => p.id === ppId ? { ...p, valor_projeto: novoValor } : p));
                        }
                      }
                      setSalvandoValor(false);
                      setEditValorItem(null);
                    }}
                    disabled={!novoValor || salvandoValor}
                    className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl transition-all text-sm"
                  >
                    {salvandoValor ? "Salvando..." : "Salvar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal editar vendedor */}
      {editVendedorItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center shrink-0">
                <Lock size={18} className="text-amber-400" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm">Editar Vendedor</p>
                <p className="text-slate-400 text-xs mt-1">{editVendedorItem.item.nome_cliente}</p>
              </div>
              <button onClick={() => setEditVendedorItem(null)} className="text-slate-500 hover:text-white transition-colors shrink-0">
                <X size={16} />
              </button>
            </div>
            {!senhaVerificada ? (
              <>
                <p className="text-slate-400 text-xs mb-3">Digite a senha de administrador para continuar:</p>
                <input
                  type="password"
                  value={senhaAdmin}
                  onChange={e => { setSenhaAdmin(e.target.value); setSenhaErro(false); }}
                  placeholder="Senha admin"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-amber-500 transition-colors mb-3"
                  autoFocus
                />
                {senhaErro && <p className="text-red-400 text-xs mb-3">Senha incorreta.</p>}
                <button
                  onClick={() => {
                    if (senhaAdmin === ADMIN_SENHA) { setSenhaVerificada(true); setSenhaErro(false); }
                    else { setSenhaErro(true); }
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-white font-semibold py-2.5 rounded-xl transition-all text-sm"
                >
                  Verificar
                </button>
              </>
            ) : (
              <>
                <p className="text-slate-400 text-xs mb-3">Vendedor atual: <span className="text-amber-400">{editVendedorItem.item.vendedor_nome || "—"}</span></p>
                <label className="text-slate-400 text-xs font-medium block mb-1.5">Novo vendedor:</label>
                <select
                  value={novoVendedorId}
                  onChange={e => setNovoVendedorId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-amber-500 transition-colors mb-4"
                  autoFocus
                >
                  <option value="">Selecione um vendedor...</option>
                  {vendedores.filter(v => v.ativo !== false).map(v => (
                    <option key={v.id} value={v.id}>{v.nome}</option>
                  ))}
                </select>
                <div className="flex gap-3">
                  <button
                    onClick={() => setEditVendedorItem(null)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-sm font-medium transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={async () => {
                      setSalvandoVendedor(true);
                      const vend = vendedores.find(v => v.id === novoVendedorId);
                      const ppId = editVendedorItem.item.id;
                      await base44.entities.PreProjeto.update(ppId, { vendedor_id: novoVendedorId, vendedor_nome: vend?.nome || "" });
                      setPreProjetos(prev => prev.map(p => p.id === ppId ? { ...p, vendedor_id: novoVendedorId, vendedor_nome: vend?.nome || "" } : p));
                      setSalvandoVendedor(false);
                      setEditVendedorItem(null);
                    }}
                    disabled={!novoVendedorId || salvandoVendedor}
                    className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl transition-all text-sm"
                  >
                    {salvandoVendedor ? "Salvando..." : "Salvar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal aviso sem permissão */}
      {avisoSemPermissao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center shrink-0">
                <Lock size={18} className="text-amber-400" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm">Ação não permitida</p>
                <p className="text-slate-400 text-xs mt-1">Apenas usuários com perfil <strong className="text-amber-400">Financeiro</strong> ou <strong className="text-amber-400">Admin</strong> podem confirmar pagamentos. Por favor, solicite ao responsável financeiro.</p>
              </div>
              <button onClick={() => setAvisoSemPermissao(false)} className="text-slate-500 hover:text-white transition-colors shrink-0">
                <X size={16} />
              </button>
            </div>
            <button
              onClick={() => setAvisoSemPermissao(false)}
              className="mt-4 w-full bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-sm font-medium transition-all"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
      {/* Lembrete de vistoria pendente */}
      <LembreteVistoria />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Projetos EDP</h1>
          <p className="text-slate-400 text-sm mt-1">{allItems.length} projetos / pré-projetos</p>
        </div>
        <Link
          to={createPageUrl("NovoPréProjeto")}
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-amber-500/20"
        >
          <Zap size={16} /> Novo Cliente
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome ou CPF..."
            className="w-full bg-slate-900 border border-slate-800 text-white rounded-xl pl-9 pr-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-amber-500 transition-colors"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {["Todos", ...Object.keys(STATUS_GROUPS)].map(g => (
            <button
              key={g}
              onClick={() => setFiltroGrupo(g)}
              className={`px-3 py-2 rounded-xl text-xs font-medium transition-all ${filtroGrupo === g ? "bg-amber-500 text-white" : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3,4].map(i => <div key={i} className="h-20 bg-slate-900 rounded-2xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-16 text-center">
          <Sun size={32} className="text-amber-400/30 mx-auto mb-4" />
          <p className="text-slate-400">Nenhum projeto encontrado</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(item => (
            <div key={item.id} className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 md:p-5 transition-all">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item._tipo === "pre_projeto" ? "bg-slate-800" : "bg-amber-500/10"}`}>
                  {item._tipo === "pre_projeto" ? <Clock size={16} className="text-slate-400" /> : <Sun size={16} className="text-amber-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-white font-semibold text-sm">{item.nome_cliente}</p>
                    {item._tipo === "pre_projeto" && <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-md">Pré-Projeto</span>}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <p className="text-slate-500 text-xs">CPF: {item.cpf}</p>
                    {cidadePorItem[item.id] && (
                      <p className="text-sky-400/70 text-xs flex items-center gap-1">
                        <MapPin size={11} /> {cidadePorItem[item.id]}
                      </p>
                    )}
                    {(() => {
                      const pp = item._tipo === "projeto"
                        ? preProjetos.find(p => p.id === item.pre_projeto_id)
                        : item;
                      return <>
                        {pp?.tipo_telhado && (
                          <p className="text-violet-400/70 text-xs flex items-center gap-1">
                            <Sun size={11} /> {TIPO_TELHADO_LABELS[pp.tipo_telhado] || pp.tipo_telhado}
                          </p>
                        )}
                        <span className="flex items-center gap-1 group/vendedor">
                          <p className="text-amber-400/70 text-xs">Vendedor: {pp?.vendedor_nome || "—"}</p>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditVendedorItem({ item: pp, _tipo: item._tipo === "projeto" ? "projeto" : "pre_projeto" });
                              setSenhaAdmin("");
                              setSenhaVerificada(false);
                              setSenhaErro(false);
                              setNovoVendedorId(pp?.vendedor_id || "");
                            }}
                            className="opacity-0 group-hover/vendedor:opacity-100 text-slate-500 hover:text-amber-400 transition-all"
                            title="Editar vendedor (senha admin)"
                          >
                            <Pencil size={11} />
                          </button>
                        </span>
                        {pp?.valor_projeto && (
                          <span className="flex items-center gap-1 group/valor">
                            <p className="text-emerald-400/70 text-xs">R$ {pp.valor_projeto}</p>
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setEditValorItem({ item: pp, _tipo: item._tipo === "projeto" ? "projeto" : "pre_projeto" });
                                setSenhaAdmin("");
                                setSenhaVerificada(false);
                                setSenhaErro(false);
                                setNovoValor(pp.valor_projeto || "");
                              }}
                              className="opacity-0 group-hover/valor:opacity-100 text-slate-500 hover:text-amber-400 transition-all"
                              title="Editar valor (senha admin)"
                            >
                              <Pencil size={11} />
                            </button>
                          </span>
                        )}
                      </>;
                    })()}
                  </div>
                  {item._tipo === "projeto" && (
                    <PrazoDocumentacao
                      projeto={item}
                      documentos={documentosPorProjeto[item.id] || []}
                      user={user}
                      onUpdate={updated => setProjetos(prev => prev.map(p => p.id === updated.id ? updated : p))}
                    />
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-lg border ${statusColor(item.status)}`}>
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                    {item._tipo === "projeto" && item.evento_orfao_google && (
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg border border-orange-400/20 text-orange-400 bg-orange-400/10 flex items-center gap-1" title="Evento excluído no Google Calendar — registro órfão">
                        <AlertTriangle size={10} /> Órfão
                      </span>
                    )}
                    {(() => {
                      const ehExpansao = item._tipo === "pre_projeto"
                        ? item.expansao
                        : preProjetos.find(p => p.id === item.pre_projeto_id)?.expansao;
                      if (!ehExpansao) return null;
                      return (
                        <span className="text-xs font-medium px-2.5 py-1 rounded-lg border border-violet-400/20 text-violet-400 bg-violet-400/10 flex items-center gap-1">
                          <Zap size={10} /> Expansão
                        </span>
                      );
                    })()}
                    {item._tipo === "projeto" && item.status === "pago_projeto_iniciado" && !item.equipamentos_confirmados && (
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg border border-orange-400/20 text-orange-400 bg-orange-400/10 flex items-center gap-1">
                        <Package size={10} /> Kit Pendente
                      </span>
                    )}
                    {item._tipo === "projeto" && (() => {
                      const faltando = getItensFaltando(documentosPorProjeto[item.id] || [], inmetroPorProjeto[item.id] || false);
                      if (faltando.length === 0) return null;
                      return (
                        <span
                          title={`Faltando: ${faltando.join(", ")}`}
                          className="text-xs font-medium px-2.5 py-1 rounded-lg border border-red-400/20 text-red-400 bg-red-400/10 flex items-center gap-1"
                        >
                          <AlertTriangle size={10} /> {faltando.join(", ")}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Ação: confirmar pagamento */}
                  {item._tipo === "pre_projeto" && item.status === "aguardando_pagamento" && (
                    <button
                      onClick={() => canConfirmPayment ? confirmarPagamento(item) : setAvisoSemPermissao(true)}
                      className="text-xs bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 px-3 py-1.5 rounded-lg transition-all flex items-center gap-1"
                    >
                      <CheckCircle size={12} /> Confirmar Pagamento
                    </button>
                  )}

                  {user?.role === "admin" && (
                    <button
                      onClick={(e) => handleDeletar(item, e)}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-red-500/20 flex items-center justify-center text-slate-500 hover:text-red-400 transition-all"
                      title="Apagar projeto"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                  {item._tipo === "projeto" && (
                    <Link
                      to={createPageUrl(`ProjetoDetalhe?id=${item.id}`)}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-all"
                    >
                      <ChevronRight size={14} />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}