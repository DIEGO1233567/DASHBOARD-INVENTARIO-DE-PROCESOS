import React, { useEffect, useMemo, useRef, useState } from 'react';
import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  Link2,
  Lock,
  RefreshCw,
  Send,
  Upload,
  X,
} from 'lucide-react';
import {
  colIndexToA1Letter,
  ExternalSheetRawData,
  fetchRawExternalSheetTab,
  OAUTH_WRITE_SCOPE,
  requestGoogleAccessToken,
  writeCellsBatchToGoogleSheet,
} from '../services/googleDriveService';
import type { AssignedProcessItem, TeamMemberConfig } from './PlanTrabajo2027EfSheet';

export interface DiegoImportedRowAdjustment {
  recordId: string;
  memberId?: string;
  deliveryMonth?: number;
  responsableDali?: string;
  fechaInicioPlan?: string;
  fechaFinPlan?: string;
  jefeEncargado?: string;
}

interface DiegoSheetFillModalProps {
  isOpen: boolean;
  initialMode?: 'import' | 'fill';
  onClose: () => void;
  assignedItems: AssignedProcessItem[];
  teamMembers: TeamMemberConfig[];
  onImportAdjustments?: (
    adjustments: DiegoImportedRowAdjustment[],
    options: { lockPersons: boolean }
  ) => void;
}

interface MatchedExternalRow {
  sheetRowNumber: number; // 1-based row in Google Sheet
  gerencia: string;
  areaSubArea: string;
  procesoMacro: string;
  actividadProceso: string;
  currentJefe: string;
  currentRespDali: string;
  currentFechaInicio: string;
  currentFechaFin: string;
  matchedItem: AssignedProcessItem | null;
  importedMember: TeamMemberConfig | null;
  importedMonth: number | null;
  importedFechaInicioDisplay: string;
  importedFechaFinDisplay: string;
  hasPersonChange: boolean;
  hasMonthChange: boolean;
  hasDateTextChange: boolean;
  hasAnyChange: boolean;
  newResponsableDali: string;
  deliveryMonth: number;
  newFechaInicioDisplay: string; // DD/MM/YYYY
  newFechaInicioIso: string; // YYYY-MM-DD (locale-safe for Google Sheets API)
  matchStatus: 'exact' | 'activity' | 'auto';
  rawRowValues: any[];
}

function normText(val: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normAlphaNum(val: string): string {
  return normText(val)
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findHeaderCol(headers: string[], exact: string[], partial: string[]): number {
  for (const kw of exact) {
    const t = normText(kw);
    const idx = headers.findIndex((h) => normText(h) === t);
    if (idx !== -1) return idx;
  }
  for (const kw of partial) {
    const t = normText(kw);
    const idx = headers.findIndex((h) => normText(h).includes(t));
    if (idx !== -1) return idx;
  }
  return -1;
}

const SPANISH_MONTHS = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

const MONTH_LABELS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

function parseMonthNumberFromText(val: string): number | null {
  const n = normText(val);
  if (!n) return null;
  const num = Number(n);
  if (Number.isInteger(num) && num >= 1 && num <= 12) return num;
  const idx = SPANISH_MONTHS.findIndex((m) => n.includes(m) || n.includes(m.slice(0, 3)));
  return idx !== -1 ? idx + 1 : null;
}

/**
 * Auto-detects whether slash/dash numeric dates in a column follow DD/MM/YYYY (default MX)
 * or MM/DD/YYYY (US Sheets locale, e.g. 5/1/2027 for May 1).
 */
function detectDateOrderIsMonthFirst(rawDates: string[]): boolean {
  let seenFirstGt12 = false;
  let seenSecondGt12 = false;
  let firstIsOneCount = 0;
  let secondIsOneCount = 0;

  for (const raw of rawDates) {
    const s = String(raw || '').trim();
    const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if (!m) continue;
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    if (p1 > 12) seenFirstGt12 = true;
    if (p2 > 12) seenSecondGt12 = true;
    if (p1 === 1 && p2 >= 1 && p2 <= 12) firstIsOneCount += 1;
    if (p2 === 1 && p1 >= 1 && p1 <= 12) secondIsOneCount += 1;
  }

  if (seenSecondGt12 && !seenFirstGt12) return true;
  if (seenFirstGt12 && !seenSecondGt12) return false;
  // If dates are 1st-of-month across rows (e.g. 5/1/2027 vs 01/05/2027):
  if (secondIsOneCount > firstIsOneCount && secondIsOneCount >= 2) return true;
  return false;
}

function parseDateMonthAndDisplay(
  raw: string,
  monthFirstLocale: boolean
): { month: number | null; display: string } {
  const s = String(raw || '').trim();
  if (!s || s === '-' || normText(s) === 'N/A') {
    return { month: null, display: '' };
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (iso) {
    const y = iso[1];
    const mo = Number(iso[2]);
    const d = Number(iso[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return {
        month: mo,
        display: `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`,
      };
    }
  }

  // Numeric DD/MM/YYYY or MM/DD/YYYY (also supports 2-digit year)
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    const yearStr = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];

    let day = p1;
    let month = p2;
    if (monthFirstLocale) {
      month = p1;
      day = p2;
    }
    if (month > 12 && day <= 12) {
      const tmp = month;
      month = day;
      day = tmp;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        month,
        display: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${yearStr}`,
      };
    }
  }

  // Named month like "Mayo 2027" or "01-may-2027"
  const textMonth = parseMonthNumberFromText(s);
  if (textMonth) {
    return { month: textMonth, display: s };
  }

  return { month: null, display: s };
}

function resolveTeamMemberFromText(
  rawName: string,
  teamMembers: TeamMemberConfig[]
): TeamMemberConfig | null {
  const n = normText(rawName);
  if (!n || n === '-' || n === 'N/A' || n === 'SIN ASIGNAR' || n === 'PENDIENTE') {
    return null;
  }

  // 1. Exact full name match
  const exact = teamMembers.find((m) => normText(m.name) === n);
  if (exact) return exact;

  // Prefer Diego's team first when matching partial/first names
  const ordered = [
    ...teamMembers.filter((m) => m.teamId === 'diego'),
    ...teamMembers.filter((m) => m.teamId !== 'diego'),
  ];

  // 2. Clean substring match (unique)
  const subMatches = ordered.filter((m) => {
    const mn = normText(m.name);
    return mn.includes(n) || n.includes(mn);
  });
  if (subMatches.length === 1) return subMatches[0];

  // 3. Token-level matching (e.g. "Ericka Velazquez", "Oscar", "Catherine", "Karen")
  const tokens = n
    .replace(/[^A-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return null;

  const tokenMatches = ordered.filter((m) => {
    const mTokens = normText(m.name).split(/\s+/);
    return tokens.every((t) => mTokens.some((mt) => mt === t || mt.startsWith(t)));
  });
  if (tokenMatches.length > 0) {
    return tokenMatches[0];
  }

  return null;
}

function formatFirstDayDisplay(monthNum: number): string {
  const m = Math.max(1, Math.min(12, Math.round(monthNum || 1)));
  return `01/${String(m).padStart(2, '0')}/2027`;
}

function formatFirstDayIso(monthNum: number): string {
  const m = Math.max(1, Math.min(12, Math.round(monthNum || 1)));
  return `2027-${String(m).padStart(2, '0')}-01`;
}

const DIEGO_TEAM_NAMES = [
  'Ericka Itzel Velázquez Fonseca',
  'Ana Catherine Vázquez Díaz',
  'Oscar Andrés Bucio Cruz',
  'Karen Lizzeth Rivera Cid',
  'Daniel García Velázquez',
];

const DEFAULT_DIEGO_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1it91Ff8aIX2z6hp9kfFVO-D-3kwUaYCvgKCCVwjhqq4/edit?usp=sharing';

export const DiegoSheetFillModal: React.FC<DiegoSheetFillModalProps> = ({
  isOpen,
  initialMode = 'import',
  onClose,
  assignedItems,
  teamMembers,
  onImportAdjustments,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [modalMode, setModalMode] = useState<'import' | 'fill'>(initialMode);
  const [lockImportedPersons, setLockImportedPersons] = useState<boolean>(true);
  const [onlyChangesFilter, setOnlyChangesFilter] = useState<boolean>(false);

  const [sheetUrl, setSheetUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('liverpool_diego_sheet_url_v1') || DEFAULT_DIEGO_SHEET_URL;
    } catch {
      return DEFAULT_DIEGO_SHEET_URL;
    }
  });
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [externalData, setExternalData] = useState<ExternalSheetRawData | null>(null);
  const [isLoadingSheet, setIsLoadingSheet] = useState<boolean>(false);
  const [isWritingSheet, setIsWritingSheet] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setModalMode(initialMode);
    }
  }, [isOpen, initialMode]);

  const diegoItems = useMemo(
    () => assignedItems.filter((it) => it.teamId === 'diego'),
    [assignedItems]
  );

  // Ordered items prioritizing Diego's team first for 1-to-1 matching
  const orderedAssignedItems = useMemo(
    () => [...diegoItems, ...assignedItems.filter((it) => it.teamId !== 'diego')],
    [assignedItems, diegoItems]
  );

  // Parse loaded external sheet rows for BOTH importing acomodos and filling Diego's Sheet
  const parsedExternal = useMemo(() => {
    if (!externalData || externalData.rows.length < 2) return null;

    const rows = externalData.rows;
    let headerRowIndex = 0;
    let bestScore = -1;

    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r] || [];
      const joined = row.map((c) => normText(String(c || ''))).join(' | ');
      let score = 0;
      if (joined.includes('RESPONSABLE DALI') || joined.includes('DALI')) score += 4;
      if (joined.includes('FECHA INICIO')) score += 3;
      if (joined.includes('GERENCIA')) score += 3;
      if (joined.includes('ACTIVIDAD')) score += 4;
      if (joined.includes('PROCESO MACRO')) score += 2;
      if (score > bestScore) {
        bestScore = score;
        headerRowIndex = r;
      }
    }

    const headers = (rows[headerRowIndex] || []).map((h) => String(h || '').trim());
    const colJefe = findHeaderCol(
      headers,
      ['JEFE ENCARGADO', 'JEFE'],
      ['JEFE']
    );
    let colRespDali = findHeaderCol(
      headers,
      ['RESPONSABLE DALI', 'REPONSABLE DALI'],
      ['DALI']
    );
    if (colRespDali === -1) colRespDali = 1; // Col B

    let colFechaInicio = findHeaderCol(
      headers,
      ['FECHA INICIO PLAN', 'FECHA INICIO'],
      ['FECHA INICIO']
    );
    if (colFechaInicio === -1) colFechaInicio = 2; // Col C

    const colFechaFin = findHeaderCol(
      headers,
      ['FECHA FIN PLAN', 'FECHA FIN'],
      ['FECHA FIN']
    );
    const colGerencia = findHeaderCol(headers, ['GERENCIA'], ['GERENCIA']);
    const colArea = findHeaderCol(
      headers,
      ['AREA / SUBAREA', 'ÁREA / SUBÁREA', 'AREA'],
      ['SUBAREA', 'AREA']
    );
    const colMacro = findHeaderCol(headers, ['PROCESO MACRO', 'MACRO'], ['MACRO']);
    const colAct = findHeaderCol(
      headers,
      ['ACTIVIDAD / PROCESO', 'ACTIVIDAD/PROCESO', 'ACTIVIDAD'],
      ['ACTIVIDAD']
    );
    const colPersonaEnc = findHeaderCol(
      headers,
      ['PERSONA ENCARGADA', 'ENCARGADO', 'RESPONSABLE'],
      ['PERSONA ENCARGADA']
    );
    const colMesEntrega = findHeaderCol(
      headers,
      ['MES DE ENTREGA 2027', 'MES ENTREGA 2027', 'MES DE ENTREGA', 'MES ENTREGA'],
      ['MES DE ENTREGA', 'MES ENTREGA']
    );

    // Detect date order across the FECHA INICIO PLAN column
    const rawFechaInicioVals = rows
      .slice(headerRowIndex + 1)
      .map((r) =>
        colFechaInicio >= 0 && r?.[colFechaInicio] !== undefined
          ? String(r[colFechaInicio])
          : ''
      );
    const isMonthFirstDates = detectDateOrderIsMonthFirst(rawFechaInicioVals);

    // Build lookup buckets supporting multiple items per key so duplicates match 1-to-1
    const byGerAreaMacroAct = new Map<string, AssignedProcessItem[]>();
    const byGerMacroAct = new Map<string, AssignedProcessItem[]>();
    const byGerAct = new Map<string, AssignedProcessItem[]>();
    const byAct = new Map<string, AssignedProcessItem[]>();
    const byAlphaGerAct = new Map<string, AssignedProcessItem[]>();
    const byAlphaAct = new Map<string, AssignedProcessItem[]>();

    const pushMap = (map: Map<string, AssignedProcessItem[]>, key: string, item: AssignedProcessItem) => {
      if (!key) return;
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    };

    orderedAssignedItems.forEach((it) => {
      const g = normText(it.gerencia);
      const ar = normText(it.areaSubArea);
      const m = normText(it.procesoMacro);
      const a = normText(it.actividadProceso);
      if (g && ar && m && a) pushMap(byGerAreaMacroAct, `${g}|||${ar}|||${m}|||${a}`, it);
      if (g && m && a) pushMap(byGerMacroAct, `${g}|||${m}|||${a}`, it);
      if (g && a) pushMap(byGerAct, `${g}|||${a}`, it);
      if (a) pushMap(byAct, a, it);

      const ag = normAlphaNum(it.gerencia);
      const aa = normAlphaNum(it.actividadProceso);
      if (ag && aa) pushMap(byAlphaGerAct, `${ag}|||${aa}`, it);
      if (aa) pushMap(byAlphaAct, aa, it);
    });

    const usedRecordIds = new Set<string>();
    const pickUnused = (list?: AssignedProcessItem[]): AssignedProcessItem | undefined => {
      if (!list || list.length === 0) return undefined;
      return list.find((it) => !usedRecordIds.has(it.id));
    };

    const matchedRows: MatchedExternalRow[] = [];
    let lastGer = '';
    let lastJefe = '';
    let autoCounter = 0;

    for (let i = headerRowIndex + 1; i < rows.length; i++) {
      const row = rows[i] || [];
      if (!row.some((c) => c !== undefined && String(c).trim() !== '')) {
        lastGer = '';
        continue;
      }

      const getCell = (idx: number) =>
        idx >= 0 && row[idx] !== undefined && row[idx] !== null ? String(row[idx]).trim() : '';

      const actVal = getCell(colAct);
      let gerVal = getCell(colGerencia);
      const areaVal = getCell(colArea);
      const macroVal = getCell(colMacro);
      let jefeVal = getCell(colJefe);

      const uAct = normText(actVal);
      const uGer = normText(gerVal);
      if (
        uAct === 'TOTAL' ||
        uAct === 'TOTAL GENERAL' ||
        uGer === 'TOTAL' ||
        uAct === 'ACTIVIDAD / PROCESO' ||
        uGer === 'GERENCIA'
      ) {
        continue;
      }
      if (!actVal && !gerVal && !macroVal) continue;

      if (gerVal) lastGer = gerVal;
      else if (lastGer) gerVal = lastGer;

      if (jefeVal) lastJefe = jefeVal;
      else if (lastJefe) jefeVal = lastJefe;

      const sheetRowNumber = (externalData.rowOffset || 0) + i + 1;

      const gNorm = normText(gerVal);
      const arNorm = normText(areaVal);
      const mNorm = normText(macroVal);
      const aNorm = normText(actVal);
      const gAlpha = normAlphaNum(gerVal);
      const aAlpha = normAlphaNum(actVal);

      const currentRespDali = getCell(colRespDali);
      const currentFechaInicio = getCell(colFechaInicio);
      const currentFechaFin = getCell(colFechaFin);
      const directPersonCell = getCell(colPersonaEnc);
      const directMonthCell = parseMonthNumberFromText(getCell(colMesEntrega));

      let matchedItem: AssignedProcessItem | undefined;
      let matchStatus: 'exact' | 'activity' | 'auto' = 'exact';

      if (gNorm && arNorm && mNorm && aNorm) {
        matchedItem = pickUnused(byGerAreaMacroAct.get(`${gNorm}|||${arNorm}|||${mNorm}|||${aNorm}`));
      }
      if (!matchedItem && gNorm && mNorm && aNorm) {
        matchedItem = pickUnused(byGerMacroAct.get(`${gNorm}|||${mNorm}|||${aNorm}`));
      }
      if (!matchedItem && gNorm && aNorm) {
        matchedItem = pickUnused(byGerAct.get(`${gNorm}|||${aNorm}`));
      }
      if (!matchedItem && gAlpha && aAlpha) {
        matchedItem = pickUnused(byAlphaGerAct.get(`${gAlpha}|||${aAlpha}`));
      }
      if (!matchedItem && aNorm) {
        matchedItem = pickUnused(byAct.get(aNorm)) || pickUnused(byAlphaAct.get(aAlpha));
        if (matchedItem) matchStatus = 'activity';
      }
      if (matchedItem) {
        usedRecordIds.add(matchedItem.id);
      } else {
        matchStatus = 'auto';
      }

      // Resolve imported values from Diego's sheet
      const importedMember =
        resolveTeamMemberFromText(currentRespDali, teamMembers) ||
        resolveTeamMemberFromText(directPersonCell, teamMembers);

      const parsedStart = parseDateMonthAndDisplay(currentFechaInicio, isMonthFirstDates);
      const parsedEnd = parseDateMonthAndDisplay(currentFechaFin, isMonthFirstDates);
      const importedMonth = parsedStart.month || directMonthCell;
      const importedFechaInicioDisplay = parsedStart.display;
      const importedFechaFinDisplay = parsedEnd.display || currentFechaFin;

      const hasPersonChange = Boolean(
        importedMember && matchedItem && importedMember.id !== matchedItem.memberId
      );
      const hasMonthChange = Boolean(
        importedMonth && matchedItem && importedMonth !== matchedItem.deliveryMonth
      );
      const hasDateTextChange = Boolean(
        matchedItem &&
          ((importedFechaInicioDisplay &&
            importedFechaInicioDisplay !== (matchedItem.fechaInicioPlan || '')) ||
            (importedFechaFinDisplay &&
              importedFechaFinDisplay !== (matchedItem.fechaFinPlan || '')))
      );

      // Values for 'fill' mode (when writing TO Diego's Sheet)
      let newResponsableDali = directPersonCell || matchedItem?.memberName || '';
      if (!newResponsableDali) {
        const rowHay = `${gNorm} | ${mNorm} | ${aNorm}`;
        const inBalance =
          gNorm.includes('BALANCE GENERAL') ||
          mNorm.includes('BALANCE GENERAL') ||
          aNorm.includes('BALANCE GENERAL');
        const isCeProv =
          gNorm.includes('GESTION DE PROVEEDORES') ||
          gNorm.includes('CONTABILIDAD ELECTRONICA') ||
          gNorm.startsWith('CE ');

        if (gNorm.includes('NOMINA')) {
          newResponsableDali = 'Daniel García Velázquez';
        } else if (rowHay.includes('CAPITAL CONTABLE')) {
          newResponsableDali = 'Karen Lizzeth Rivera Cid';
        } else if (
          rowHay.includes('INVERSIONES') ||
          (inBalance && rowHay.includes('INVERSION')) ||
          gNorm.includes('SBB') ||
          gNorm.includes('IMPORTADORAS') ||
          gNorm.includes('EXTRANJERAS') ||
          ((gNorm.includes('CONSOLIDACION') || gNorm.includes('DILISA')) &&
            (aNorm.includes('VENABO') || mNorm.includes('VENABO')))
        ) {
          newResponsableDali = 'Oscar Andrés Bucio Cruz';
        } else if (
          rowHay.includes('ASOCIADOS') ||
          rowHay.includes('ACREEDORES DIVERSOS') ||
          rowHay.includes('ACREEDORES') ||
          (inBalance && rowHay.includes('PROVEEDORES') && !isCeProv)
        ) {
          newResponsableDali = 'Ana Catherine Vázquez Díaz';
        } else if (rowHay.includes('CLIENTES')) {
          newResponsableDali = 'Ericka Itzel Velázquez Fonseca';
        } else {
          const nonNomina = DIEGO_TEAM_NAMES.filter((n) => n !== 'Daniel García Velázquez');
          newResponsableDali = nonNomina[autoCounter % nonNomina.length];
          autoCounter += 1;
        }
      }

      const deliveryMonth =
        directMonthCell || matchedItem?.deliveryMonth || ((matchedRows.length % 12) + 1);

      matchedRows.push({
        sheetRowNumber,
        gerencia: gerVal || 'Sin Gerencia',
        areaSubArea: areaVal || '',
        procesoMacro: macroVal || 'General',
        actividadProceso: actVal || macroVal || `Fila ${sheetRowNumber}`,
        currentJefe: jefeVal,
        currentRespDali,
        currentFechaInicio,
        currentFechaFin,
        matchedItem: matchedItem || null,
        importedMember,
        importedMonth,
        importedFechaInicioDisplay,
        importedFechaFinDisplay,
        hasPersonChange,
        hasMonthChange,
        hasDateTextChange,
        hasAnyChange: hasPersonChange || hasMonthChange || hasDateTextChange,
        newResponsableDali,
        deliveryMonth,
        newFechaInicioDisplay: formatFirstDayDisplay(deliveryMonth),
        newFechaInicioIso: formatFirstDayIso(deliveryMonth),
        matchStatus: directPersonCell ? 'exact' : matchStatus,
        rawRowValues: row,
      });
    }

    const matchedToPlanCount = matchedRows.filter((r) => Boolean(r.matchedItem)).length;
    const changesCount = matchedRows.filter((r) => r.hasAnyChange).length;
    const personOrMonthChangesCount = matchedRows.filter(
      (r) => r.hasPersonChange || r.hasMonthChange
    ).length;

    return {
      headerRowIndex,
      headers,
      colRespDali,
      colFechaInicio,
      respColLetter: colIndexToA1Letter(colRespDali),
      fechaColLetter: colIndexToA1Letter(colFechaInicio),
      matchedRows,
      matchedToPlanCount,
      changesCount,
      personOrMonthChangesCount,
    };
  }, [externalData, orderedAssignedItems, teamMembers]);

  const visibleImportRows = useMemo(() => {
    if (!parsedExternal) return [];
    if (!onlyChangesFilter) return parsedExternal.matchedRows;
    return parsedExternal.matchedRows.filter((r) => r.hasAnyChange || !r.matchedItem);
  }, [parsedExternal, onlyChangesFilter]);

  if (!isOpen) return null;

  const handleLoadExternalGoogleSheet = (tabOverride?: string) => {
    const trimmed = sheetUrl.trim();
    if (!trimmed) {
      setStatusMsg({
        type: 'error',
        text: 'Pega el enlace o ID del Google Sheet del equipo de Diego.',
      });
      return;
    }
    try {
      localStorage.setItem('liverpool_diego_sheet_url_v1', trimmed);
    } catch {
      // ignore
    }

    setIsLoadingSheet(true);
    setStatusMsg({ type: 'info', text: 'Leyendo Google Sheet del equipo de Diego...' });

    requestGoogleAccessToken(
      async (token) => {
        try {
          const data = await fetchRawExternalSheetTab(token, trimmed, tabOverride);
          setExternalData(data);
          setSelectedTab(data.activeSheetTitle);
          setStatusMsg({
            type: 'success',
            text:
              modalMode === 'import'
                ? `Hoja "${data.activeSheetTitle}" leída correctamente. Revisa los acomodos detectados y haz clic en "Incluir acomodos en el Plan Detallado".`
                : `Hoja "${data.activeSheetTitle}" leída correctamente. Revisa la vista previa y aplica los cambios.`,
          });
        } catch (err: any) {
          setStatusMsg({
            type: 'error',
            text: err?.message || 'No se pudo leer el Google Sheet indicado.',
          });
        } finally {
          setIsLoadingSheet(false);
        }
      },
      (err) => {
        setIsLoadingSheet(false);
        setStatusMsg({ type: 'error', text: err });
      }
    );
  };

  const handleUploadLocalDiegoExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellNF: true, cellText: true });
      const firstTitle =
        wb.SheetNames.find((n) => normText(n).includes('DIEGO') || normText(n).includes('PLAN')) ||
        wb.SheetNames[0];
      const ws = wb.Sheets[firstTitle];
      if (!ws) throw new Error('Archivo sin hojas válidas.');
      const ref = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : null;
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }) as any[][];
      setExternalData({
        spreadsheetId: 'local-file',
        sheetTitles: wb.SheetNames,
        activeSheetTitle: firstTitle,
        rows,
        rowOffset: ref ? ref.s.r : 0,
      });
      setSelectedTab(firstTitle);
      setStatusMsg({
        type: 'success',
        text: `Archivo "${file.name}" cargado (pestaña "${firstTitle}").`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'No se pudo leer el Excel.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyImportedAdjustments = () => {
    if (!parsedExternal || !onImportAdjustments) return;

    const adjustments: DiegoImportedRowAdjustment[] = [];
    parsedExternal.matchedRows.forEach((row) => {
      if (!row.matchedItem) return;
      const hasAnyImportableField =
        Boolean(row.importedMember) ||
        Boolean(row.importedMonth) ||
        Boolean(row.importedFechaInicioDisplay) ||
        Boolean(row.importedFechaFinDisplay);
      if (!hasAnyImportableField) return;

      const resolvedJefeForImport =
        row.currentJefe ||
        (row.importedMember?.teamId === 'diego' && row.matchedItem.teamId !== 'diego'
          ? 'Diego'
          : undefined);

      adjustments.push({
        recordId: row.matchedItem.id,
        memberId: row.importedMember?.id,
        deliveryMonth: row.importedMonth || undefined,
        responsableDali: row.importedMember?.name || row.currentRespDali || undefined,
        fechaInicioPlan: row.importedFechaInicioDisplay || undefined,
        fechaFinPlan: row.importedFechaFinDisplay || undefined,
        jefeEncargado: resolvedJefeForImport,
      });
    });

    if (adjustments.length === 0) {
      setStatusMsg({
        type: 'error',
        text: 'No se encontraron filas vinculadas con Persona Encargada o Fecha Inicio válidas para importar.',
      });
      return;
    }

    onImportAdjustments(adjustments, { lockPersons: lockImportedPersons });
    onClose();
  };

  const handleWriteDirectToGoogleSheet = () => {
    if (!externalData || !parsedExternal || parsedExternal.matchedRows.length === 0) return;
    if (externalData.spreadsheetId === 'local-file') {
      setStatusMsg({
        type: 'error',
        text: 'Para escribir directo en Google Sheets, carga la hoja con su enlace URL arriba (o descarga el .xlsx).',
      });
      return;
    }

    setIsWritingSheet(true);
    setStatusMsg({
      type: 'info',
      text: 'Autorizando escritura en Google Sheets para actualizar Responsable DALI y Fecha Inicio Plan...',
    });

    requestGoogleAccessToken(
      async (writeToken) => {
        try {
          const { respColLetter, fechaColLetter, matchedRows } = parsedExternal;
          const updates: { rangeA1: string; values: any[][] }[] = [];

          matchedRows.forEach((row) => {
            if (parsedExternal.colFechaInicio === parsedExternal.colRespDali + 1) {
              updates.push({
                rangeA1: `${respColLetter}${row.sheetRowNumber}:${fechaColLetter}${row.sheetRowNumber}`,
                values: [[row.newResponsableDali, row.newFechaInicioIso]],
              });
            } else {
              updates.push({
                rangeA1: `${respColLetter}${row.sheetRowNumber}`,
                values: [[row.newResponsableDali]],
              });
              updates.push({
                rangeA1: `${fechaColLetter}${row.sheetRowNumber}`,
                values: [[row.newFechaInicioIso]],
              });
            }
          });

          const res = await writeCellsBatchToGoogleSheet(
            writeToken,
            externalData.spreadsheetId,
            externalData.activeSheetTitle,
            updates
          );

          setStatusMsg({
            type: 'success',
            text: `Google Sheet "${externalData.activeSheetTitle}" actualizado con éxito (${res.totalUpdatedCells} celdas escritas).`,
          });
        } catch (err: any) {
          setStatusMsg({
            type: 'error',
            text: err?.message || 'No se pudo escribir directamente en el Google Sheet.',
          });
        } finally {
          setIsWritingSheet(false);
        }
      },
      (err) => {
        setIsWritingSheet(false);
        setStatusMsg({ type: 'error', text: err });
      },
      OAUTH_WRITE_SCOPE
    );
  };

  const handleCopyTwoColumnsTsv = async () => {
    let textToCopy = '';
    if (parsedExternal && parsedExternal.matchedRows.length > 0) {
      const rows = parsedExternal.matchedRows;
      const minRow = rows[0].sheetRowNumber;
      const maxRow = rows[rows.length - 1].sheetRowNumber;
      const byRowNum = new Map<number, MatchedExternalRow>();
      rows.forEach((r) => byRowNum.set(r.sheetRowNumber, r));
      const lines: string[] = [];
      for (let r = minRow; r <= maxRow; r++) {
        const hit = byRowNum.get(r);
        lines.push(hit ? `${hit.newResponsableDali}\t${hit.newFechaInicioDisplay}` : '\t');
      }
      textToCopy = lines.join('\n');
    } else {
      textToCopy = diegoItems
        .map((it) => `${it.memberName}\t${formatFirstDayDisplay(it.deliveryMonth)}`)
        .join('\n');
    }

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedKey('tsv');
      setStatusMsg({
        type: 'success',
        text: parsedExternal
          ? `Copiado al portapapeles. En tu Google Sheet da clic en la celda ${parsedExternal.respColLetter}${parsedExternal.matchedRows[0]?.sheetRowNumber || 2} y pega (Ctrl+V).`
          : 'Copiado al portapapeles (Responsable DALI y Fecha Inicio Plan). Pégalo en la columna B de tu hoja.',
      });
      setTimeout(() => setCopiedKey(null), 3000);
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'El navegador bloqueó el portapapeles; usa la descarga de Excel (.xlsx).',
      });
    }
  };

  const handleDownloadFilledXlsx = async () => {
    setIsExporting(true);
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(externalData?.activeSheetTitle || 'Equipo Diego Plan 2027');

      if (parsedExternal && externalData) {
        const clonedRows = externalData.rows.map((r) => [...r]);
        const { colRespDali, colFechaInicio, matchedRows } = parsedExternal;
        const offset = externalData.rowOffset || 0;

        matchedRows.forEach((m) => {
          const arrIdx = m.sheetRowNumber - 1 - offset;
          if (arrIdx >= 0 && clonedRows[arrIdx]) {
            clonedRows[arrIdx][colRespDali] = m.newResponsableDali;
            clonedRows[arrIdx][colFechaInicio] = new Date(2027, m.deliveryMonth - 1, 1);
          }
        });

        clonedRows.forEach((rowVals, idx) => {
          const excelRow = ws.getRow(idx + 1);
          rowVals.forEach((val, cIdx) => {
            const cell = excelRow.getCell(cIdx + 1);
            cell.value = val;
            if (val instanceof Date) {
              cell.numFmt = 'dd/mm/yyyy';
            }
          });
          if (idx === parsedExternal.headerRowIndex) {
            excelRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            excelRow.eachCell((cell) => {
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
            });
          }
        });
        ws.columns = (parsedExternal.headers || []).map((_, idx) => ({
          width: idx === 1 || idx === 8 || idx === 7 ? 28 : 18,
        }));
      } else {
        const headers = [
          'Jefe encargado',
          'RESPONSABLE DALI',
          'FECHA INICIO PLAN',
          'FECHA FIN PLAN',
          'GERENCIA',
          'ÁREA / SUBÁREA',
          'TIPO DE PROCESO',
          'PROCESO MACRO',
          'ACTIVIDAD / PROCESO',
          'FRECUENCIA',
          'PUESTO',
          'REPONSABLE FUNCIONAL',
          '¿DIGITALIZADO?',
          '¿ES AUTOMATIZABLE?',
          'HERRAMIENTA',
          '% AUTOMATIZADO',
          'Horas Mensuales Actividad (Total)',
          'Horas Mensuales Automatizadas (Total)',
          'Horas manuales (Total)',
        ];
        ws.columns = headers.map((_, idx) => ({
          width: idx === 1 || idx === 8 || idx === 7 ? 30 : 18,
        }));
        headers.forEach((h, i) => {
          const c = ws.getCell(1, i + 1);
          c.value = h;
          c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
        });
        diegoItems.forEach((it, idx) => {
          const r = idx + 2;
          const vals = [
            it.jefeEncargado || 'Diego',
            it.memberName,
            new Date(2027, it.deliveryMonth - 1, 1),
            it.fechaFinPlan || '',
            it.gerencia,
            it.areaSubArea,
            it.tipoProceso,
            it.procesoMacro,
            it.actividadProceso,
            it.frecuencia,
            it.puesto,
            it.responsableFuncional,
            it.digitalizado,
            it.esAutomatizable,
            it.herramienta,
            it.porcentajeAutomatizado,
            it.horasMensualesActividadTotal,
            it.horasMensualesAutomatizadasTotal,
            it.horasManualesTotal,
          ];
          vals.forEach((v, cIdx) => {
            const cell = ws.getCell(r, cIdx + 1);
            cell.value = v;
            if (v instanceof Date) {
              cell.numFmt = 'dd/mm/yyyy';
            }
          });
        });
      }

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Equipo_Diego_Plan_2027_Llenado.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'Error al generar el Excel.' });
    } finally {
      setIsExporting(false);
    }
  };

  const previewCount = parsedExternal ? parsedExternal.matchedRows.length : diegoItems.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Sincronización con Sheets del Equipo de Diego
              </h2>
              <p className="text-xs text-slate-500">
                {modalMode === 'import'
                  ? 'Lee los acomodos realizados en el Sheet de Diego para incluirlos en tu Plan de Trabajo Detallado'
                  : 'Asigna Persona Encargada en RESPONSABLE DALI y 01/MM/2027 en FECHA INICIO PLAN en el Sheet de Diego'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-3 pb-0 border-b border-slate-200 bg-white flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModalMode('import')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              modalMode === 'import'
                ? 'border-indigo-600 text-indigo-800 bg-indigo-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Importar acomodos al Plan 2027</span>
          </button>
          <button
            type="button"
            onClick={() => setModalMode('fill')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              modalMode === 'fill'
                ? 'border-emerald-600 text-emerald-800 bg-emerald-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Llenar Sheets de Diego</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Source Input Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-end gap-3">
              <div className="flex-1 space-y-1">
                <label
                  htmlFor="diegoSheetUrlInput"
                  className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Enlace o ID del Google Sheet del equipo de Diego</span>
                </label>
                <input
                  id="diegoSheetUrlInput"
                  type="text"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleLoadExternalGoogleSheet()}
                  disabled={isLoadingSheet}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`} />
                  <span>{isLoadingSheet ? 'Leyendo...' : 'Leer hoja de Diego'}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleUploadLocalDiegoExcel}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir .xlsx</span>
                </button>
              </div>
            </div>

            {externalData && externalData.sheetTitles.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-semibold text-slate-600">Pestaña del archivo:</span>
                <select
                  value={selectedTab}
                  onChange={(e) => {
                    setSelectedTab(e.target.value);
                    if (externalData.spreadsheetId !== 'local-file') {
                      handleLoadExternalGoogleSheet(e.target.value);
                    }
                  }}
                  className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md font-semibold text-slate-800 cursor-pointer"
                >
                  {externalData.sheetTitles.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {statusMsg && (
            <div
              className={`rounded-lg p-3 text-xs flex items-center gap-2 border ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : statusMsg.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="font-medium">{statusMsg.text}</span>
            </div>
          )}

          {modalMode === 'import' ? (
            <>
              {!parsedExternal ? (
                <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3 bg-slate-50/50">
                  <p className="text-xs text-slate-700 font-semibold">
                    Haz clic en <strong className="text-blue-700">Leer hoja de Diego</strong> arriba
                    para traer tus acomodos más recientes (Responsable DALI y Fechas Plan) e
                    incluirlos en el Plan Detallado.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleLoadExternalGoogleSheet()}
                    disabled={isLoadingSheet}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 rounded-lg cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`} />
                    <span>{isLoadingSheet ? 'Leyendo Google Sheet...' : 'Leer acomodos de Diego ahora'}</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Import Summary & Action Bar */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-indigo-50/50 border border-indigo-200 rounded-xl p-3.5">
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-slate-900">
                        {parsedExternal.matchedToPlanCount} de {parsedExternal.matchedRows.length}{' '}
                        filas vinculadas con el Plan Detallado ·{' '}
                        <span className="text-indigo-700">
                          {parsedExternal.changesCount} con cambios respecto al plan actual
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={lockImportedPersons}
                          onChange={(e) => setLockImportedPersons(e.target.checked)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <Lock className="w-3.5 h-3.5 text-amber-700" />
                        <span>
                          Bloquear Persona Encargada en las actividades importadas para que queden fijas
                        </span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setOnlyChangesFilter((prev) => !prev)}
                        className={`px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer transition-colors ${
                          onlyChangesFilter
                            ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {onlyChangesFilter
                          ? `Viendo solo cambios (${parsedExternal.changesCount})`
                          : `Filtrar solo cambios (${parsedExternal.changesCount})`}
                      </button>

                      <button
                        type="button"
                        onClick={handleApplyImportedAdjustments}
                        disabled={parsedExternal.matchedToPlanCount === 0}
                        className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          Incluir acomodos en Plan Detallado ({parsedExternal.matchedToPlanCount})
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Import Comparison Table */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto max-h-[380px]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">Fila</th>
                            <th className="py-2.5 px-3">GERENCIA</th>
                            <th className="py-2.5 px-3">ACTIVIDAD / PROCESO</th>
                            <th className="py-2.5 px-3">Plan Actual (App)</th>
                            <th className="py-2.5 px-3 bg-indigo-950/80">
                              Leído en Sheets de Diego
                            </th>
                            <th className="py-2.5 px-3">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visibleImportRows.map((row) => {
                            const currentMonthShort = row.matchedItem
                              ? MONTH_LABELS_SHORT[
                                  Math.max(0, Math.min(11, row.matchedItem.deliveryMonth - 1))
                                ]
                              : '';
                            const importedMonthShort = row.importedMonth
                              ? MONTH_LABELS_SHORT[Math.max(0, Math.min(11, row.importedMonth - 1))]
                              : '';

                            return (
                              <tr
                                key={row.sheetRowNumber}
                                className={
                                  !row.matchedItem
                                    ? 'bg-rose-50/40'
                                    : row.hasAnyChange
                                    ? 'bg-amber-50/50 hover:bg-amber-50/80'
                                    : 'hover:bg-slate-50'
                                }
                              >
                                <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                                  {row.sheetRowNumber}
                                </td>
                                <td className="py-2 px-3 font-semibold text-slate-800">
                                  {row.gerencia}
                                </td>
                                <td className="py-2 px-3 text-slate-900">{row.actividadProceso}</td>
                                <td className="py-2 px-3 text-slate-600">
                                  {row.matchedItem ? (
                                    <div className="space-y-0.5">
                                      <div className="font-semibold text-slate-800">
                                        {row.matchedItem.memberName}
                                      </div>
                                      <div className="text-[11px] font-mono text-slate-500">
                                        {currentMonthShort} 2027
                                        {row.matchedItem.fechaInicioPlan
                                          ? ` · ${row.matchedItem.fechaInicioPlan}`
                                          : ''}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-rose-700 font-semibold">
                                      Sin coincidencia en Plan EF
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 bg-indigo-50/30">
                                  <div className="space-y-0.5">
                                    <div
                                      className={`font-bold ${
                                        row.hasPersonChange
                                          ? 'text-indigo-900'
                                          : 'text-slate-800'
                                      }`}
                                    >
                                      {row.importedMember ? (
                                        <span className="inline-flex items-center gap-1">
                                          {row.hasPersonChange && (
                                            <ArrowRight className="w-3 h-3 text-indigo-600 shrink-0" />
                                          )}
                                          {row.importedMember.name}
                                        </span>
                                      ) : row.currentRespDali ? (
                                        <span className="text-amber-800">
                                          {row.currentRespDali} (no reconocido)
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 font-normal">
                                          Sin responsable (conserva actual)
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-600">
                                      {row.importedFechaInicioDisplay
                                        ? `${row.importedFechaInicioDisplay}${
                                            importedMonthShort ? ` (${importedMonthShort} 2027)` : ''
                                          }`
                                        : 'Sin fecha inicio'}
                                      {row.importedFechaFinDisplay
                                        ? ` → Fin: ${row.importedFechaFinDisplay}`
                                        : ''}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap font-semibold">
                                  {!row.matchedItem ? (
                                    <span className="text-rose-700">No vinculada</span>
                                  ) : row.hasPersonChange || row.hasMonthChange ? (
                                    <span className="text-amber-800">Cambio detectado</span>
                                  ) : row.hasDateTextChange ? (
                                    <span className="text-blue-700">Fecha actualizada</span>
                                  ) : (
                                    <span className="text-emerald-700">Sincronizado</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {visibleImportRows.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-slate-500">
                                No hay filas para mostrar con el filtro seleccionado.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              {/* Action Buttons for Fill mode */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  {parsedExternal ? (
                    <span>
                      Vista previa de <strong>{previewCount}</strong> filas de{' '}
                      <strong>{externalData?.activeSheetTitle}</strong> (columnas{' '}
                      <strong>{parsedExternal.respColLetter}</strong> y{' '}
                      <strong>{parsedExternal.fechaColLetter}</strong>)
                    </span>
                  ) : (
                    <span>
                      Vista previa directa de los <strong>{previewCount}</strong> procesos del{' '}
                      <strong>Equipo Diego</strong> calculados en el Plan 2027 (puedes leer el
                      Google Sheet arriba para empatar su orden exacto)
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {parsedExternal && externalData?.spreadsheetId !== 'local-file' && (
                    <button
                      type="button"
                      onClick={handleWriteDirectToGoogleSheet}
                      disabled={isWritingSheet || previewCount === 0}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {isWritingSheet
                          ? 'Actualizando Sheets...'
                          : 'Actualizar Google Sheet directamente'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyTwoColumnsTsv}
                    disabled={previewCount === 0}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {copiedKey === 'tsv' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <ClipboardCopy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === 'tsv'
                        ? '¡Copiado! Pega en Google Sheets'
                        : parsedExternal
                        ? `Copiar ${parsedExternal.respColLetter} y ${parsedExternal.fechaColLetter} (pegar en ${parsedExternal.respColLetter}${parsedExternal.matchedRows[0]?.sheetRowNumber || 2})`
                        : 'Copiar Resp. DALI + Fecha Inicio'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadFilledXlsx}
                    disabled={isExporting || previewCount === 0}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{isExporting ? 'Generando...' : 'Descargar .xlsx'}</span>
                  </button>
                </div>
              </div>

              {/* Preview Table for Fill mode */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[380px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3">Fila</th>
                        <th className="py-2.5 px-3">GERENCIA</th>
                        <th className="py-2.5 px-3">ACTIVIDAD / PROCESO</th>
                        <th className="py-2.5 px-3 bg-emerald-950/70">
                          RESPONSABLE DALI (A llenar)
                        </th>
                        <th className="py-2.5 px-3 bg-blue-950/70">
                          FECHA INICIO PLAN (1er día)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedExternal
                        ? parsedExternal.matchedRows.map((row) => (
                            <tr key={row.sheetRowNumber} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                                {row.sheetRowNumber}
                              </td>
                              <td className="py-2 px-3 font-semibold text-slate-800">
                                {row.gerencia}
                              </td>
                              <td className="py-2 px-3 text-slate-900">{row.actividadProceso}</td>
                              <td className="py-2 px-3 font-bold text-emerald-900 bg-emerald-50/40 whitespace-nowrap">
                                {row.newResponsableDali}
                              </td>
                              <td className="py-2 px-3 font-mono tabular-nums font-bold text-blue-900 bg-blue-50/40 whitespace-nowrap">
                                {row.newFechaInicioDisplay}
                              </td>
                            </tr>
                          ))
                        : diegoItems.map((it, idx) => (
                            <tr key={it.id} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                                {idx + 2}
                              </td>
                              <td className="py-2 px-3 font-semibold text-slate-800">
                                {it.gerencia}
                              </td>
                              <td className="py-2 px-3 text-slate-900">{it.actividadProceso}</td>
                              <td className="py-2 px-3 font-bold text-emerald-900 bg-emerald-50/40 whitespace-nowrap">
                                {it.memberName}
                              </td>
                              <td className="py-2 px-3 font-mono tabular-nums font-bold text-blue-900 bg-blue-50/40 whitespace-nowrap">
                                {formatFirstDayDisplay(it.deliveryMonth)}
                              </td>
                            </tr>
                          ))}
                      {previewCount === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No hay procesos disponibles aún. Sincroniza la Hoja 2027 EF o carga tu
                            hoja de Diego arriba.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
