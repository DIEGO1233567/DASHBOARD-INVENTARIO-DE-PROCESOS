import * as XLSX from 'xlsx';
import { ActivityItem } from '../types/dashboard';
import { Plan2027EfRecord } from '../types/sheets';
import { normalizeNumber, normalizePercent } from '../utils/kpiCalculator';

export const GOOGLE_CLIENT_ID = '1761125251-hfov1jf6jnd61gnoftm9hkd3ajue1ti2.apps.googleusercontent.com';
export const GOOGLE_PROJECT_ID = '1761125251';
export const DEFAULT_SPREADSHEET_ID = '1_8MYUUiNlDN6YFvVtSOH34qBBKoSAvev60CbNKVryoI';
export const SHEETS_API_ENABLE_URL = `https://console.developers.google.com/apis/api/sheets.googleapis.com/overview?project=${GOOGLE_PROJECT_ID}`;
export const DRIVE_API_ENABLE_URL = `https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=${GOOGLE_PROJECT_ID}`;

export const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
].join(' ');

export const OAUTH_WRITE_SCOPE = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.readonly',
].join(' ');

export interface SheetMetadata {
  sheetId: number;
  title: string;
  hidden?: boolean;
  rowCount?: number;
}

export interface SyncResult {
  activities: ActivityItem[];
  sheetNames: string[];
  totalRows: number;
  source: 'drive_xlsx' | 'sheets_api' | 'file_import';
  plan2027EfRecords?: Plan2027EfRecord[];
}

export class GoogleApiDisabledError extends Error {
  public apiName: string;
  public enableUrl: string;
  public projectId: string;

  constructor(apiName: string, enableUrl: string, projectId: string) {
    super(
      `La ${apiName} no está habilitada en tu proyecto de Google Cloud (${projectId}). Haz clic en el botón para habilitarla en un solo paso.`
    );
    this.name = 'GoogleApiDisabledError';
    this.apiName = apiName;
    this.enableUrl = enableUrl;
    this.projectId = projectId;
  }
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: any; error_description?: string }) => void;
            error_callback?: (error: any) => void;
          }) => {
            requestAccessToken: (options?: { prompt?: string }) => void;
          };
        };
      };
    };
  }
}

/**
 * Initiates Google OAuth2 Popup using Google Identity Services (GIS).
 */
export function requestGoogleAccessToken(
  onSuccess: (token: string) => void,
  onError: (error: string) => void,
  customScope?: string
): void {
  if (!window.google?.accounts?.oauth2) {
    onError(
      'La biblioteca de Google Identity Services aún no se ha cargado en el navegador. Por favor espera unos segundos o verifica tu conexión.'
    );
    return;
  }

  try {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: customScope || OAUTH_SCOPES,
      callback: (response) => {
        if (response.error) {
          onError(`Error al autorizar con Google: ${response.error_description || response.error}`);
          return;
        }
        if (response.access_token) {
          onSuccess(response.access_token);
        } else {
          onError('No se recibió el token de acceso de Google.');
        }
      },
      error_callback: (err) => {
        onError(`Fallo en el inicio de sesión de Google: ${err?.message || JSON.stringify(err)}`);
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  } catch (err: any) {
    onError(err?.message || 'Error inesperado al iniciar autenticación con Google.');
  }
}

/**
 * Extracts spreadsheet ID from full URL or returns raw ID.
 */
export function extractSpreadsheetId(input: string): string {
  if (!input) return DEFAULT_SPREADSHEET_ID;
  const match = input.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return input.trim();
}

/**
 * Checks whether a sheet title corresponds to "PLAN DE TRABAJO 2027 EF".
 */
export function isPlan2027EfSheetName(title: string): boolean {
  if (!title) return false;
  const norm = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  return (
    norm === 'PLAN DE TRABAJO 2027 EF' ||
    (norm.includes('PLAN DE TRABAJO 2027') && norm.includes('EF'))
  );
}

/**
 * Check if a sheet should be ignored for Hoja 1/2/3 general aggregation.
 * Explicit rule:
 * - DO NOT consider hidden sheets
 * - DO NOT consider the sheet named KPIS (or KPI summary)
 * - DO NOT consider PLAN DE TRABAJO 2027 EF (handled exclusively in Hoja 5)
 * - DO NOT ignore operational areas like "KPI y Reportes"
 */
export function shouldIgnoreSheet(title: string): boolean {
  if (!title) return true;
  if (isPlan2027EfSheetName(title)) return true;
  const t = title.trim().toUpperCase();
  if (
    t === 'KPIS' ||
    t === 'KPI' ||
    t === 'RESUMEN' ||
    t === 'RESUMEN KPIS' ||
    t.startsWith('KPIS ') ||
    t.startsWith('KPIS-') ||
    t.startsWith('KPIS_')
  ) {
    return true;
  }
  return (
    t.includes('INSTRUCCION') ||
    t.includes('CATALOGO') ||
    t === 'CONFIG' ||
    t === 'PARAMETROS' ||
    t.includes('METADATA')
  );
}

const cleanString = (s: string) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase()
    .trim();

function findColIndex(headers: string[], exactKeywords: string[], includeKeywords: string[]): number {
  for (const kw of exactKeywords) {
    const target = cleanString(kw);
    const idx = headers.findIndex((h) => cleanString(h) === target);
    if (idx !== -1) return idx;
  }
  for (const kw of includeKeywords) {
    const target = cleanString(kw);
    const idx = headers.findIndex((h) => cleanString(h).includes(target));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Normalizes Area/Gerencia name for consistent grouping (e.g. CxC -> CXC).
 */
export function normalizeGerenciaName(name: string): string {
  if (!name) return 'General';
  const clean = name.trim();
  if (clean.toUpperCase() === 'CXC') return 'CXC';
  return clean;
}

/**
 * Parses raw 2D array of rows into ActivityItem objects with robust, precise header detection.
 */
export function parseRowsToActivities(rows: any[][], defaultGerencia: string): ActivityItem[] {
  if (!rows || rows.length < 2) return [];

  // Scan first 20 rows to dynamically detect the true header row
  let headerRowIndex = 0;
  let maxScore = 0;

  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    const rowJoined = row.map((c) => cleanString(String(c || ''))).join(' | ');

    let score = 0;
    if (rowJoined.includes('AREA') || rowJoined.includes('SUB AREA')) score += 3;
    if (rowJoined.includes('PROCESO MACRO') || rowJoined.includes('MACRO')) score += 3;
    if (rowJoined.includes('ACTIVIDAD')) score += 4;
    if (rowJoined.includes('HORAS')) score += 4;
    if (rowJoined.includes('PUESTO') || rowJoined.includes('ROL')) score += 2;
    if (rowJoined.includes('RESPONSABLE') || rowJoined.includes('REPONSABLE')) score += 2;
    if (rowJoined.includes('DIGITALIZADO')) score += 2;
    if (rowJoined.includes('AUTOMATIZABLE')) score += 2;
    if (rowJoined.includes('HERRAMIENTA')) score += 1;
    if (rowJoined.includes('FRECUENCIA')) score += 1;

    if (score > maxScore) {
      maxScore = score;
      headerRowIndex = r;
    }
  }

  const headerRow = rows[headerRowIndex] || [];
  const headers = headerRow.map((h: any) => String(h || '').trim());

  // Precision-mapped column finding
  const idxArea = findColIndex(
    headers,
    ['AREA / SUB AREA', 'AREA/SUB AREA', 'AREA', 'SUB AREA', 'SUBAREA'],
    ['SUB AREA', 'AREA /']
  );
  const idxTipo = findColIndex(
    headers,
    ['TIPO DE PROCESO', 'TIPO PROCESO', 'TIPO'],
    ['TIPO DE PROCESO', 'TIPO PROCESO']
  );
  const idxMacro = findColIndex(
    headers,
    ['PROCESO MACRO', 'MACROPROCESO', 'MACRO'],
    ['PROCESO MACRO', 'MACRO']
  );
  const idxAct = findColIndex(
    headers,
    ['ACTIVIDAD / PROCESO', 'ACTIVIDAD/PROCESO', 'ACTIVIDAD', 'SUBPROCESO', 'TAREA'],
    ['ACTIVIDAD', 'SUBPROCESO', 'TAREA']
  );
  const idxFrec = findColIndex(
    headers,
    ['FRECUENCIA', 'PERIODICIDAD'],
    ['FRECUENCIA', 'PERIODICIDAD']
  );
  const idxPuesto = findColIndex(
    headers,
    ['PUESTO', 'ROL', 'CARGO', 'POSICIÓN'],
    ['PUESTO', 'ROL', 'CARGO']
  );
  const idxResp = findColIndex(
    headers,
    ['REPONSABLE FUNCIONAL', 'RESPONSABLE FUNCIONAL', 'REPONSABLE', 'RESPONSABLE', 'COLABORADOR', 'ENCARGADO'],
    ['RESPONSABLE', 'REPONSABLE', 'COLABORADOR']
  );
  const idxDigit = findColIndex(
    headers,
    ['¿DIGITALIZADO?', 'DIGITALIZADO', 'DIGITAL', 'ESTA DIGITALIZADO'],
    ['DIGITALIZAD']
  );
  const idxAuto = findColIndex(
    headers,
    ['¿ES AUTOMATIZABLE?', 'ES AUTOMATIZABLE', 'AUTOMATIZABLE', 'VIABLE AUTOMATIZAR'],
    ['AUTOMATIZABLE']
  );
  const idxTool = findColIndex(
    headers,
    ['HERRAMIENTA', 'SISTEMA', 'SOFTWARE', 'APLICATIVO', 'BOT'],
    ['HERRAMIENTA', 'SISTEMA', 'SOFTWARE']
  );
  const idxPctAuto = findColIndex(
    headers,
    ['% AUTOMATIZADO', '% AUTOMATIZACION', 'PORCENTAJE AUTOMATIZADO', '% AUTO', '% DE AVANCE'],
    ['% AUTO', 'PORCENTAJE AUTO', '% AUTOMATIZAD']
  );
  const idxHrsAct = findColIndex(
    headers,
    ['HORAS MENSUALES ACTIVIDAD (TOTAL)', 'HORAS MENSUALES ACTIVIDAD(TOTAL)'],
    ['HORAS MENSUALES ACTIVIDAD (TOTAL)']
  );
  const idxHrsAuto = findColIndex(
    headers,
    ['HORAS MENSUALES AUTOMATIZADAS (TOTAL)', 'HORAS MENSUALES AUTOMATIZADA (TOTAL)', 'HORAS MENSUALES AUTOMATIZADAS(TOTAL)'],
    ['HORAS MENSUALES AUTOMATIZADAS (TOTAL)', 'HORAS MENSUALES AUTOMATIZADA (TOTAL)']
  );
  const idxHrsMan = findColIndex(
    headers,
    ['HORAS MANUALES (TOTAL)', 'HORAS MANUAL (TOTAL)', 'HORAS MANUALES(TOTAL)'],
    ['HORAS MANUALES (TOTAL)', 'HORAS MANUAL (TOTAL)']
  );
  const idxGerencia = findColIndex(
    headers,
    ['GERENCIA', 'DIRECCION', 'DIRECCIÓN', 'UNIDAD'],
    ['GERENCIA', 'DIRECCION']
  );
  const idxSubdireccion = findColIndex(
    headers,
    ['SUBDIRECCION', 'SUBDIRECCIÓN', 'SUB-DIRECCION', 'SUB-DIRECCIÓN', 'SUB DIRECCION', 'SUB DIRECCIÓN'],
    ['SUBDIREC']
  );

  const activities: ActivityItem[] = [];

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0 || !row.some((c) => c !== undefined && String(c).trim() !== '')) {
      continue;
    }

    const getVal = (idx: number, fallback = '') => {
      if (idx >= 0 && row[idx] !== undefined && row[idx] !== null) {
        const val = String(row[idx]).trim();
        return val.length > 0 ? val : fallback;
      }
      return fallback;
    };

    const rawArea = getVal(idxArea);
    const isGenericDefault = !defaultGerencia || defaultGerencia === 'General' || defaultGerencia.includes('.csv') || defaultGerencia.includes('.xlsx');
    // Each sheet in the workbook is named after its corresponding Gerencia
    const rowGerencia = (!isGenericDefault && defaultGerencia)
      ? defaultGerencia.trim()
      : (getVal(idxGerencia) || rawArea || 'General');
    const rowArea = rawArea || rowGerencia;
    const rawSubdireccion = getVal(idxSubdireccion);

    const actName = getVal(idxAct) || getVal(idxMacro) || `Actividad ${i}`;
    const macroName = getVal(idxMacro) || 'General';
    const areaName = rowArea;

    // Check digitalization: SI, SÍ, YES, 1, TRUE
    const digitRaw = cleanString(getVal(idxDigit, 'NO'));
    const isDigit = digitRaw === 'SI' || digitRaw.startsWith('S') || digitRaw === '1' || digitRaw === 'TRUE';
    const digitVal: 'SÍ' | 'NO' = isDigit ? 'SÍ' : 'NO';

    // Check automation feasibility: SI, SÍ, YES, 1, TRUE
    const autoRaw = cleanString(getVal(idxAuto, 'NO'));
    const isAuto = autoRaw === 'SI' || autoRaw.startsWith('S') || autoRaw === '1' || autoRaw === 'TRUE';
    const autoVal: 'SÍ' | 'NO' = isAuto ? 'SÍ' : 'NO';

    const rawHrsAct = getVal(idxHrsAct, '0');
    const rawHrsAuto = getVal(idxHrsAuto, '0');
    const rawHrsMan = getVal(idxHrsMan, '0');
    const rawPctAuto = getVal(idxPctAuto, '0');

    // Take exact hours directly from the specified columns
    const hrsAct = normalizeNumber(rawHrsAct);
    const hrsAuto = normalizeNumber(rawHrsAuto);
    const hrsMan = normalizeNumber(rawHrsMan);
    const pctAuto = normalizePercent(rawPctAuto);

    activities.push({
      id: `${rowGerencia}-${i}`,
      subdireccion: rawSubdireccion || undefined,
      gerencia: rowGerencia,
      areaSubArea: areaName,
      tipoProceso: getVal(idxTipo, 'OPERATIVO'),
      procesoMacro: macroName,
      actividadProceso: actName,
      frecuencia: getVal(idxFrec, 'MENSUAL'),
      puesto: getVal(idxPuesto, 'Especialista'),
      responsableFuncional: getVal(idxResp, 'Equipo Funcional').replace(/\s+/g, ' ').trim(),
      digitalizado: digitVal,
      esAutomatizable: autoVal,
      herramienta: getVal(idxTool, 'N/A'),
      porcentajeAutomatizado: pctAuto,
      horasMensualesActividad: hrsAct,
      horasMensualesAutomatizadas: hrsAuto,
      horasManuales: hrsMan,
      satisfaccionOperativa: 97.5,
    });
  }

  return activities;
}

/**
 * Parses raw CSV/TSV text string into 2D array of rows using SheetJS RFC-4180 parser.
 * Handles multiline quoted cells, tabs, semicolons, and commas cleanly.
 */
export function parseCsvText(csvText: string): string[][] {
  if (!csvText) return [];
  try {
    const workbook = XLSX.read(csvText, { type: 'string' });
    const firstSheetName = workbook.SheetNames[0];
    if (firstSheetName && workbook.Sheets[firstSheetName]) {
      return XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], { header: 1, raw: false, defval: '' }) as string[][];
    }
  } catch (e) {
    console.warn('XLSX csv parse fallback:', e);
  }

  // Basic manual fallback
  const lines = csvText.split(/\r?\n/);
  return lines.filter((l) => l.trim()).map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
}

function sheetTo2dRowsPreservingLayout(worksheet: XLSX.WorkSheet): { rows: any[][]; rowOffset: number } {
  const merges = worksheet['!merges'] || [];
  for (const merge of merges) {
    const topLeftAddr = XLSX.utils.encode_cell(merge.s);
    const topLeftCell = worksheet[topLeftAddr];
    if (!topLeftCell) continue;
    for (let r = merge.s.r; r <= merge.e.r; r++) {
      for (let c = merge.s.c; c <= merge.e.c; c++) {
        if (r === merge.s.r && c === merge.s.c) continue;
        const addr = XLSX.utils.encode_cell({ r, c });
        if (!worksheet[addr] || worksheet[addr].v === undefined || worksheet[addr].v === '') {
          worksheet[addr] = { ...topLeftCell };
        }
      }
    }
  }
  const ref = worksheet['!ref'] ? XLSX.utils.decode_range(worksheet['!ref']) : null;
  const rowOffset = ref ? ref.s.r : 0;
  const rows = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    raw: false,
    defval: '',
  }) as any[][];
  return { rows, rowOffset };
}

/**
 * Parses rows from the "PLAN DE TRABAJO 2027 EF" sheet preserving exact columns:
 * RESPONSABLE DALI | GERENCIA | ÁREA / SUBÁREA | TIPO DE PROCESO | PROCESO MACRO |
 * ACTIVIDAD / PROCESO | FRECUENCIA | PUESTO | REPONSABLE FUNCIONAL |
 * ¿DIGITALIZADO? | ¿ES AUTOMATIZABLE? | HERRAMIENTA | % AUTOMATIZADO |
 * Horas Mensuales Actividad (Total) | Horas Mensuales Automatizadas (Total) | Horas manuales (Total)
 */
export function parsePlan2027EfRows(rows: any[][], rowOffset: number = 0): Plan2027EfRecord[] {
  if (!rows || rows.length < 2) return [];

  let headerRowIndex = 0;
  let maxScore = 0;

  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    const rowJoined = row.map((c) => cleanString(String(c || ''))).join(' | ');

    let score = 0;
    if (rowJoined.includes('JEFE ENCARGADO') || rowJoined.includes('JEFE')) score += 4;
    if (rowJoined.includes('RESPONSABLE DALI') || rowJoined.includes('DALI')) score += 4;
    if (rowJoined.includes('FECHA INICIO') || rowJoined.includes('FECHA FIN')) score += 2;
    if (rowJoined.includes('GERENCIA')) score += 4;
    if (rowJoined.includes('AREA') || rowJoined.includes('SUBAREA')) score += 3;
    if (rowJoined.includes('PROCESO MACRO') || rowJoined.includes('MACRO')) score += 3;
    if (rowJoined.includes('ACTIVIDAD')) score += 4;
    if (rowJoined.includes('HORAS')) score += 4;
    if (rowJoined.includes('PUESTO')) score += 2;
    if (rowJoined.includes('FUNCIONAL')) score += 2;
    if (rowJoined.includes('DIGITALIZADO')) score += 2;
    if (rowJoined.includes('AUTOMATIZABLE')) score += 2;

    if (score > maxScore) {
      maxScore = score;
      headerRowIndex = r;
    }
  }

  const headerRow = rows[headerRowIndex] || [];
  const headers = headerRow.map((h: any) => String(h || '').trim());

  const idxGerencia = findColIndex(
    headers,
    ['GERENCIA', 'DIRECCION', 'UNIDAD'],
    ['GERENCIA']
  );
  const idxRespDali = findColIndex(
    headers,
    ['RESPONSABLE DALI', 'REPONSABLE DALI', 'LIDER DALI', 'ENCARGADO DALI'],
    ['DALI']
  );
  let idxJefeEncargado = findColIndex(
    headers,
    ['JEFE ENCARGADO', 'JEFE DE EQUIPO', 'JEFE', 'LIDER DE EQUIPO'],
    ['JEFE ENCARGADO', 'JEFE']
  );
  if (idxJefeEncargado === -1 && idxGerencia !== 0 && idxRespDali !== 0) {
    idxJefeEncargado = 0;
  }
  const idxFechaInicio = findColIndex(
    headers,
    ['FECHA INICIO PLAN', 'FECHA INICIO', 'INICIO PLAN'],
    ['FECHA INICIO']
  );
  const idxFechaFin = findColIndex(
    headers,
    ['FECHA FIN PLAN', 'FECHA FIN', 'FIN PLAN'],
    ['FECHA FIN']
  );
  const idxArea = findColIndex(
    headers,
    ['AREA / SUBAREA', 'AREA/SUBAREA', 'AREA / SUB AREA', 'AREA/SUB AREA', 'AREA', 'SUBAREA'],
    ['SUBAREA', 'SUB AREA', 'AREA /']
  );
  const idxTipo = findColIndex(
    headers,
    ['TIPO DE PROCESO', 'TIPO PROCESO', 'TIPO'],
    ['TIPO DE PROCESO', 'TIPO PROCESO']
  );
  const idxMacro = findColIndex(
    headers,
    ['PROCESO MACRO', 'MACROPROCESO', 'MACRO'],
    ['PROCESO MACRO', 'MACRO']
  );
  const idxAct = findColIndex(
    headers,
    ['ACTIVIDAD / PROCESO', 'ACTIVIDAD/PROCESO', 'ACTIVIDAD', 'PROCESO'],
    ['ACTIVIDAD / PROCESO', 'ACTIVIDAD']
  );
  const idxFrec = findColIndex(
    headers,
    ['FRECUENCIA', 'PERIODICIDAD'],
    ['FRECUENCIA', 'PERIODICIDAD']
  );
  const idxPuesto = findColIndex(
    headers,
    ['PUESTO', 'ROL', 'CARGO'],
    ['PUESTO', 'ROL']
  );
  const idxRespFunc = findColIndex(
    headers,
    ['REPONSABLE FUNCIONAL', 'RESPONSABLE FUNCIONAL'],
    ['FUNCIONAL']
  );
  const idxDigit = findColIndex(
    headers,
    ['¿DIGITALIZADO?', 'DIGITALIZADO', 'DIGITAL'],
    ['DIGITALIZAD']
  );
  const idxAuto = findColIndex(
    headers,
    ['¿ES AUTOMATIZABLE?', 'ES AUTOMATIZABLE', 'AUTOMATIZABLE'],
    ['AUTOMATIZABLE']
  );
  const idxTool = findColIndex(
    headers,
    ['HERRAMIENTA', 'SISTEMA', 'SOFTWARE'],
    ['HERRAMIENTA']
  );
  const idxPctAuto = findColIndex(
    headers,
    ['% AUTOMATIZADO', '% AUTOMATIZACION', 'PORCENTAJE AUTOMATIZADO'],
    ['% AUTO', '% AUTOMATIZAD']
  );
  const idxHrsAct = findColIndex(
    headers,
    ['HORAS MENSUALES ACTIVIDAD (TOTAL)', 'HORAS MENSUALES ACTIVIDAD(TOTAL)', 'HORAS MENSUALES ACTIVIDAD'],
    ['HORAS MENSUALES ACTIVIDAD']
  );
  const idxHrsAuto = findColIndex(
    headers,
    ['HORAS MENSUALES AUTOMATIZADAS (TOTAL)', 'HORAS MENSUALES AUTOMATIZADA (TOTAL)', 'HORAS MENSUALES AUTOMATIZADAS'],
    ['HORAS MENSUALES AUTOMATIZAD']
  );
  const idxHrsMan = findColIndex(
    headers,
    ['HORAS MANUALES (TOTAL)', 'HORAS MANUAL (TOTAL)', 'HORAS MANUALES'],
    ['HORAS MANUAL']
  );

  const records: Plan2027EfRecord[] = [];
  let lastJefeEncargado = '';
  let lastGerencia = '';

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0 || !row.some((c) => c !== undefined && String(c).trim() !== '')) {
      lastJefeEncargado = '';
      lastGerencia = '';
      continue;
    }

    const getVal = (idx: number, fallback = '') => {
      if (idx >= 0 && row[idx] !== undefined && row[idx] !== null) {
        const val = String(row[idx]).trim();
        return val.length > 0 ? val : fallback;
      }
      return fallback;
    };

    const actName = getVal(idxAct);
    let gerenciaVal = getVal(idxGerencia);
    const macroVal = getVal(idxMacro);
    let jefeVal = getVal(idxJefeEncargado);
    const respDaliVal = getVal(idxRespDali).replace(/\s+/g, ' ').trim();

    // Skip summary / total / repeated header rows
    const upperAct = cleanString(actName);
    const upperGer = cleanString(gerenciaVal);
    const upperJefe = cleanString(jefeVal);
    if (
      upperAct === 'TOTAL' ||
      upperAct === 'TOTAL GENERAL' ||
      upperGer === 'TOTAL' ||
      upperGer === 'TOTAL GENERAL' ||
      upperAct === 'ACTIVIDAD / PROCESO' ||
      upperAct === 'ACTIVIDAD/PROCESO' ||
      upperGer === 'GERENCIA' ||
      upperJefe === 'JEFE ENCARGADO'
    ) {
      continue;
    }
    if (!actName && !gerenciaVal && !macroVal) {
      continue;
    }

    // Forward-fill vertically merged Jefe encargado / Gerencia within contiguous non-empty blocks
    jefeVal = jefeVal.replace(/\s+/g, ' ').trim();
    gerenciaVal = gerenciaVal.replace(/\s+/g, ' ').trim();

    if (jefeVal) {
      lastJefeEncargado = jefeVal;
    } else if (lastJefeEncargado) {
      jefeVal = lastJefeEncargado;
    }

    if (gerenciaVal) {
      lastGerencia = gerenciaVal;
    } else if (lastGerencia) {
      gerenciaVal = lastGerencia;
    }

    const digitRaw = cleanString(getVal(idxDigit, 'NO'));
    const digitVal = digitRaw === 'SI' || digitRaw.startsWith('S') || digitRaw === '1' || digitRaw === 'TRUE' ? 'Sí' : 'No';

    const autoRaw = cleanString(getVal(idxAuto, 'NO'));
    const autoVal = autoRaw === 'SI' || autoRaw.startsWith('S') || autoRaw === '1' || autoRaw === 'TRUE' ? 'Sí' : 'No';

    const hrsAct = normalizeNumber(getVal(idxHrsAct, '0'));
    const hrsAuto = normalizeNumber(getVal(idxHrsAuto, '0'));
    const hrsMan = normalizeNumber(getVal(idxHrsMan, '0'));
    const pctAuto = normalizePercent(getVal(idxPctAuto, '0'));
    const sourceRowNumber = rowOffset + i + 1;
    const isSectionEp = sourceRowNumber <= 122;

    records.push({
      id: `ef2027-${rowOffset + i}`,
      jefeEncargado: (jefeVal || 'Sin asignar').replace(/\s+/g, ' ').trim(),
      responsableDali: (respDaliVal || 'Sin asignar').replace(/\s+/g, ' ').trim(),
      fechaInicioPlan: getVal(idxFechaInicio, '').replace(/\s+/g, ' ').trim(),
      fechaFinPlan: getVal(idxFechaFin, '').replace(/\s+/g, ' ').trim(),
      gerencia: gerenciaVal || 'Sin Gerencia',
      areaSubArea: getVal(idxArea, gerenciaVal || 'General').replace(/\s+/g, ' ').trim(),
      tipoProceso: getVal(idxTipo, 'OPERATIVO').replace(/\s+/g, ' ').trim(),
      procesoMacro: (macroVal || 'General').replace(/\s+/g, ' ').trim(),
      actividadProceso: (actName || macroVal || `Proceso ${sourceRowNumber}`).replace(/\s+/g, ' ').trim(),
      frecuencia: getVal(idxFrec, 'Mensual').replace(/\s+/g, ' ').trim(),
      puesto: getVal(idxPuesto, 'Especialista').replace(/\s+/g, ' ').trim(),
      responsableFuncional: getVal(idxRespFunc, 'Sin Asignar').replace(/\s+/g, ' ').trim(),
      digitalizado: digitVal,
      esAutomatizable: autoVal,
      herramienta: getVal(idxTool, 'N/A'),
      porcentajeAutomatizado: pctAuto,
      horasMensualesActividadTotal: hrsAct,
      horasMensualesAutomatizadasTotal: hrsAuto,
      horasManualesTotal: hrsMan,
      sourceRowNumber,
      isSectionEp,
    });
  }

  return records;
}

/**
 * Parses an ArrayBuffer of an uploaded Excel file specifically for "PLAN DE TRABAJO 2027 EF".
 */
export function parsePlan2027EfExcelBuffer(buffer: ArrayBuffer): Plan2027EfRecord[] {
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true, cellText: true });
  const targetSheetName =
    workbook.SheetNames.find((name) => isPlan2027EfSheetName(name)) || workbook.SheetNames[0];
  if (!targetSheetName || !workbook.Sheets[targetSheetName]) return [];
  const { rows, rowOffset } = sheetTo2dRowsPreservingLayout(workbook.Sheets[targetSheetName]);
  return parsePlan2027EfRows(rows, rowOffset);
}

/**
 * Exports and parses Google Spreadsheet via Google Drive API XLSX endpoint.
 * This exports the ENTIRE workbook including ALL sheets (gerencias) in a single call,
 * ignores hidden sheets, ignores KPIS summary sheet, and extracts PLAN DE TRABAJO 2027 EF separately.
 */
export async function tryDriveApiExportXlsx(accessToken: string, fileId: string): Promise<SyncResult | null> {
  try {
    const exportRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!exportRes.ok) {
      console.warn('Drive API XLSX export returned status:', exportRes.status);
      return null;
    }

    const arrayBuffer = await exportRes.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array', cellNF: true, cellText: true });
    const sheetMetaList = workbook.Workbook?.Sheets || [];

    const allActivities: ActivityItem[] = [];
    const sheetNames: string[] = [];
    let plan2027EfRecords: Plan2027EfRecord[] = [];

    for (const sheetName of workbook.SheetNames) {
      // Extract PLAN DE TRABAJO 2027 EF separately without adding to Hoja 1/2/3 activities
      if (isPlan2027EfSheetName(sheetName)) {
        const efSheet = workbook.Sheets[sheetName];
        if (efSheet) {
          const { rows: efRows, rowOffset } = sheetTo2dRowsPreservingLayout(efSheet);
          plan2027EfRecords = parsePlan2027EfRows(efRows, rowOffset);
        }
        continue;
      }

      // Rule 1: Ignore hidden sheets
      const meta = sheetMetaList.find((s: any) => s.name === sheetName);
      if (meta && (meta.Hidden === 1 || meta.Hidden === 2)) {
        console.log(`[Drive XLSX] Ignorando hoja oculta: "${sheetName}"`);
        continue;
      }

      // Rule 2: Ignore sheet named KPIS
      if (shouldIgnoreSheet(sheetName)) {
        console.log(`[Drive XLSX] Ignorando hoja de resumen/KPIS: "${sheetName}"`);
        continue;
      }

      const cleanName = normalizeGerenciaName(sheetName);
      sheetNames.push(cleanName);
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) continue;

      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false, defval: '' }) as any[][];
      const sheetActs = parseRowsToActivities(rows, cleanName);
      allActivities.push(...sheetActs);
    }

    if (allActivities.length > 0) {
      return {
        activities: allActivities,
        sheetNames,
        totalRows: allActivities.length,
        source: 'drive_xlsx',
        plan2027EfRecords,
      };
    }
  } catch (e) {
    console.warn('Error during Drive API XLSX export parsing:', e);
  }
  return null;
}

/**
 * Parses an ArrayBuffer of an uploaded Excel file (.xlsx / .xls).
 * Ignores hidden sheets and KPIS sheet.
 */
export function parseExcelBuffer(buffer: ArrayBuffer): { activities: ActivityItem[]; sheetNames: string[] } {
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true, cellText: true });
  const sheetMetaList = workbook.Workbook?.Sheets || [];
  const allActivities: ActivityItem[] = [];
  const sheetNames: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    // Ignore hidden sheets
    const meta = sheetMetaList.find((s: any) => s.name === sheetName);
    if (meta && (meta.Hidden === 1 || meta.Hidden === 2)) {
      continue;
    }

    // Ignore sheet named KPIS
    if (shouldIgnoreSheet(sheetName)) continue;

    const cleanName = normalizeGerenciaName(sheetName);
    sheetNames.push(cleanName);
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false, defval: '' }) as any[][];
    const sheetActs = parseRowsToActivities(rows, cleanName);
    allActivities.push(...sheetActs);
  }

  return { activities: allActivities, sheetNames };
}

/**
 * Fetches all sheets and rows from Google Drive / Sheets API.
 * 1. Tries Google Drive API XLSX export (Multi-sheet, ignores hidden sheets and KPIS).
 * 2. Falls back to Google Sheets API v4 with hidden sheet filtering.
 */
export async function fetchSpreadsheetData(
  accessToken: string,
  spreadsheetId: string = DEFAULT_SPREADSHEET_ID
): Promise<SyncResult> {
  const cleanId = extractSpreadsheetId(spreadsheetId);

  // Strategy 1: Google Drive API full XLSX export (Multi-sheet, bypasses Sheets API)
  const driveResult = await tryDriveApiExportXlsx(accessToken, cleanId);
  if (driveResult && driveResult.activities.length > 0) {
    return driveResult;
  }

  // Strategy 2: Google Sheets API v4
  let metaRes: Response;
  try {
    metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}?fields=sheets.properties`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
  } catch (networkError: any) {
    throw new Error(`Error de red al consultar Google Sheets API: ${networkError?.message}`);
  }

  if (!metaRes.ok) {
    const errorBody = await metaRes.text();
    if (metaRes.status === 403 && (errorBody.includes('SERVICE_DISABLED') || errorBody.includes('sheets.googleapis.com'))) {
      throw new GoogleApiDisabledError('Google Sheets API', SHEETS_API_ENABLE_URL, GOOGLE_PROJECT_ID);
    }
    throw new Error(`Error al consultar metadata de Google Sheets (${metaRes.status}): ${errorBody}`);
  }

  const metaData = await metaRes.json();
  const rawSheets: SheetMetadata[] = (metaData.sheets || []).map((s: any) => ({
    sheetId: s.properties?.sheetId,
    title: s.properties?.title || 'Sin Nombre',
    hidden: Boolean(s.properties?.hidden),
  }));

  // Exclude hidden sheets AND sheets matching shouldIgnoreSheet (e.g. KPIS)
  const validSheets = rawSheets.filter((s) => !s.hidden && !shouldIgnoreSheet(s.title));
  const sheets = validSheets.length > 0 ? validSheets : rawSheets.filter((s) => !s.hidden);
  const sheetNames = sheets.map((s) => normalizeGerenciaName(s.title));
  const allActivities: ActivityItem[] = [];
  let plan2027EfRecords: Plan2027EfRecord[] = [];

  // Check if "PLAN DE TRABAJO 2027 EF" exists in workbook metadata
  const efSheetMeta = rawSheets.find((s) => isPlan2027EfSheetName(s.title));

  // Fetch each visible non-KPI sheet in parallel using properly quoted range notation
  await Promise.all([
    ...sheets.map(async (sheet) => {
      try {
        const safeSheetName = `'${sheet.title.replace(/'/g, "''")}'`;
        const encodedRange = encodeURIComponent(safeSheetName);
        const valRes = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values/${encodedRange}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );

        if (!valRes.ok) {
          console.warn(`No se pudieron cargar datos para la hoja: ${sheet.title}`, valRes.status);
          return;
        }

        const valData = await valRes.json();
        const rows: any[][] = valData.values || [];
        const cleanName = normalizeGerenciaName(sheet.title);
        const sheetActivities = parseRowsToActivities(rows, cleanName);
        allActivities.push(...sheetActivities);
      } catch (err) {
        console.error(`Error parsing sheet ${sheet.title}:`, err);
      }
    }),
    (async () => {
      if (!efSheetMeta) return;
      try {
        const safeSheetName = `'${efSheetMeta.title.replace(/'/g, "''")}'!A1:Z`;
        const encodedRange = encodeURIComponent(safeSheetName);
        const valRes = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values/${encodedRange}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (valRes.ok) {
          const valData = await valRes.json();
          const rows: any[][] = valData.values || [];
          plan2027EfRecords = parsePlan2027EfRows(rows);
        }
      } catch (err) {
        console.error('Error parsing PLAN DE TRABAJO 2027 EF sheet:', err);
      }
    })(),
  ]);

  if (allActivities.length === 0) {
    throw new Error('No se encontraron actividades válidas en las hojas procesadas del archivo.');
  }

  return {
    activities: allActivities,
    sheetNames,
    totalRows: allActivities.length,
    source: 'sheets_api',
    plan2027EfRecords,
  };
}

/**
 * Fetches exclusively the "PLAN DE TRABAJO 2027 EF" sheet from Google Sheets / Drive.
 */
export async function fetchPlan2027EfData(
  accessToken: string,
  spreadsheetId: string = DEFAULT_SPREADSHEET_ID
): Promise<Plan2027EfRecord[]> {
  const cleanId = extractSpreadsheetId(spreadsheetId);

  // Try Sheets API v4 metadata + direct sheet read first (fastest for a single sheet)
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}?fields=sheets.properties`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (metaRes.ok) {
    const metaData = await metaRes.json();
    const rawSheets: SheetMetadata[] = (metaData.sheets || []).map((s: any) => ({
      sheetId: s.properties?.sheetId,
      title: s.properties?.title || '',
      hidden: Boolean(s.properties?.hidden),
    }));

    const efSheet = rawSheets.find((s) => isPlan2027EfSheetName(s.title));
    if (efSheet) {
      const safeSheetName = `'${efSheet.title.replace(/'/g, "''")}'!A1:Z`;
      const encodedRange = encodeURIComponent(safeSheetName);
      const valRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values/${encodedRange}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (valRes.ok) {
        const valData = await valRes.json();
        const rows: any[][] = valData.values || [];
        return parsePlan2027EfRows(rows);
      }
    }
  } else {
    const errorBody = await metaRes.text();
    if (metaRes.status === 403 && (errorBody.includes('SERVICE_DISABLED') || errorBody.includes('sheets.googleapis.com'))) {
      // Fallback to Drive API XLSX export if Sheets API is disabled
      const driveResult = await tryDriveApiExportXlsx(accessToken, cleanId);
      if (driveResult?.plan2027EfRecords) {
        return driveResult.plan2027EfRecords;
      }
      throw new GoogleApiDisabledError('Google Sheets API', SHEETS_API_ENABLE_URL, GOOGLE_PROJECT_ID);
    }
  }

  // Fallback to Drive XLSX export
  const driveResult = await tryDriveApiExportXlsx(accessToken, cleanId);
  if (driveResult?.plan2027EfRecords && driveResult.plan2027EfRecords.length > 0) {
    return driveResult.plan2027EfRecords;
  }

  throw new Error(
    'No se encontró la pestaña "PLAN DE TRABAJO 2027 EF" o no contiene filas válidas en el Google Sheet.'
  );
}

export function colIndexToA1Letter(index: number): string {
  let n = index;
  let col = '';
  while (n >= 0) {
    col = String.fromCharCode((n % 26) + 65) + col;
    n = Math.floor(n / 26) - 1;
  }
  return col || 'A';
}

export interface ExternalSheetRawData {
  spreadsheetId: string;
  sheetTitles: string[];
  activeSheetTitle: string;
  rows: any[][];
  rowOffset: number;
}

/**
 * Fetches raw 2D rows (preserving exact row 1 alignment) from any Google Sheet URL/ID
 * so a separate sheet (e.g. Equipo de Diego) can be matched & updated accurately.
 */
export async function fetchRawExternalSheetTab(
  accessToken: string,
  spreadsheetUrlOrId: string,
  preferredSheetTitle?: string
): Promise<ExternalSheetRawData> {
  const cleanId = extractSpreadsheetId(spreadsheetUrlOrId);
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}?fields=sheets.properties`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`No se pudo abrir el Google Sheet (${metaRes.status}): ${errText}`);
  }

  const metaData = await metaRes.json();
  const visibleSheets: SheetMetadata[] = (metaData.sheets || [])
    .map((s: any) => ({
      sheetId: s.properties?.sheetId,
      title: s.properties?.title || 'Hoja 1',
      hidden: Boolean(s.properties?.hidden),
    }))
    .filter((s: SheetMetadata) => !s.hidden);

  if (visibleSheets.length === 0) {
    throw new Error('El Google Sheet no contiene pestañas visibles.');
  }

  const sheetTitles = visibleSheets.map((s) => s.title);
  let activeSheet = visibleSheets[0];
  if (preferredSheetTitle && sheetTitles.includes(preferredSheetTitle)) {
    activeSheet = visibleSheets.find((s) => s.title === preferredSheetTitle)!;
  } else {
    const matched = visibleSheets.find((s) => {
      const u = cleanString(s.title);
      return u.includes('DIEGO') || u.includes('PLAN DE TRABAJO') || u.includes('PLAN 2027');
    });
    if (matched) activeSheet = matched;
  }

  const safeRange = `'${activeSheet.title.replace(/'/g, "''")}'!A1:Z`;
  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values/${encodeURIComponent(safeRange)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!valRes.ok) {
    const errText = await valRes.text();
    throw new Error(`Error leyendo la pestaña "${activeSheet.title}" (${valRes.status}): ${errText}`);
  }

  const valData = await valRes.json();
  return {
    spreadsheetId: cleanId,
    sheetTitles,
    activeSheetTitle: activeSheet.title,
    rows: valData.values || [],
    rowOffset: 0,
  };
}

/**
 * Batch-updates specific ranges in a Google Sheet using Sheets API v4 values:batchUpdate.
 */
export async function writeCellsBatchToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  updates: { rangeA1: string; values: any[][] }[]
): Promise<{ totalUpdatedCells: number }> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const safePrefix = `'${sheetTitle.replace(/'/g, "''")}'!`;

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: updates.map((u) => ({
          range: `${safePrefix}${u.rangeA1}`,
          values: u.values,
        })),
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `No se pudo escribir en el Google Sheet (${res.status}). Verifica que tengas permiso de edición en ese archivo: ${errText}`
    );
  }

  const data = await res.json();
  return { totalUpdatedCells: Number(data.totalUpdatedCells || 0) };
}

