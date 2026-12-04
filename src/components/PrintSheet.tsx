import React from 'react';
import { ShiftReportForm } from '../types/report';
import { generateFormattedReport } from '../utils/formatReport';

interface PrintSheetProps {
  form: ShiftReportForm;
}

export const PrintSheet: React.FC<PrintSheetProps> = ({ form }) => {
  const plainText = generateFormattedReport(form, 'plain');

  return (
    <div className="hidden print-only p-8 text-black bg-white">
      <div className="border-b-2 border-black pb-3 mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold uppercase tracking-wide">
            Livro de Ocorrência Digital — Operações Aeroportuárias
          </h1>
          <p className="text-xs text-gray-600">
            Registro Oficial de Passagem de Turno
            {form.numeroRegistro ? ` • Registro #${form.numeroRegistro}` : ''}
          </p>
        </div>
        <div className="text-right text-xs text-gray-600">
          Gerado em {new Date().toLocaleString('pt-BR')}
        </div>
      </div>

      <pre className="whitespace-pre-wrap font-mono-report text-sm leading-relaxed text-black">
        {plainText}
      </pre>
    </div>
  );
};
