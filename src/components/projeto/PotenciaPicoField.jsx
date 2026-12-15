import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Pencil, Check, X, Loader2 } from "lucide-react";

export default function PotenciaPicoField({ preProjeto, podeEditar }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [atual, setAtual] = useState(preProjeto.potencia_pico_kwp);

  const numero = Number(String(valor).replace(",", "."));
  const valido = numero > 0;

  const salvar = async () => {
    setSalvando(true);
    await base44.entities.PreProjeto.update(preProjeto.id, { potencia_pico_kwp: numero });
    preProjeto.potencia_pico_kwp = numero;
    setAtual(numero);
    setSalvando(false);
    setEditando(false);
  };

  return (
    <div className="bg-slate-800/60 rounded-xl p-3">
      <p className="text-slate-400 text-xs mb-1">Potência pico</p>
      {editando ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={valor}
            onChange={e => setValor(e.target.value)}
            placeholder="Ex: 10,54"
            autoFocus
            className="w-28 bg-slate-800 border border-slate-700 text-white rounded-lg px-2 py-1 text-sm focus:outline-none focus:border-amber-500"
          />
          <span className="text-slate-400 text-xs">kWp</span>
          <button onClick={salvar} disabled={!valido || salvando} title="Salvar" className="text-emerald-400 hover:text-emerald-300 disabled:opacity-40">
            {salvando ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          </button>
          <button onClick={() => setEditando(false)} title="Cancelar" className="text-slate-500 hover:text-white">
            <X size={14} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <p className="text-white text-sm font-medium">{atual ? `${atual} kWp` : "—"}</p>
          {podeEditar && (
            <button
              onClick={() => { setValor(atual ? String(atual).replace(".", ",") : ""); setEditando(true); }}
              title="Editar potência pico"
              className="text-slate-500 hover:text-amber-400 transition-colors"
            >
              <Pencil size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}