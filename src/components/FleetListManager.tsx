import React, { useState } from 'react';
import { Plus, Trash2, Edit2, Check, X } from 'lucide-react';
import { FleetItem } from '../types/report';

interface FleetListManagerProps {
  title: string;
  badgeColor: 'amber' | 'sky';
  items: FleetItem[];
  onChange: (updated: FleetItem[]) => void;
  defaultReason?: string;
  quickReasons?: string[];
  prefixPlaceholder?: string;
  reasonPlaceholder?: string;
}

export const FleetListManager: React.FC<FleetListManagerProps> = ({
  title,
  badgeColor,
  items,
  onChange,
  defaultReason = '',
  quickReasons = [],
  prefixPlaceholder = 'Ex: 2131',
  reasonPlaceholder = 'Motivo / Status...',
}) => {
  const [prefixo, setPrefixo] = useState('');
  const [motivo, setMotivo] = useState(defaultReason);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrefixo, setEditPrefixo] = useState('');
  const [editMotivo, setEditMotivo] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrefix = prefixo.trim();
    const cleanReason = (motivo.trim() || defaultReason).trim();
    if (!cleanPrefix || !cleanReason) return;

    const newItem: FleetItem = {
      id: crypto.randomUUID(),
      prefixo: cleanPrefix,
      motivo: cleanReason.endsWith('.') ? cleanReason : `${cleanReason}.`,
    };

    onChange([...items, newItem]);
    setPrefixo('');
    setMotivo(defaultReason);
  };

  const handleRemove = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const startEdit = (item: FleetItem) => {
    setEditingId(item.id);
    setEditPrefixo(item.prefixo);
    setEditMotivo(item.motivo);
  };

  const saveEdit = (id: string) => {
    if (!editPrefixo.trim() || !editMotivo.trim()) return;
    const formattedReason = editMotivo.trim().endsWith('.')
      ? editMotivo.trim()
      : `${editMotivo.trim()}.`;

    onChange(
      items.map((item) =>
        item.id === id
          ? { ...item, prefixo: editPrefixo.trim(), motivo: formattedReason }
          : item
      )
    );
    setEditingId(null);
  };

  const badgeStyle =
    badgeColor === 'amber'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-sky-100 text-sky-800 border-sky-200';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800">{title}</span>
        <span
          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}
        >
          {items.length} {items.length === 1 ? 'veículo' : 'veículos'}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="text-xs text-slate-400 italic bg-slate-50 border border-dashed border-slate-200 rounded-lg p-3 text-center">
          Nenhum prefixo registrado nesta lista.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            >
              {editingId === item.id ? (
                <div className="flex-1 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={editPrefixo}
                    onChange={(e) => setEditPrefixo(e.target.value)}
                    className="w-full sm:w-24 px-2 py-1 text-xs font-bold border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="text"
                    value={editMotivo}
                    onChange={(e) => setEditMotivo(e.target.value)}
                    className="flex-1 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => saveEdit(item.id)}
                      className="p-1 text-emerald-700 hover:bg-emerald-100 rounded"
                      title="Salvar edição"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1 text-slate-500 hover:bg-slate-200 rounded"
                      title="Cancelar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <span className="font-mono-report font-bold text-slate-900 mr-2">
                      {item.prefixo}:
                    </span>
                    <span className="text-slate-700">{item.motivo}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-200/70 rounded transition"
                      title="Editar"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition"
                      title="Remover"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="pt-1 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={prefixo}
            onChange={(e) => setPrefixo(e.target.value)}
            placeholder={prefixPlaceholder}
            className="w-full sm:w-28 px-3 py-2 text-sm font-mono-report font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={reasonPlaceholder}
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium rounded-lg transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </div>

        {quickReasons.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {quickReasons.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setMotivo(reason)}
                className="text-[11px] px-2 py-0.5 rounded bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-800 border border-slate-200 transition cursor-pointer"
              >
                + {reason}
              </button>
            ))}
          </div>
        )}
      </form>
    </div>
  );
};
