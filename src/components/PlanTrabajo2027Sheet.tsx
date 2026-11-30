import React, { useState, useMemo, useRef } from 'react';
import ExcelJS from 'exceljs';
import {
  CalendarCheck,
  Layers,
  Target,
  Sparkles,
  AlertTriangle,
  Search,
  Building2,
  FileSpreadsheet,
  ListChecks,
  SlidersHorizontal,
  Info,
  UserCheck,
} from 'lucide-react';

interface DeliverableItem {
  categoria: string;
  detalle: string;
}

type ResponsablePlan2027 = 'Alexis' | 'Zyan' | 'Diego';

interface GerenciaPlan2027 {
  numero: number;
  ordenTabla: number;
  responsable: ResponsablePlan2027;
  gerenciaTabla: string;
  gerencia: string;
  codigoCorto: string;
  estatus: 'Definido' | 'Por definir';
  desarrollosActuales: number;
  asignacion2027: number;
  participacion2027: string;
  totalAcumulado: number;
  nota?: string;
  entregables: DeliverableItem[];
}

const RESPONSABLE_BADGE_STYLES: Record<ResponsablePlan2027, string> = {
  Alexis: 'bg-sky-50 text-sky-800 border-sky-200',
  Zyan: 'bg-violet-50 text-violet-800 border-violet-200',
  Diego: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const DIGITALIZACIONES_REQUERIMIENTOS = 15;
const PROCESOS_PLANIFICADOS = 120;
const TOTAL_PROCESOS_2027 = PROCESOS_PLANIFICADOS + DIGITALIZACIONES_REQUERIMIENTOS; // 135
const TOTAL_DESARROLLOS_ACTUALES = 237;
const TOTAL_ACUMULADO = 357;

const PLAN_2027_GERENCIAS: GerenciaPlan2027[] = [
  {
    numero: 1,
    ordenTabla: 8,
    responsable: 'Diego',
    gerenciaTabla: 'Nómina',
    gerencia: 'NÓMINA',
    codigoCorto: 'Nómina',
    estatus: 'Definido',
    desarrollosActuales: 15,
    asignacion2027: 8,
    participacion2027: '6.7%',
    totalAcumulado: 23,
    nota: 'Proyectos como CORE comenzarán con digitalización a partir de abril.',
    entregables: [
      {
        categoria: 'Envío de recibos',
        detalle:
          'Nómina semanal, quincenal y mensual, vales (despensa/alimentación), prima vacacional, aguinaldo, PTU y bono ejecutivo.',
      },
      {
        categoria: 'Cierre de mes',
        detalle: 'Amarre de saldos en cuentas de bloqueos y pensiones.',
      },
      {
        categoria: 'Cierre anual',
        detalle: 'Depuración de cantidad pendiente.',
      },
      {
        categoria: 'Nómina semanal y quincenal',
        detalle: 'Promedio de comisiones.',
      },
      {
        categoria: 'Reporte de INFONAVIT',
        detalle: 'Generación automática para nómina quincenal.',
      },
    ],
  },
  {
    numero: 2,
    ordenTabla: 4,
    responsable: 'Diego',
    gerenciaTabla: 'Cuentas por pagar y gastos de viaje',
    gerencia: 'CUENTAS POR PAGAR (CXP)',
    codigoCorto: 'CXP',
    estatus: 'Definido',
    desarrollosActuales: 29,
    asignacion2027: 15,
    participacion2027: '12.5%',
    totalAcumulado: 44,
    entregables: [
      {
        categoria: 'Pagos y conciliaciones',
        detalle:
          'Contabilizaciones, propuestas de pago de anticipos y compensación de cuentas (importaciones y nacional).',
      },
      {
        categoria: 'Gestión de proveedores',
        detalle: 'Compensación de proveedores, KPIs y reportes.',
      },
      {
        categoria: 'Operación y control',
        detalle:
          'Creación de solicitudes a compras, reportes y dashboards, registro intercompañías, así como contabilización y validación de facturación de boletos.',
      },
    ],
  },
  {
    numero: 3,
    ordenTabla: 9,
    responsable: 'Diego',
    gerenciaTabla: 'Contabilidad electrónica y gestión de proveedores',
    gerencia: 'CONTABILIDAD ELECTRÓNICA Y GESTIÓN DE PROVEEDORES',
    codigoCorto: 'CE y Gestión de Proveedores',
    estatus: 'Definido',
    desarrollosActuales: 33,
    asignacion2027: 6,
    participacion2027: '5.0%',
    totalAcumulado: 39,
    nota: 'Es la gerencia más digitalizada de acuerdo al KPI, por lo que se le dará prioridad a las demás y nos enfocaremos en Gestión de Proveedores.',
    entregables: [
      {
        categoria: 'Gestión de proveedores (Coupa)',
        detalle:
          'Reportes, altas y modificaciones, cifras control y control de cambios (descuentos comerciales).',
      },
      {
        categoria: 'Cumplimiento de ligado',
        detalle:
          'Procesos de calidad de ligado (seguimiento) y REPs no emitidos (CxC).',
      },
      {
        categoria: 'Cumplimiento fiscal y de materialidad',
        detalle:
          'Cifras control REPSE, carga de pedidos en dashboard de testigos de materialidad y actualización diaria de cifras control.',
      },
    ],
  },
  {
    numero: 4,
    ordenTabla: 6,
    responsable: 'Zyan',
    gerenciaTabla: 'Consolidación Información financiera y conciliaciones bancarias',
    gerencia: 'CONSOLIDACIÓN DE INFORMACIÓN FINANCIERA',
    codigoCorto: 'Consolidación Fin.',
    estatus: 'Definido',
    desarrollosActuales: 39,
    asignacion2027: 14,
    participacion2027: '11.7%',
    totalAcumulado: 53,
    entregables: [
      {
        categoria: 'Ejecución del proceso de consolidación',
        detalle:
          'Monitor de consolidación previo y validación de registro de PTU pagada (cuentas de orden, Controlling y FI).',
      },
      {
        categoria: 'Estados financieros y reportes regulados',
        detalle:
          'Flujo de Efectivo Consolidado (emisión mensual) y elaboración de notas, seguimiento y carga de XBRL para reportes trimestrales y anuales a BMV.',
      },
      {
        categoria: 'Presentaciones directivas (CFO y Consejo)',
        detalle:
          'Revisión de gastos corporativos (mes, acumulado y trimestral), integración de Servicios Compartidos y monitor de Estado de Resultados.',
      },
      {
        categoria: 'KPIs de contraloría y conciliaciones',
        detalle:
          'Reportes y seguimiento de KPI de conciliaciones bancarias, análisis de partidas y automatización en la compensación de partidas bancarias.',
      },
    ],
  },
  {
    numero: 5,
    ordenTabla: 5,
    responsable: 'Alexis',
    gerenciaTabla: 'Control de ingresos operaciones',
    gerencia: 'CONTROL DE INGRESOS OPERACIONES',
    codigoCorto: 'Control Ingresos Op.',
    estatus: 'Definido',
    desarrollosActuales: 32,
    asignacion2027: 15,
    participacion2027: '12.5%',
    totalAcumulado: 47,
    entregables: [
      {
        categoria: 'Cierres, amarres y conciliación (AVE)',
        detalle:
          'Cierre amarre de venta de mercaderías y servicios (Liverpool), cierre de cifras mensual servicios, comparativa BW - ECC - PDM - CONTROLLING, validación de impuestos, cifras control físicas y consecutivo de boletas (Suburbia).',
      },
      {
        categoria: 'Reportes comerciales y operativos',
        detalle:
          'Reporte Diario de Ventas (RDV), reportes Mismas Tiendas Mensual (Liverpool, Boutiques y SBB) y ventas especiales Boutiques.',
      },
      {
        categoria: 'Facturación electrónica y gestión',
        detalle:
          'Mitigación de riesgo fiscal (Liverpool y Suburbia), pago a Finkok y reporte por emisión de intereses.',
      },
    ],
  },
  {
    numero: 6,
    ordenTabla: 3,
    responsable: 'Zyan',
    gerenciaTabla: 'Consolidación Operaciones / DILISA',
    gerencia: 'CONSOLIDACIÓN OPERACIONES / DILISA',
    codigoCorto: 'Consolidación Op.',
    estatus: 'Por definir',
    desarrollosActuales: 12,
    asignacion2027: 16,
    participacion2027: '13.3%',
    totalAcumulado: 28,
    entregables: [
      {
        categoria: 'Estatus',
        detalle: 'Procesos por definir.',
      },
    ],
  },
  {
    numero: 7,
    ordenTabla: 1,
    responsable: 'Alexis',
    gerenciaTabla: 'Activo fijo y servicios',
    gerencia: 'ACTIVO FIJO Y SERVICIOS',
    codigoCorto: 'Activo Fijo y Servicios',
    estatus: 'Definido',
    desarrollosActuales: 37,
    asignacion2027: 16,
    participacion2027: '13.3%',
    totalAcumulado: 53,
    entregables: [
      {
        categoria: 'Activo Fijo (Operación y reportes mensuales)',
        detalle:
          'Reportes de Saldos en Obra y Partidas abiertas (Liverpool y Suburbia), ejecución RABAST Sociedades ECC, alimentación de cuentas de orden (utilidad/pérdida), resumen TI/consultorías/cómputo, saldos activos en tránsito, liquidación de gastos por compensar (Suburbia) e integración/amortización de pólizas de seguro.',
      },
      {
        categoria: 'Servicios (Amortizaciones y seguros)',
        detalle:
          'Amortización de guantes contable y fiscal (Sfera), conciliación de diferencias (propuesta vs. pago provisional) y pago de pólizas GMM y Vida.',
      },
      {
        categoria: 'Servicios (Intercompañías y cierre)',
        detalle:
          'Revisión y ejecución de pagos/procesos intercompañías y determinación anual de utilidades del Grupo.',
      },
    ],
  },
  {
    numero: 8,
    ordenTabla: 2,
    responsable: 'Zyan',
    gerenciaTabla: 'Importadoras',
    gerencia: 'SBB, IMPORTADORAS Y EXTRANJERAS LPC',
    codigoCorto: 'SBB / Importadoras',
    estatus: 'Definido',
    desarrollosActuales: 20,
    asignacion2027: 16,
    participacion2027: '13.3%',
    totalAcumulado: 36,
    entregables: [
      {
        categoria: 'Contabilidad China (Soc. 126)',
        detalle:
          'Registro de contabilidad espejo en SAP, operaciones y solicitudes de fondos interempresa (Soc. 110, 112 y 127), cálculo y registro de efecto por conversión (mensual y acumulado), seguimiento de partidas no monetarias, antigüedad de saldos y paquete de cierre.',
      },
      {
        categoria: "Notas para EF's y Dictamen Fiscal (SBB y LPC)",
        detalle:
          'Elaboración de Anexo 15 (secciones de Ingresos y Gastos) para LPC y sociedades 126, 128 y 129.',
      },
    ],
  },
  {
    numero: 9,
    ordenTabla: 7,
    responsable: 'Alexis',
    gerenciaTabla: 'Control de ingresos',
    gerencia: 'CONTROL DE INGRESOS',
    codigoCorto: 'Control de Ingresos',
    estatus: 'Definido',
    desarrollosActuales: 20,
    asignacion2027: 14,
    participacion2027: '11.7%',
    totalAcumulado: 34,
    entregables: [
      {
        categoria: 'Depósito Bancario (Conciliaciones y comisiones EPL)',
        detalle:
          'Rebate (Liverpool y Suburbia), provisión de valeras, 3DS, conciliación Openpay Liverpool, validación adquirente BBVA-SFERA y resumen de devoluciones Prosa.',
      },
      {
        categoria: 'Reportes y cifras control (Medios de pago)',
        detalle:
          'Reporte ejecutivo de cierre de mes de Medios de Pago Liverpool y validación diaria de cuentas puente MSI TE.',
      },
      {
        categoria: 'Validaciones (Gestión de usuarios)',
        detalle:
          'Atención diaria a solicitudes de altas de usuarios en PDM, PDTA, CTE y Facturación.',
      },
    ],
  },
];

const TABLE_ORDERED_GERENCIAS = [...PLAN_2027_GERENCIAS].sort(
  (a, b) => a.ordenTabla - b.ordenTabla
);

export function PlanTrabajo2027Sheet() {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGerenciaNum, setSelectedGerenciaNum] = useState<number | 'ALL'>('ALL');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const executiveSummaryRef = useRef<HTMLDivElement>(null);
  const gerenciaCardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const handleSelectGerenciaAndScroll = (gerenciaNum: number) => {
    setSearchQuery('');
    setSelectedGerenciaNum(gerenciaNum);
    setTimeout(() => {
      const cardEl = gerenciaCardRefs.current[gerenciaNum];
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        executiveSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const filteredGerencias = useMemo(() => {
    return PLAN_2027_GERENCIAS.filter((g) => {
      if (selectedGerenciaNum !== 'ALL' && g.numero !== selectedGerenciaNum) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const matchGerencia =
        g.responsable.toLowerCase().includes(q) ||
        g.gerencia.toLowerCase().includes(q) ||
        g.gerenciaTabla.toLowerCase().includes(q) ||
        g.codigoCorto.toLowerCase().includes(q);
      const matchDeliverables = g.entregables.some(
        (e) =>
          e.categoria.toLowerCase().includes(q) || e.detalle.toLowerCase().includes(q)
      );
      return matchGerencia || matchDeliverables;
    });
  }, [searchQuery, selectedGerenciaNum]);

  const resumenPorResponsable = useMemo(() => {
    const totals: Record<ResponsablePlan2027, number> = { Alexis: 0, Zyan: 0, Diego: 0 };
    PLAN_2027_GERENCIAS.forEach((g) => {
      totals[g.responsable] += g.asignacion2027;
    });
    return totals;
  }, []);

  const handleExportPlan2027Xlsx = async () => {
    try {
      setIsExporting(true);
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Eficiencia de Procesos';
      workbook.created = new Date();

      // Hoja 1: Tabla de Distribución 2027
      const sheetDist = workbook.addWorksheet('Distribución 2027', {
        views: [{ showGridLines: true }],
      });

      sheetDist.columns = [
        { width: 4 },
        { width: 16 },
        { width: 48 },
        { width: 16 },
        { width: 24 },
        { width: 20 },
        { width: 20 },
      ];

      sheetDist.mergeCells('B2:G2');
      const titleDist = sheetDist.getCell('B2');
      titleDist.value = 'DISTRIBUCIÓN PLAN DE TRABAJO 2027 POR GERENCIA';
      titleDist.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
      titleDist.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
      titleDist.alignment = { horizontal: 'center', vertical: 'middle' };
      sheetDist.getRow(2).height = 30;

      const distHeaders = [
        'Responsable',
        'Gerencia',
        'Al 2026',
        'Asignación 2027 (Ajuste)',
        'Participación 2027',
        'Total Acumulado',
      ];
      distHeaders.forEach((h, i) => {
        const col = String.fromCharCode(66 + i);
        const cell = sheetDist.getCell(`${col}4`);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
        cell.alignment = { horizontal: i <= 1 ? 'left' : 'center', vertical: 'middle' };
      });
      sheetDist.getRow(4).height = 24;

      TABLE_ORDERED_GERENCIAS.forEach((g, idx) => {
        const r = 5 + idx;
        sheetDist.getCell(`B${r}`).value = g.responsable;
        sheetDist.getCell(`B${r}`).font = { bold: true, color: { argb: 'FF0F172A' } };

        sheetDist.getCell(`C${r}`).value = g.gerenciaTabla;
        sheetDist.getCell(`C${r}`).font = { bold: true, color: { argb: 'FF0F172A' } };

        sheetDist.getCell(`D${r}`).value = g.desarrollosActuales;
        sheetDist.getCell(`D${r}`).alignment = { horizontal: 'center' };

        sheetDist.getCell(`E${r}`).value = g.asignacion2027;
        sheetDist.getCell(`E${r}`).font = { bold: true };
        sheetDist.getCell(`E${r}`).alignment = { horizontal: 'center' };

        sheetDist.getCell(`F${r}`).value = g.participacion2027;
        sheetDist.getCell(`F${r}`).alignment = { horizontal: 'center' };

        sheetDist.getCell(`G${r}`).value = g.totalAcumulado;
        sheetDist.getCell(`G${r}`).font = { bold: true };
        sheetDist.getCell(`G${r}`).alignment = { horizontal: 'center' };

        for (let c = 66; c <= 71; c++) {
          sheetDist.getCell(`${String.fromCharCode(c)}${r}`).border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          };
        }
      });

      const totalRow = 5 + TABLE_ORDERED_GERENCIAS.length;
      sheetDist.getCell(`B${totalRow}`).value = '—';
      sheetDist.getCell(`C${totalRow}`).value = 'TOTAL';
      sheetDist.getCell(`D${totalRow}`).value = TOTAL_DESARROLLOS_ACTUALES;
      sheetDist.getCell(`E${totalRow}`).value = PROCESOS_PLANIFICADOS;
      sheetDist.getCell(`F${totalRow}`).value = '100.0%';
      sheetDist.getCell(`G${totalRow}`).value = TOTAL_ACUMULADO;
      for (let c = 66; c <= 71; c++) {
        const cell = sheetDist.getCell(`${String.fromCharCode(c)}${totalRow}`);
        cell.font = { bold: true, color: { argb: 'FF0F172A' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        if (c > 67) cell.alignment = { horizontal: 'center' };
      }

      // Hoja 2: Resumen Ejecutivo "¿Qué se hará?"
      const sheet = workbook.addWorksheet('Qué se hará 2027', {
        views: [{ showGridLines: true }],
      });

      sheet.columns = [
        { width: 4 },
        { width: 8 },
        { width: 16 },
        { width: 40 },
        { width: 18 },
        { width: 18 },
        { width: 34 },
        { width: 72 },
        { width: 48 },
      ];

      sheet.mergeCells('B2:I2');
      const titleCell = sheet.getCell('B2');
      titleCell.value = 'AUTOMATIZACIÓN DE PROCESOS CONTABLES Y FINANCIEROS 2027';
      titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
      titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
      titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getRow(2).height = 34;

      sheet.mergeCells('B3:I3');
      const subCell = sheet.getCell('B3');
      subCell.value =
        'Resumen Ejecutivo por Gerencia · 120 Procesos Asignados (Ajuste) + 15 Digitalizaciones por Requerimientos = 135 Total 2027';
      subCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
      subCell.alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getRow(3).height = 24;

      const headerRowIdx = 5;
      const headers = [
        '#',
        'Responsable',
        'Gerencia',
        'Asignación 2027',
        'Acumulado Total',
        'Frente / Línea de Acción',
        '¿Qué se hará? (Alcance y Procesos)',
        'Nota / Contexto',
      ];
      headers.forEach((h, i) => {
        const col = String.fromCharCode(66 + i);
        const cell = sheet.getCell(`${col}${headerRowIdx}`);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
        cell.alignment = {
          horizontal: i === 0 || i === 1 || i === 3 || i === 4 ? 'center' : 'left',
          vertical: 'middle',
        };
      });
      sheet.getRow(headerRowIdx).height = 24;

      let currentRow = headerRowIdx + 1;
      PLAN_2027_GERENCIAS.forEach((g) => {
        g.entregables.forEach((ent, eIdx) => {
          sheet.getCell(`B${currentRow}`).value = eIdx === 0 ? g.numero : '';
          sheet.getCell(`B${currentRow}`).alignment = { horizontal: 'center', vertical: 'top' };

          sheet.getCell(`C${currentRow}`).value = eIdx === 0 ? g.responsable : '';
          sheet.getCell(`C${currentRow}`).font = { bold: true, color: { argb: 'FF1E3A8A' } };
          sheet.getCell(`C${currentRow}`).alignment = { horizontal: 'center', vertical: 'top' };

          sheet.getCell(`D${currentRow}`).value = eIdx === 0 ? g.gerencia : '';
          sheet.getCell(`D${currentRow}`).font = { bold: true, color: { argb: 'FF0F172A' } };
          sheet.getCell(`D${currentRow}`).alignment = { vertical: 'top', wrapText: true };

          sheet.getCell(`E${currentRow}`).value = eIdx === 0 ? g.asignacion2027 : '';
          sheet.getCell(`E${currentRow}`).alignment = { horizontal: 'center', vertical: 'top' };

          sheet.getCell(`F${currentRow}`).value = eIdx === 0 ? g.totalAcumulado : '';
          sheet.getCell(`F${currentRow}`).alignment = { horizontal: 'center', vertical: 'top' };

          sheet.getCell(`G${currentRow}`).value = ent.categoria;
          sheet.getCell(`G${currentRow}`).font = { bold: true, color: { argb: 'FF1E293B' } };
          sheet.getCell(`G${currentRow}`).alignment = { vertical: 'top', wrapText: true };

          sheet.getCell(`H${currentRow}`).value = ent.detalle;
          sheet.getCell(`H${currentRow}`).alignment = { vertical: 'top', wrapText: true };

          sheet.getCell(`I${currentRow}`).value = eIdx === 0 ? g.nota || '' : '';
          sheet.getCell(`I${currentRow}`).font = { italic: true, color: { argb: 'FF92400E' } };
          sheet.getCell(`I${currentRow}`).alignment = { vertical: 'top', wrapText: true };

          for (let c = 66; c <= 73; c++) {
            const cell = sheet.getCell(`${String.fromCharCode(c)}${currentRow}`);
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            };
          }
          currentRow++;
        });
      });

      currentRow += 1;
      sheet.mergeCells(`B${currentRow}:I${currentRow}`);
      const noteCell = sheet.getCell(`B${currentRow}`);
      noteCell.value =
        'Nota importante: Dependemos de cambios e impactos que puedan surgir durante el ejercicio 2027 (operativos, fiscales, normativos o de sistemas).';
      noteCell.font = { bold: true, italic: true, color: { argb: 'FF92400E' } };
      noteCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
      noteCell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      sheet.getRow(currentRow).height = 24;

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Plan_de_Trabajo_2027_Automatizacion_Contable_Financiera.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting Plan 2027:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner Ejecutivo Hoja 4 */}
      <div className="bg-white border-2 border-slate-200/90 rounded-2xl p-6 text-slate-900 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-100/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-indigo-100/30 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hoja 4 · Resumen Ejecutivo por Gerencia</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">
              Plan de trabajo 2027: Automatización de Procesos Contables y Financieros
            </h2>
            <p className="text-slate-600 text-xs md:text-sm leading-relaxed">
              Para 2027 se contempla una asignación planificada de{' '}
              <strong className="text-blue-700 font-bold">120 procesos</strong> entre las{' '}
              <strong className="text-slate-900 font-bold">9 gerencias</strong>, más{' '}
              <strong className="text-violet-700 font-bold">
                15 digitalizaciones para la atención de requerimientos
              </strong>{' '}
              (<strong className="text-slate-900 font-bold">135 procesos en 2027</strong>), alcanzando un total acumulado de{' '}
              <strong className="text-emerald-700 font-bold">357 desarrollos</strong> al cierre del ejercicio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportPlan2027Xlsx}
              disabled={isExporting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isExporting ? 'Generando Excel...' : 'Descargar Plan 2027 .xlsx'}</span>
            </button>
          </div>
        </div>

        {/* 4 Tarjetas KPI de Capacidad 2027 */}
        <div className="relative z-10 mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-50/90 border border-slate-200 rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
              <span>Total Procesos 2027</span>
              <Layers className="w-4 h-4 text-slate-700" />
            </div>
            <div className="text-3xl font-black font-mono text-slate-900 tabular-nums">
              {TOTAL_PROCESOS_2027}
            </div>
            <div className="text-[11px] text-slate-600">
              120 asignación plan + 15 requerimientos
            </div>
          </div>

          <div className="bg-violet-50/60 border border-violet-200 rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-violet-700">
              <span>Digitalizaciones Reqs.</span>
              <SlidersHorizontal className="w-4 h-4 text-violet-600" />
            </div>
            <div className="text-3xl font-black font-mono text-violet-900 tabular-nums">
              {DIGITALIZACIONES_REQUERIMIENTOS}
            </div>
            <div className="text-[11px] text-violet-700">
              Para atención de requerimientos ({((DIGITALIZACIONES_REQUERIMIENTOS / TOTAL_PROCESOS_2027) * 100).toFixed(1)}%)
            </div>
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-blue-700">
              <span>Asignación Plan 2027</span>
              <CalendarCheck className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-3xl font-black font-mono text-blue-900 tabular-nums">
              {PROCESOS_PLANIFICADOS}
            </div>
            <div className="text-[11px] text-blue-700">
              Distribuidos entre las 9 gerencias
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-700">
              <span>Total Acumulado</span>
              <Target className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-3xl font-black font-mono text-emerald-900 tabular-nums">
              {TOTAL_ACUMULADO}
            </div>
            <div className="text-[11px] text-emerald-800 font-mono">
              {TOTAL_DESARROLLOS_ACTUALES} al 2026 + {PROCESOS_PLANIFICADOS} en 2027
            </div>
          </div>
        </div>

        {/* Barra visual de composición de los 135 procesos 2027 */}
        <div className="relative z-10 mt-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
            <span>Composición del Plan 2027 ({TOTAL_PROCESOS_2027} Procesos Totales)</span>
            <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-blue-800 font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                {PROCESOS_PLANIFICADOS} Asignación 2027 ({((PROCESOS_PLANIFICADOS / TOTAL_PROCESOS_2027) * 100).toFixed(1)}%)
              </span>
              <span className="flex items-center gap-1.5 text-violet-800 font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-violet-600 inline-block" />
                {DIGITALIZACIONES_REQUERIMIENTOS} Digitalizaciones Requerimientos ({((DIGITALIZACIONES_REQUERIMIENTOS / TOTAL_PROCESOS_2027) * 100).toFixed(1)}%)
              </span>
            </div>
          </div>
          <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-slate-200">
            <div
              style={{ width: `${(PROCESOS_PLANIFICADOS / TOTAL_PROCESOS_2027) * 100}%` }}
              className="bg-blue-600 h-full transition-all"
              title="120 Procesos Planificados por Gerencia"
            />
            <div
              style={{ width: `${(DIGITALIZACIONES_REQUERIMIENTOS / TOTAL_PROCESOS_2027) * 100}%` }}
              className="bg-violet-600 h-full transition-all"
              title="15 Digitalizaciones para Atención de Requerimientos"
            />
          </div>
        </div>
      </div>

      {/* Nota obligatoria de dependencia de cambios e impactos */}
      <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex items-start gap-3 shadow-2xs">
        <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-0.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
            Nota de Planeación y Dependencias 2027
          </div>
          <p className="text-xs md:text-sm text-amber-950 font-medium leading-relaxed">
            La ejecución, alcance y distribución de los procesos del Plan de Trabajo 2027{' '}
            <strong className="font-extrabold underline decoration-amber-600/60">
              dependen de cambios e impactos
            </strong>{' '}
            operativos, fiscales, regulatorios o tecnológicos que puedan presentarse durante el año.
          </p>
        </div>
      </div>

      {/* Tabla Resumen de Distribución 2027 */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              <span>Distribución por Gerencia y Responsable 2027 (120 Procesos)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Haz clic en cualquier gerencia para consultar su alcance en "¿Qué se hará? · Resumen Ejecutivo por Gerencia".
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold font-mono">
              Alexis: {resumenPorResponsable.Alexis}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-violet-50 text-violet-800 border border-violet-200 text-[11px] font-bold font-mono">
              Zyan: {resumenPorResponsable.Zyan}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold font-mono">
              Diego: {resumenPorResponsable.Diego}
            </span>
            <span className="px-3 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold font-mono">
              237 Al 2026 + 120 en 2027 = 357 Acumulado
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Responsable</th>
                <th className="py-3 px-4">Gerencia</th>
                <th className="py-3 px-4 text-center">Al 2026</th>
                <th className="py-3 px-4 text-center">Asignación 2027 (Ajuste)</th>
                <th className="py-3 px-4 text-center">Participación 2027</th>
                <th className="py-3 px-4 text-center">Total Acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {TABLE_ORDERED_GERENCIAS.map((g) => {
                const isSelected = selectedGerenciaNum === g.numero;
                const isPending = g.estatus === 'Por definir';
                return (
                  <tr
                    key={g.numero}
                    onClick={() => handleSelectGerenciaAndScroll(g.numero)}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                    title={`Haz clic para ir a la sección de ${g.gerenciaTabla} en ¿Qué se hará?`}
                  >
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                          RESPONSABLE_BADGE_STYLES[g.responsable]
                        }`}
                      >
                        {g.responsable}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="hover:text-blue-700 hover:underline decoration-blue-400">
                          {g.gerenciaTabla}
                        </span>
                        {isPending && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            Por definir
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-700 font-semibold">
                      {g.desarrollosActuales}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-900 border border-slate-200 font-mono font-black">
                        {g.asignacion2027}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-700 font-semibold">
                      {g.participacion2027}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-black text-slate-900">
                      {g.totalAcumulado}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                <td className="py-3 px-4 font-mono">—</td>
                <td className="py-3 px-4">TOTAL</td>
                <td className="py-3 px-4 text-center font-mono">
                  {TOTAL_DESARROLLOS_ACTUALES}
                </td>
                <td className="py-3 px-4 text-center font-mono text-blue-900">
                  {PROCESOS_PLANIFICADOS}
                </td>
                <td className="py-3 px-4 text-center font-mono">100.0%</td>
                <td className="py-3 px-4 text-center font-mono text-emerald-900">
                  {TOTAL_ACUMULADO}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Sección "¿Qué se hará?": Resumen Ejecutivo por Gerencia */}
      <div
        ref={executiveSummaryRef}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5 scroll-mt-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 mb-1">
              <ListChecks className="w-4 h-4" />
              <span>¿Qué se hará? · Resumen Ejecutivo por Gerencia</span>
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">
              AUTOMATIZACIÓN DE PROCESOS CONTABLES Y FINANCIEROS 2027
            </h3>
          </div>

          {/* Buscador */}
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar gerencia, responsable o palabra clave..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
            />
          </div>
        </div>

        {/* Filtros rápidos por gerencia */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedGerenciaNum('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
              selectedGerenciaNum === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Todas las Gerencias (9)
          </button>
          {PLAN_2027_GERENCIAS.map((g) => (
            <button
              key={g.numero}
              type="button"
              onClick={() =>
                setSelectedGerenciaNum(selectedGerenciaNum === g.numero ? 'ALL' : g.numero)
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                selectedGerenciaNum === g.numero
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {g.numero}. {g.codigoCorto}
            </button>
          ))}
        </div>

        {/* Grid de tarjetas por Gerencia */}
        <div
          className={`grid gap-4 ${
            filteredGerencias.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
          }`}
        >
          {filteredGerencias.map((g) => {
            const isPending = g.estatus === 'Por definir';
            const isHighlighted = selectedGerenciaNum === g.numero;
            return (
              <div
                key={g.numero}
                ref={(el) => {
                  gerenciaCardRefs.current[g.numero] = el;
                }}
                className={`rounded-xl border p-5 flex flex-col justify-between transition-all scroll-mt-6 ${
                  isPending
                    ? 'bg-amber-50/40 border-amber-300'
                    : isHighlighted
                    ? 'bg-blue-50/30 border-blue-400 ring-2 ring-blue-500/20 shadow-xs'
                    : 'bg-slate-50/60 border-slate-200 hover:border-blue-300'
                }`}
              >
                <div className="space-y-4">
                  {/* Cabecera de Gerencia */}
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-black text-sm shrink-0 ${
                          isPending
                            ? 'bg-amber-500 text-white'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        {g.numero}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-sm leading-snug">
                          {g.gerencia}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border ${
                              RESPONSABLE_BADGE_STYLES[g.responsable]
                            }`}
                          >
                            <UserCheck className="w-3 h-3" />
                            {g.responsable}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {g.asignacion2027} procesos 2027 ({g.participacion2027})
                          </span>
                          <span className="text-[11px] font-mono text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {g.desarrollosActuales} al 2026 → {g.totalAcumulado} acumulados
                          </span>
                          {isPending && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                              Por definir
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Lista de Entregables */}
                  <ul className="space-y-2.5">
                    {g.entregables.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                        <span
                          className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                            isPending ? 'bg-amber-500' : 'bg-blue-600'
                          }`}
                        />
                        <div className="text-slate-700">
                          <strong className="text-slate-900 font-bold">{item.categoria}:</strong>{' '}
                          <span>{item.detalle}</span>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Nota explicativa de la gerencia */}
                  {g.nota && (
                    <div className="mt-3 rounded-lg bg-amber-50/90 border border-amber-200 p-3 flex items-start gap-2.5">
                      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div className="text-xs text-amber-950 leading-relaxed">
                        <strong className="font-bold text-amber-900">Nota:</strong>{' '}
                        <span>{g.nota}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filteredGerencias.length === 0 && (
          <div className="text-center py-10 text-slate-500 text-sm">
            No se encontraron coincidencias para "{searchQuery}".
          </div>
        )}
      </div>
    </div>
  );
}
