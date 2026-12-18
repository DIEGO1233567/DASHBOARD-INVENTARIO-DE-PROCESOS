import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Filter,
  Info,
  Layers,
  ListChecks,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { Plan2027EfRecord } from '../types/sheets';
import { formatHours, formatThousands } from '../utils/sheetsParser';
import {
  DEFAULT_SPREADSHEET_ID,
  fetchPlan2027EfData,
  GoogleApiDisabledError,
  requestGoogleAccessToken,
} from '../services/googleDriveService';

interface PlanTrabajo2027EfSheetProps {
  mode?: 'ep' | 'ef';
  records: Plan2027EfRecord[];
  onUpdateRecords: (next: Plan2027EfRecord[]) => void;
  spreadsheetId?: string;
}

type TeamId = 'alexis' | 'zyanya' | 'diego';
type MemberRole = 'Becario' | 'Especialista';

export interface TeamMemberConfig {
  id: string;
  name: string;
  teamId: TeamId;
  role: MemberRole;
  maxPerMonth: number;
  targetRangeLabel: string;
  isNominaExclusive?: boolean;
}

interface TeamConfig {
  id: TeamId;
  leader: string;
  shortLeader: string;
  title: string;
  gerenciasLabel: string;
  accentDotClass: string;
  badgeClass: string;
}

export const MONTHS_2027 = [
  { index: 1, short: 'Ene', label: 'Enero 2027' },
  { index: 2, short: 'Feb', label: 'Febrero 2027' },
  { index: 3, short: 'Mar', label: 'Marzo 2027' },
  { index: 4, short: 'Abr', label: 'Abril 2027' },
  { index: 5, short: 'May', label: 'Mayo 2027' },
  { index: 6, short: 'Jun', label: 'Junio 2027' },
  { index: 7, short: 'Jul', label: 'Julio 2027' },
  { index: 8, short: 'Ago', label: 'Agosto 2027' },
  { index: 9, short: 'Sep', label: 'Septiembre 2027' },
  { index: 10, short: 'Oct', label: 'Octubre 2027' },
  { index: 11, short: 'Nov', label: 'Noviembre 2027' },
  { index: 12, short: 'Dic', label: 'Diciembre 2027' },
];

const TEAMS: TeamConfig[] = [
  {
    id: 'alexis',
    leader: 'Alexis Ramírez Sánchez',
    shortLeader: 'Alexis',
    title: 'Equipo Alexis Ramírez Sánchez',
    gerenciasLabel: 'Asignación dinámica según Columna A (Alexis)',
    accentDotClass: 'bg-sky-600',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  {
    id: 'zyanya',
    leader: 'Zyanya Daniela Velasco Ramírez',
    shortLeader: 'Zyanya',
    title: 'Equipo Zyanya Daniela Velasco Ramírez',
    gerenciasLabel: 'Asignación dinámica según Columna A (Zyanya)',
    accentDotClass: 'bg-violet-600',
    badgeClass: 'bg-violet-50 text-violet-900 border-violet-200',
  },
  {
    id: 'diego',
    leader: 'Diego Armando Martínez Patiño',
    shortLeader: 'Diego',
    title: 'Equipo Diego Armando Martínez Patiño',
    gerenciasLabel: 'Asignación dinámica según Columna A (Diego)',
    accentDotClass: 'bg-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
];

const TEAM_MEMBERS: TeamMemberConfig[] = [
  // Equipo Alexis Ramírez Sánchez
  {
    id: 'angel-humberto',
    name: 'Angel Humberto Castañeda Huerta',
    teamId: 'alexis',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  {
    id: 'ximena-yael',
    name: 'Ximena Yael Muñiz Huerta',
    teamId: 'alexis',
    role: 'Becario',
    maxPerMonth: 1,
    targetRangeLabel: '1 proc/mes (Becario)',
  },
  {
    id: 'rey-abimael',
    name: 'Rey Abimael Jiménez Reyes',
    teamId: 'alexis',
    role: 'Becario',
    maxPerMonth: 1,
    targetRangeLabel: '1 proc/mes (Becario)',
  },
  {
    id: 'diego-velez',
    name: 'Diego Velez Villaluz',
    teamId: 'alexis',
    role: 'Becario',
    maxPerMonth: 1,
    targetRangeLabel: '1 proc/mes (Becario)',
  },
  // Equipo Zyanya Daniela Velasco Ramírez
  {
    id: 'maia-scarlett',
    name: 'Maia Scarlett Ramírez Curiel',
    teamId: 'zyanya',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  {
    id: 'uriel-sanchez',
    name: 'Uriel Sánchez López',
    teamId: 'zyanya',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  {
    id: 'david-chavez',
    name: 'David Chávez Muñiz',
    teamId: 'zyanya',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  // Equipo Diego Armando Martínez Patiño
  {
    id: 'ericka-itzel',
    name: 'Ericka Itzel Velázquez Fonseca',
    teamId: 'diego',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  {
    id: 'ana-catherine',
    name: 'Ana Catherine Vázquez Díaz',
    teamId: 'diego',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  {
    id: 'oscar-andres',
    name: 'Oscar Andrés Bucio Cruz',
    teamId: 'diego',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes · Sbb Diego & VENABO',
  },
  {
    id: 'karen-lizzeth',
    name: 'Karen Lizzeth Rivera Cid',
    teamId: 'diego',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes',
  },
  {
    id: 'daniel-garcia',
    name: 'Daniel García Velázquez',
    teamId: 'diego',
    role: 'Especialista',
    maxPerMonth: 2,
    targetRangeLabel: '1–2 proc/mes · Exclusivo Nómina',
    isNominaExclusive: true,
  },
];

interface ManualOverride {
  memberId?: string;
  deliveryMonth?: number;
}

export interface AssignedProcessItem extends Plan2027EfRecord {
  teamId: TeamId;
  teamLeader: string;
  teamTitle: string;
  memberId: string;
  memberName: string;
  memberRole: MemberRole | '';
  isNominaConfidential: boolean;
  isExclusiveLocked: boolean;
  exclusiveReason?: string;
  deliveryMonth: number; // 1..12
  deliveryMonthLabel: string;
  deliveryMonthShort: string;
  effortHours: number;
}

function stripAccentsUpper(val: string): string {
  return (val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isNominaRecord(rec: Plan2027EfRecord): boolean {
  const g = stripAccentsUpper(rec.gerencia);
  const a = stripAccentsUpper(rec.areaSubArea);
  return g.includes('NOMINA') || a === 'NOMINA' || a.startsWith('NOMINA ');
}

function isSbbImportadorasRecord(rec: Plan2027EfRecord): boolean {
  const g = stripAccentsUpper(rec.gerencia);
  return g.includes('SBB') || g.includes('IMPORTADORAS') || g.includes('EXTRANJERAS');
}

function isConsolidacionVenaboRecord(rec: Plan2027EfRecord): boolean {
  const g = stripAccentsUpper(rec.gerencia);
  const act = stripAccentsUpper(rec.actividadProceso);
  const macro = stripAccentsUpper(rec.procesoMacro);
  const isConsOp =
    g.includes('CONSOLIDACION OPERACION') ||
    g.includes('CONSOLIDACION DE OPERACION') ||
    g.includes('CONSOLIDACION OP') ||
    g.includes('DILISA');
  const isVenabo = act.includes('VENABO') || macro.includes('VENABO');
  return isConsOp && isVenabo;
}

function isBalanceGeneralContext(rec: Plan2027EfRecord): boolean {
  const g = stripAccentsUpper(rec.gerencia);
  const a = stripAccentsUpper(rec.areaSubArea);
  const m = stripAccentsUpper(rec.procesoMacro);
  const act = stripAccentsUpper(rec.actividadProceso);
  return (
    g.includes('BALANCE GENERAL') ||
    a.includes('BALANCE GENERAL') ||
    m.includes('BALANCE GENERAL') ||
    act.includes('BALANCE GENERAL') ||
    g === 'BALANCE' ||
    a === 'BALANCE'
  );
}

function getBalanceGeneralExclusiveRule(
  rec: Plan2027EfRecord,
  resolvedTeamId: TeamId
): { memberId: string; reason: string } | null {
  const g = stripAccentsUpper(rec.gerencia);
  const a = stripAccentsUpper(rec.areaSubArea);
  const m = stripAccentsUpper(rec.procesoMacro);
  const act = stripAccentsUpper(rec.actividadProceso);
  const hay = `${g} | ${a} | ${m} | ${act}`;
  const inBalance = isBalanceGeneralContext(rec);

  if (!inBalance && resolvedTeamId !== 'diego') {
    return null;
  }

  if (hay.includes('CAPITAL CONTABLE')) {
    return {
      memberId: 'karen-lizzeth',
      reason: 'Balance General · Capital Contable (asignado a Karen Lizzeth Rivera Cid)',
    };
  }

  if (hay.includes('INVERSIONES') || (inBalance && hay.includes('INVERSION'))) {
    return {
      memberId: 'oscar-andres',
      reason: 'Balance General · Inversiones (asignado a Oscar Andrés Bucio Cruz)',
    };
  }

  const isCeGestionProveedores =
    g.includes('GESTION DE PROVEEDORES') ||
    g.includes('CONTABILIDAD ELECTRONICA') ||
    g.startsWith('CE ');
  const hasAsociadosAcreedores =
    hay.includes('ASOCIADOS') ||
    hay.includes('ACREEDORES DIVERSOS') ||
    hay.includes('ACREEDORES');

  if (
    hasAsociadosAcreedores ||
    (inBalance && hay.includes('PROVEEDORES') && !isCeGestionProveedores)
  ) {
    return {
      memberId: 'ana-catherine',
      reason:
        'Balance General · Asociados / Proveedores / Acreedores Diversos (asignado a Ana Catherine Vázquez Díaz)',
    };
  }

  if (
    (inBalance && hay.includes('CLIENTES')) ||
    (resolvedTeamId === 'diego' &&
      (a.includes('CLIENTES') || m.includes('CLIENTES') || act.includes('CLIENTES')))
  ) {
    return {
      memberId: 'ericka-itzel',
      reason: 'Balance General · Clientes (asignado a Ericka Itzel Velázquez Fonseca)',
    };
  }

  return null;
}

/**
 * Resolves the responsible Team based primarily on Column A (Jefe encargado),
 * enforcing exclusive Diego team owners (Nómina, VENABO, Balance General accounts),
 * and falling back to Gerencia only if Column A is empty/unrecognized.
 */
function resolveTeamForRecord(rec: Plan2027EfRecord): TeamId {
  // Exclusive overrides force the team of their exclusive owner (Diego's team)
  if (
    isNominaRecord(rec) ||
    isConsolidacionVenaboRecord(rec) ||
    (isBalanceGeneralContext(rec) && getBalanceGeneralExclusiveRule(rec, 'diego') !== null)
  ) {
    return 'diego';
  }

  // Primary rule: Column A ("Jefe encargado") specifies Diego / Alexis / Zyanya
  const jefe = stripAccentsUpper(rec.jefeEncargado || rec.responsableDali);
  if (jefe && jefe !== 'SIN ASIGNAR') {
    if (jefe.includes('DIEGO') || jefe.includes('MARTINEZ PATINO')) return 'diego';
    if (jefe.includes('ZYAN') || jefe.includes('ZYANYA') || jefe.includes('VELASCO')) return 'zyanya';
    if (jefe.includes('ALEXIS') || jefe.includes('RAMIREZ SANCHEZ')) return 'alexis';
  }

  // Fallback by Gerencia / Area if Column A was blank
  const g = stripAccentsUpper(rec.gerencia);
  const a = stripAccentsUpper(rec.areaSubArea);

  if (
    g.includes('NOMINA') ||
    g.includes('BALANCE GENERAL') ||
    g.includes('CUENTAS POR PAGAR') ||
    g.includes('CXP') ||
    g.includes('GESTION DE PROVEEDORES') ||
    g.includes('CONTABILIDAD ELECTRONICA') ||
    g.startsWith('CE ') ||
    g.includes('CE/GDP') ||
    g.includes('CE -') ||
    g.includes('CEGDP')
  ) {
    return 'diego';
  }

  if (
    g.includes('SBB') ||
    g.includes('IMPORTADORAS') ||
    g.includes('EXTRANJERAS') ||
    g.includes('CONSOLIDACION INFORMACION') ||
    g.includes('CONSOLIDACION FINANCIERA') ||
    g.includes('CONSOLIDACION OPERACIONES') ||
    g.includes('CONSOLIDACION') ||
    g.includes('DILISA') ||
    g.includes('CONCILIACION')
  ) {
    return 'zyanya';
  }

  if (
    g.includes('ACTIVO FIJO') ||
    g.includes('SERVICIOS') ||
    g.includes('CONTROL DE INGRESOS') ||
    g.includes('CONTROL INGRESOS') ||
    g.includes('VALIDACION') ||
    g.includes('DEPOSITO') ||
    g.includes('FACTURACION') ||
    g.includes('AVE')
  ) {
    return 'alexis';
  }

  if (a.includes('NOMINA') || a.includes('CXP') || a.includes('PROVEEDOR')) return 'diego';
  if (a.includes('CONSOLID') || a.includes('IMPORTADOR') || a.includes('SBB')) return 'zyanya';
  if (a.includes('ACTIVO FIJO') || a.includes('INGRESO')) return 'alexis';

  return 'alexis';
}

function getExclusiveMemberRule(
  rec: Plan2027EfRecord,
  resolvedTeamId: TeamId
): { memberId: string; reason: string; isNomina: boolean } | null {
  if (isNominaRecord(rec)) {
    return {
      memberId: 'daniel-garcia',
      reason: 'Nómina confidencial (exclusivo Daniel García Velázquez)',
      isNomina: true,
    };
  }
  if (isConsolidacionVenaboRecord(rec)) {
    return {
      memberId: 'oscar-andres',
      reason: 'Validación VENABO de Consolidación Operaciones (exclusivo Oscar Andrés Bucio Cruz)',
      isNomina: false,
    };
  }
  if (resolvedTeamId === 'diego' && isSbbImportadorasRecord(rec)) {
    return {
      memberId: 'oscar-andres',
      reason: 'Sbb, Importadoras y Extranjeras LPC de Diego (exclusivo Oscar Andrés Bucio Cruz)',
      isNomina: false,
    };
  }
  const balanceRule = getBalanceGeneralExclusiveRule(rec, resolvedTeamId);
  if (balanceRule) {
    return {
      ...balanceRule,
      isNomina: false,
    };
  }
  return null;
}

function getEffortHours(rec: Plan2027EfRecord): number {
  if (rec.horasManualesTotal > 0) return rec.horasManualesTotal;
  if (rec.horasMensualesActividadTotal > 0) return rec.horasMensualesActividadTotal;
  return 0;
}

const SPANISH_MONTH_NAMES = [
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

function detectFechaInicioIsMonthFirst(rawDates: string[]): boolean {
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
  if (secondIsOneCount > firstIsOneCount && secondIsOneCount >= 2) return true;
  return false;
}

function parseMonthFromFechaInicio(raw: string, monthFirstLocale: boolean): number | null {
  const s = String(raw || '').trim();
  const n = stripAccentsUpper(s);
  if (!n || n === '-' || n === 'N/A' || n === 'SIN ASIGNAR') return null;

  const iso = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (iso) {
    const mo = Number(iso[2]);
    if (mo >= 1 && mo <= 12) return mo;
  }

  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    let day = monthFirstLocale ? p2 : p1;
    let month = monthFirstLocale ? p1 : p2;
    if (month > 12 && day <= 12) {
      month = day;
    }
    if (month >= 1 && month <= 12) return month;
  }

  const mIdx = SPANISH_MONTH_NAMES.findIndex((m) => n.includes(m) || n.includes(m.slice(0, 3)));
  return mIdx !== -1 ? mIdx + 1 : null;
}

function resolveSheetMember(
  rawName: string,
  fallbackTeamId: TeamId,
  puesto: string,
  dynamicMembersMap: Map<string, TeamMemberConfig>
): TeamMemberConfig | null {
  const trimmed = String(rawName || '').replace(/\s+/g, ' ').trim();
  const n = stripAccentsUpper(trimmed);
  if (
    !n ||
    n === '-' ||
    n === 'N/A' ||
    n === 'SIN ASIGNAR' ||
    n === 'PENDIENTE' ||
    n === 'POR ASIGNAR' ||
    n === 'NO APLICA'
  ) {
    return null;
  }

  const prioritized = [
    ...TEAM_MEMBERS.filter((m) => m.teamId === fallbackTeamId),
    ...TEAM_MEMBERS.filter((m) => m.teamId !== fallbackTeamId),
  ];

  // 1. Exact full name match
  const exact = prioritized.find((m) => stripAccentsUpper(m.name) === n);
  if (exact) return exact;

  // 2. Unique substring match
  const subMatches = prioritized.filter((m) => {
    const mn = stripAccentsUpper(m.name);
    return mn.includes(n) || n.includes(mn);
  });
  if (subMatches.length === 1) return subMatches[0];

  // 3. Token match (all >=3-char tokens match start of a word in member's name)
  const tokens = n
    .replace(/[^A-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (tokens.length > 0) {
    const tokenMatch = prioritized.find((m) => {
      const mTokens = stripAccentsUpper(m.name).split(/\s+/);
      return tokens.every((t) => mTokens.some((mt) => mt === t || mt.startsWith(t)));
    });
    if (tokenMatch) return tokenMatch;
  }

  // 4. Dynamic member entry for any name in RESPONSABLE DALI not in TEAM_MEMBERS
  const dynKey = `${fallbackTeamId}:::${n}`;
  const existingDyn = dynamicMembersMap.get(dynKey);
  if (existingDyn) return existingDyn;

  const isBecario = stripAccentsUpper(puesto).includes('BECARIO');
  const created: TeamMemberConfig = {
    id: `dali-${fallbackTeamId}-${n.replace(/[^A-Z0-9]+/g, '-').toLowerCase()}`,
    name: trimmed,
    teamId: fallbackTeamId,
    role: isBecario ? 'Becario' : 'Especialista',
    maxPerMonth: isBecario ? 1 : 2,
    targetRangeLabel: 'Asignado en RESPONSABLE DALI',
  };
  dynamicMembersMap.set(dynKey, created);
  return created;
}

/**
 * Assigns processes using RESPONSABLE DALI and FECHA INICIO PLAN from "PLAN DE TRABAJO 2027 EF",
 * falling back to equitable auto-distribution and monthly scheduling only for unassigned rows.
 */
function buildWorkPlanDistribution(
  records: Plan2027EfRecord[],
  overrides: Record<string, ManualOverride>
): AssignedProcessItem[] {
  if (!records || records.length === 0) return [];

  const isMonthFirstDates = detectFechaInicioIsMonthFirst(
    records.map((r) => r.fechaInicioPlan || '')
  );

  const memberById = new Map<string, TeamMemberConfig>();
  TEAM_MEMBERS.forEach((m) => memberById.set(m.id, m));
  const dynamicMembersMap = new Map<string, TeamMemberConfig>();

  const teamById = new Map<TeamId, TeamConfig>();
  TEAMS.forEach((t) => teamById.set(t.id, t));

  interface PendingAssignment {
    rec: Plan2027EfRecord;
    teamId: TeamId;
    member: TeamMemberConfig | null;
    effort: number;
    isNomina: boolean;
    isExclusiveLocked: boolean;
    exclusiveReason?: string;
  }

  const recordsByTeam: Record<TeamId, Plan2027EfRecord[]> = {
    alexis: [],
    zyanya: [],
    diego: [],
  };

  records.forEach((rec) => {
    const teamId = resolveTeamForRecord(rec);
    recordsByTeam[teamId].push(rec);
    const sheetMem = resolveSheetMember(rec.responsableDali, teamId, rec.puesto, dynamicMembersMap);
    if (sheetMem) memberById.set(sheetMem.id, sheetMem);
  });

  const allAssignments: PendingAssignment[] = [];

  (['alexis', 'zyanya', 'diego'] as TeamId[]).forEach((teamId) => {
    const teamRecords = recordsByTeam[teamId];

    teamRecords.forEach((rec) => {
      const ov = overrides[rec.id];
      const effort = getEffortHours(rec);

      // 1. Manual dropdown override in Hoja 6
      if (ov?.memberId !== undefined) {
        if (ov.memberId === '') {
          allAssignments.push({
            rec,
            teamId,
            member: null,
            effort,
            isNomina: isNominaRecord(rec),
            isExclusiveLocked: false,
          });
          return;
        }
        const chosen = memberById.get(ov.memberId);
        if (chosen) {
          allAssignments.push({
            rec,
            teamId,
            member: chosen,
            effort,
            isNomina: isNominaRecord(rec),
            isExclusiveLocked: false,
          });
          return;
        }
      }

      // 2. Person assigned directly in RESPONSABLE DALI column of PLAN DE TRABAJO 2027 EF
      const sheetMember = resolveSheetMember(
        rec.responsableDali,
        teamId,
        rec.puesto,
        dynamicMembersMap
      );
      if (sheetMember) {
        memberById.set(sheetMember.id, sheetMember);
        allAssignments.push({
          rec,
          teamId,
          member: sheetMember,
          effort,
          isNomina: isNominaRecord(rec),
          isExclusiveLocked: false,
        });
        return;
      }

      // 3. No person assigned in RESPONSABLE DALI -> leave Persona Encargada empty
      allAssignments.push({
        rec,
        teamId,
        member: null,
        effort,
        isNomina: isNominaRecord(rec),
        isExclusiveLocked: false,
      });
    });
  });

  // 4. Monthly Delivery Scheduling (Ene..Dic 2027)
  // Priority rules:
  // - Prioritize Gerencias with MORE total processes
  // - Aim for minimum 1 delivery per month for every Gerencia
  // - Within each Gerencia, sort processes by hours descending (heaviest first)
  // - Respect Becario (max 1/month) & Especialista (1-2/month) capacity
  const memberMonthCounts = new Map<string, number[]>();
  const memberMonthHours = new Map<string, number[]>();
  const ensureMemberMonths = (memberId: string) => {
    if (!memberMonthCounts.has(memberId)) {
      memberMonthCounts.set(memberId, new Array(12).fill(0));
      memberMonthHours.set(memberId, new Array(12).fill(0));
    }
  };
  TEAM_MEMBERS.forEach((m) => ensureMemberMonths(m.id));
  allAssignments.forEach((a) => {
    if (a.member) ensureMemberMonths(a.member.id);
  });

  const assignedMonthByRecId = new Map<string, number>();
  const gerenciaMonthHasItem = new Map<string, Set<number>>();

  // Lock any manual month overrides or sheet FECHA INICIO PLAN months first
  const unscheduled: PendingAssignment[] = [];
  allAssignments.forEach((item) => {
    const gerKey = stripAccentsUpper(item.rec.gerencia);
    if (!gerenciaMonthHasItem.has(gerKey)) {
      gerenciaMonthHasItem.set(gerKey, new Set());
    }
    const ov = overrides[item.rec.id];
    const sheetMonth = parseMonthFromFechaInicio(item.rec.fechaInicioPlan || '', isMonthFirstDates);
    const chosenPreMonth =
      ov?.deliveryMonth && ov.deliveryMonth >= 1 && ov.deliveryMonth <= 12
        ? ov.deliveryMonth
        : sheetMonth;

    if (chosenPreMonth && chosenPreMonth >= 1 && chosenPreMonth <= 12) {
      assignedMonthByRecId.set(item.rec.id, chosenPreMonth);
      if (item.member) {
        memberMonthCounts.get(item.member.id)![chosenPreMonth - 1] += 1;
        memberMonthHours.get(item.member.id)![chosenPreMonth - 1] += item.effort;
      }
      gerenciaMonthHasItem.get(gerKey)!.add(chosenPreMonth);
    } else {
      unscheduled.push(item);
    }
  });

  // Group all items by Gerencia to determine total Gerencia size priority
  const totalCountByGerencia = new Map<string, number>();
  const totalHoursByGerencia = new Map<string, number>();
  allAssignments.forEach((it) => {
    const gKey = stripAccentsUpper(it.rec.gerencia);
    totalCountByGerencia.set(gKey, (totalCountByGerencia.get(gKey) || 0) + 1);
    totalHoursByGerencia.set(gKey, (totalHoursByGerencia.get(gKey) || 0) + it.effort);
  });

  const unscheduledByGerencia = new Map<string, PendingAssignment[]>();
  unscheduled.forEach((it) => {
    const gKey = stripAccentsUpper(it.rec.gerencia);
    const list = unscheduledByGerencia.get(gKey) || [];
    list.push(it);
    unscheduledByGerencia.set(gKey, list);
  });

  // Sort within each Gerencia by hours descending (mayor a menor)
  unscheduledByGerencia.forEach((list) => {
    list.sort((a, b) => {
      if (Math.abs(b.effort - a.effort) > 0.01) return b.effort - a.effort;
      return b.rec.horasMensualesActividadTotal - a.rec.horasMensualesActividadTotal;
    });
  });

  // Order Gerencias by total process count descending (tie-breaker: total hours descending)
  const orderedGerenciaKeys = Array.from(unscheduledByGerencia.keys()).sort((a, b) => {
    const countDiff = (totalCountByGerencia.get(b) || 0) - (totalCountByGerencia.get(a) || 0);
    if (countDiff !== 0) return countDiff;
    return (totalHoursByGerencia.get(b) || 0) - (totalHoursByGerencia.get(a) || 0);
  });

  // Round 1: Ensure minimum 1 delivery per month per Gerencia (Ene -> Dic 2027), largest Gerencias & highest hours first
  for (let m = 1; m <= 12; m++) {
    for (const gKey of orderedGerenciaKeys) {
      const coveredMonths = gerenciaMonthHasItem.get(gKey)!;
      if (coveredMonths.has(m)) continue;

      const queue = unscheduledByGerencia.get(gKey);
      if (!queue || queue.length === 0) continue;

      // Pick the highest-hour process whose assigned member still has monthly capacity in month m
      const pickedIdx = queue.findIndex((item) => {
        if (!item.member) return true;
        const mCounts = memberMonthCounts.get(item.member.id)!;
        return mCounts[m - 1] < item.member.maxPerMonth;
      });

      if (pickedIdx !== -1) {
        const [picked] = queue.splice(pickedIdx, 1);
        assignedMonthByRecId.set(picked.rec.id, m);
        if (picked.member) {
          memberMonthCounts.get(picked.member.id)![m - 1] += 1;
          memberMonthHours.get(picked.member.id)![m - 1] += picked.effort;
        }
        coveredMonths.add(m);
      }
    }
  }

  // Round 2: Place remaining processes prioritizing largest Gerencias first & highest hours first
  for (const gKey of orderedGerenciaKeys) {
    const queue = unscheduledByGerencia.get(gKey) || [];
    for (const item of queue) {
      if (!item.member) {
        assignedMonthByRecId.set(item.rec.id, 1);
        continue;
      }

      const mCounts = memberMonthCounts.get(item.member.id)!;
      const mHours = memberMonthHours.get(item.member.id)!;
      const cap = item.member.maxPerMonth;

      // Eligible months under monthly capacity
      const availableMonths: number[] = [];
      for (let m = 1; m <= 12; m++) {
        if (mCounts[m - 1] < cap) availableMonths.push(m);
      }

      let chosenMonth = 1;
      if (availableMonths.length > 0) {
        // Prefer months where member currently has 0 tasks first (so months fill evenly),
        // otherwise earliest months with lowest monthly hours to avoid stacking heavy tasks
        availableMonths.sort((a, b) => {
          const aEmpty = mCounts[a - 1] === 0 ? 0 : 1;
          const bEmpty = mCounts[b - 1] === 0 ? 0 : 1;
          if (aEmpty !== bEmpty) return aEmpty - bEmpty;
          // Prefer earlier month in priority order unless another available month has significantly fewer hours
          if (Math.abs(mHours[a - 1] - mHours[b - 1]) > 5 && mCounts[a - 1] > 0 && mCounts[b - 1] > 0) {
            return mHours[a - 1] - mHours[b - 1];
          }
          return a - b;
        });
        chosenMonth = availableMonths[0];
      } else {
        // Overflow fallback (>12 for becario or >24 for specialist): lowest count then lowest hours
        const allMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        allMonths.sort((a, b) => {
          if (mCounts[a - 1] !== mCounts[b - 1]) return mCounts[a - 1] - mCounts[b - 1];
          if (Math.abs(mHours[a - 1] - mHours[b - 1]) > 0.01) return mHours[a - 1] - mHours[b - 1];
          return a - b;
        });
        chosenMonth = allMonths[0];
      }

      assignedMonthByRecId.set(item.rec.id, chosenMonth);
      mCounts[chosenMonth - 1] += 1;
      mHours[chosenMonth - 1] += item.effort;
    }
  }

  const result: AssignedProcessItem[] = allAssignments.map((item) => {
    const team = teamById.get(item.teamId)!;
    const mNum = assignedMonthByRecId.get(item.rec.id) || 1;
    const mMeta = MONTHS_2027.find((x) => x.index === mNum) || MONTHS_2027[0];
    return {
      ...item.rec,
      teamId: item.teamId,
      teamLeader: team.leader,
      teamTitle: team.title,
      memberId: item.member ? item.member.id : '',
      memberName: item.member ? item.member.name : '',
      memberRole: item.member ? item.member.role : '',
      isNominaConfidential: item.isNomina,
      isExclusiveLocked: item.isExclusiveLocked,
      exclusiveReason: item.exclusiveReason,
      deliveryMonth: mNum,
      deliveryMonthLabel: mMeta.label,
      deliveryMonthShort: mMeta.short,
      effortHours: item.effort,
    };
  });

  // Sort chronologically by deliveryMonth, then Gerencia priority, then effort hours desc
  result.sort((a, b) => {
    if (a.deliveryMonth !== b.deliveryMonth) return a.deliveryMonth - b.deliveryMonth;
    const gA = totalCountByGerencia.get(stripAccentsUpper(a.gerencia)) || 0;
    const gB = totalCountByGerencia.get(stripAccentsUpper(b.gerencia)) || 0;
    if (gA !== gB) return gB - gA;
    if (Math.abs(b.effortHours - a.effortHours) > 0.01) return b.effortHours - a.effortHours;
    return a.memberName.localeCompare(b.memberName, 'es');
  });

  return result;
}

export const PlanTrabajo2027EfSheet: React.FC<PlanTrabajo2027EfSheetProps> = ({
  mode = 'ef',
  records,
  onUpdateRecords,
}) => {
  const isEpMode = mode === 'ep';
  const overridesStorageKey = isEpMode
    ? 'liverpool_plan_2027_ep_overrides_v1'
    : 'liverpool_plan_2027_ef_overrides_v1';

  const [selectedTeam, setSelectedTeam] = useState<'ALL' | TeamId>('ALL');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('ALL');
  const [selectedGerencia, setSelectedGerencia] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cardSearchQuery, setCardSearchQuery] = useState<string>('');
  const [selectedCardGerencia, setSelectedCardGerencia] = useState<string>('ALL');
  const [expandedTeams, setExpandedTeams] = useState<Record<string, boolean>>({});
  const [expandedGerencias, setExpandedGerencias] = useState<Record<string, boolean>>({});

  const toggleTeamExpand = (teamId: TeamId) => {
    setExpandedTeams((prev) => ({ ...prev, [teamId]: !prev[teamId] }));
  };

  const toggleGerenciaExpand = (teamId: TeamId, gerencia: string) => {
    const key = `${teamId}:::${gerencia}`;
    setExpandedGerencias((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [isSyncingEf, setIsSyncingEf] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [overrides, setOverrides] = useState<Record<string, ManualOverride>>(() => {
    try {
      const saved = localStorage.getItem(overridesStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  const persistOverrides = (next: Record<string, ManualOverride>) => {
    setOverrides(next);
    try {
      localStorage.setItem(overridesStorageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleOverrideMember = (item: AssignedProcessItem, newMemberId: string) => {
    const next = {
      ...overrides,
      [item.id]: {
        ...overrides[item.id],
        memberId: newMemberId,
      },
    };
    persistOverrides(next);
  };

  const handleSyncEfFromGoogle = () => {
    if (isSyncingEf) return;
    setIsSyncingEf(true);
    setFeedback({
      type: 'info',
      text: 'Conectando con Google Sheets para leer la pestaña "PLAN DE TRABAJO 2027 EF"...',
    });

    requestGoogleAccessToken(
      async (accessToken: string) => {
        try {
          const efRows = await fetchPlan2027EfData(
            accessToken,
            DEFAULT_SPREADSHEET_ID
          );
          if (efRows.length === 0) {
            throw new Error(
              'La pestaña "PLAN DE TRABAJO 2027 EF" no contiene filas válidas con las columnas esperadas.'
            );
          }
          // Clear stale overrides so freshly synced RESPONSABLE DALI and FECHA INICIO PLAN take effect directly
          persistOverrides({});
          try {
            localStorage.removeItem('liverpool_plan_2027_ep_overrides_v1');
            localStorage.removeItem('liverpool_plan_2027_ef_overrides_v1');
          } catch {
            // ignore
          }
          onUpdateRecords(efRows);
          setFeedback({
            type: 'success',
            text: 'Sincronización exitosa.',
          });
          setTimeout(() => setFeedback(null), 5000);
        } catch (err: any) {
          console.error(err);
          if (err instanceof GoogleApiDisabledError) {
            setFeedback({ type: 'error', text: err.message });
          } else {
            setFeedback({
              type: 'error',
              text: err?.message || 'No se pudo leer la hoja PLAN DE TRABAJO 2027 EF.',
            });
          }
        } finally {
          setIsSyncingEf(false);
        }
      },
      (errMsg: string) => {
        setIsSyncingEf(false);
        setFeedback({ type: 'error', text: errMsg });
      }
    );
  };

  // Scope source rows according to mode:
  // - EP (Hoja 5): rows 1..122 (authoritative sourceRowNumber <= 122 or isSectionEp)
  // - EF (Hoja 6): all valid non-empty rows from the entire sheet
  const scopedSourceRecords = useMemo(() => {
    if (!isEpMode) return records;
    return records.filter((rec) => {
      if (typeof rec.sourceRowNumber === 'number') return rec.sourceRowNumber <= 122;
      if (typeof rec.isSectionEp === 'boolean') return rec.isSectionEp;
      const idxMatch = rec.id.match(/(\d+)$/);
      if (idxMatch) {
        const rowNum = Number(idxMatch[1]) + 1;
        return rowNum <= 122;
      }
      return true;
    });
  }, [records, isEpMode]);

  const hasLegacyCachedRecords = useMemo(
    () => records.length > 0 && !records.some((r) => typeof r.jefeEncargado === 'string'),
    [records]
  );

  // Full distributed plan (before UI filters)
  const assignedItems = useMemo(
    () => buildWorkPlanDistribution(scopedSourceRecords, overrides),
    [scopedSourceRecords, overrides]
  );

  // Include both predefined members and any dynamic RESPONSABLE DALI names from the sheet
  const allEffectiveMembers = useMemo(() => {
    const map = new Map<string, TeamMemberConfig>();
    TEAM_MEMBERS.forEach((m) => map.set(m.id, m));
    assignedItems.forEach((it) => {
      if (it.memberId && !map.has(it.memberId)) {
        map.set(it.memberId, {
          id: it.memberId,
          name: it.memberName,
          teamId: it.teamId,
          role: it.memberRole === 'Becario' ? 'Becario' : 'Especialista',
          maxPerMonth: it.memberRole === 'Becario' ? 1 : 2,
          targetRangeLabel: 'Asignado en RESPONSABLE DALI',
        });
      }
    });
    return Array.from(map.values());
  }, [assignedItems]);

  // Available Gerencias in dataset
  const allGerencias = useMemo(() => {
    return Array.from(new Set(assignedItems.map((i) => i.gerencia).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'es')
    );
  }, [assignedItems]);

  // Filtered items according to active Team, Persona Encargada, Gerencia, Month, and Search
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignedItems.filter((item) => {
      if (selectedTeam !== 'ALL' && item.teamId !== selectedTeam) return false;
      if (selectedMemberId !== 'ALL' && item.memberId !== selectedMemberId) return false;
      if (selectedGerencia !== 'ALL' && item.gerencia !== selectedGerencia) return false;
      if (selectedMonth !== 'ALL' && item.deliveryMonth !== selectedMonth) return false;
      if (q) {
        const hay = `${item.gerencia} ${item.areaSubArea} ${item.procesoMacro} ${item.actividadProceso} ${item.memberName} ${item.teamLeader} ${item.responsableFuncional} ${item.herramienta}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assignedItems, selectedTeam, selectedMemberId, selectedGerencia, selectedMonth, searchQuery]);

  // Summary by Team (respects Persona Encargada, Gerencia, and Month filters)
  const teamSummaries = useMemo(() => {
    return TEAMS.map((team) => {
      const teamItems = assignedItems.filter((i) => {
        if (i.teamId !== team.id) return false;
        if (selectedMemberId !== 'ALL' && i.memberId !== selectedMemberId) return false;
        if (selectedGerencia !== 'ALL' && i.gerencia !== selectedGerencia) return false;
        if (selectedMonth !== 'ALL' && i.deliveryMonth !== selectedMonth) return false;
        return true;
      });
      const teamMembers = allEffectiveMembers.filter((m) => m.teamId === team.id);
      const activeMembersCount = new Set(teamItems.map((i) => i.memberId).filter(Boolean)).size;
      const horasActividad = teamItems.reduce((acc, r) => acc + r.horasMensualesActividadTotal, 0);
      const horasAutomatizadas = teamItems.reduce(
        (acc, r) => acc + r.horasMensualesAutomatizadasTotal,
        0
      );
      const horasManuales = teamItems.reduce((acc, r) => acc + r.horasManualesTotal, 0);
      const gerenciasSet = Array.from(new Set(teamItems.map((i) => i.gerencia))).sort((a, b) =>
        a.localeCompare(b, 'es')
      );

      // Breakdown by Gerencia for drill-down when clicking a team row
      const gerenciaMap = new Map<string, AssignedProcessItem[]>();
      teamItems.forEach((it) => {
        const key = it.gerencia || 'Sin Gerencia';
        const list = gerenciaMap.get(key) || [];
        list.push(it);
        gerenciaMap.set(key, list);
      });

      const gerenciaBreakdown = Array.from(gerenciaMap.entries())
        .sort(([, itemsA], [, itemsB]) => {
          if (itemsB.length !== itemsA.length) return itemsB.length - itemsA.length;
          return itemsA[0].gerencia.localeCompare(itemsB[0].gerencia, 'es');
        })
        .map(([gerencia, items]) => {
          const sortedItems = items.slice().sort((a, b) => {
            if (a.deliveryMonth !== b.deliveryMonth) return a.deliveryMonth - b.deliveryMonth;
            return b.effortHours - a.effortHours;
          });
          return {
            gerencia,
            items: sortedItems,
            procesosCount: sortedItems.length,
            activeMembersCount: new Set(sortedItems.map((i) => i.memberId).filter(Boolean)).size,
            horasActividad: sortedItems.reduce((acc, r) => acc + r.horasMensualesActividadTotal, 0),
            horasAutomatizadas: sortedItems.reduce(
              (acc, r) => acc + r.horasMensualesAutomatizadasTotal,
              0
            ),
            horasManuales: sortedItems.reduce((acc, r) => acc + r.horasManualesTotal, 0),
          };
        });

      return {
        ...team,
        totalMembers: teamMembers.length,
        activeMembersCount,
        procesosCount: teamItems.length,
        horasActividad,
        horasAutomatizadas,
        horasManuales,
        fteManual: horasManuales / 152,
        gerenciasSet,
        gerenciaBreakdown,
      };
    });
  }, [assignedItems, allEffectiveMembers, selectedMemberId, selectedGerencia, selectedMonth]);

  // Summary by Persona Encargada
  const memberSummaries = useMemo(() => {
    return allEffectiveMembers
      .filter((m) => selectedTeam === 'ALL' || m.teamId === selectedTeam)
      .map(
      (member) => {
        const items = assignedItems.filter((i) => {
          if (i.memberId !== member.id) return false;
          if (selectedGerencia !== 'ALL' && i.gerencia !== selectedGerencia) return false;
          if (selectedMonth !== 'ALL' && i.deliveryMonth !== selectedMonth) return false;
          return true;
        });

        const monthCounts = new Array(12).fill(0);
        const monthHours = new Array(12).fill(0);
        items.forEach((it) => {
          const idx = Math.max(0, Math.min(11, it.deliveryMonth - 1));
          monthCounts[idx] += 1;
          monthHours[idx] += it.effortHours;
        });

        const activeMonths = monthCounts.filter((c) => c > 0).length;
        const maxInMonth = Math.max(0, ...monthCounts);
        const horasActividad = items.reduce((acc, r) => acc + r.horasMensualesActividadTotal, 0);
        const horasAutomatizadas = items.reduce(
          (acc, r) => acc + r.horasMensualesAutomatizadasTotal,
          0
        );
        const horasManuales = items.reduce((acc, r) => acc + r.horasManualesTotal, 0);
        const nominaCount = items.filter((i) => i.isNominaConfidential).length;
        const gerencias = Array.from(new Set(items.map((i) => i.gerencia))).sort((a, b) =>
          a.localeCompare(b, 'es')
        );
        const team = TEAMS.find((t) => t.id === member.teamId)!;

        return {
          ...member,
          teamLeader: team.leader,
          teamBadgeClass: team.badgeClass,
          procesosCount: items.length,
          horasActividad,
          horasAutomatizadas,
          horasManuales,
          activeMonths,
          maxInMonth,
          avgPerActiveMonth: activeMonths > 0 ? items.length / activeMonths : 0,
          monthCounts,
          monthHours,
          nominaCount,
          gerencias,
        };
      }
    );
  }, [allEffectiveMembers, assignedItems, selectedTeam, selectedGerencia, selectedMonth]);

  // Gerencia Cards data for Hoja 5 (Plan 2027 EP) styled like Hoja 4's "Automatización de Procesos Contables y Financieros"
  const gerenciaCardsData = useMemo(() => {
    const map = new Map<string, AssignedProcessItem[]>();
    filteredItems.forEach((it) => {
      const key = it.gerencia || 'Sin Gerencia';
      const list = map.get(key) || [];
      list.push(it);
      map.set(key, list);
    });

    const totalScopeProcesos = Math.max(1, filteredItems.length);

    const cards = Array.from(map.entries())
      .map(([gerencia, items]) => {
        const leaderCounts = new Map<string, number>();
        items.forEach((it) => {
          const team = TEAMS.find((t) => t.id === it.teamId);
          const shortL = team?.shortLeader || it.teamLeader;
          leaderCounts.set(shortL, (leaderCounts.get(shortL) || 0) + 1);
        });
        const responsablesList = Array.from(leaderCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([name]) => name);

        const macroMap = new Map<string, AssignedProcessItem[]>();
        items.forEach((it) => {
          const macro = it.procesoMacro || it.areaSubArea || 'General';
          const list = macroMap.get(macro) || [];
          list.push(it);
          macroMap.set(macro, list);
        });

        const entregables = Array.from(macroMap.entries())
          .map(([macro, macroItems]) => {
            const sortedActs = macroItems
              .slice()
              .sort((a, b) => b.effortHours - a.effortHours || a.deliveryMonth - b.deliveryMonth);
            const totalMacroHrs = sortedActs.reduce((acc, x) => acc + x.horasManualesTotal, 0);
            return {
              categoria: macro,
              items: sortedActs,
              totalHours: totalMacroHrs,
            };
          })
          .sort((a, b) => b.items.length - a.items.length || b.totalHours - a.totalHours);

        const horasActividad = items.reduce((acc, x) => acc + x.horasMensualesActividadTotal, 0);
        const horasManuales = items.reduce((acc, x) => acc + x.horasManualesTotal, 0);
        const horasAutomatizadas = items.reduce(
          (acc, x) => acc + x.horasMensualesAutomatizadasTotal,
          0
        );
        const miembrosAsignados = Array.from(
          new Set(items.map((x) => x.memberName).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b, 'es'));

        return {
          gerencia,
          responsablesList,
          primaryResponsable: responsablesList[0] || 'Equipo',
          procesosCount: items.length,
          participacionPct: ((items.length / totalScopeProcesos) * 100).toFixed(1),
          horasActividad,
          horasManuales,
          horasAutomatizadas,
          miembrosAsignados,
          entregables,
          hasNomina: items.some((x) => x.isNominaConfidential),
        };
      })
      .sort((a, b) => b.procesosCount - a.procesosCount || b.horasManuales - a.horasManuales);

    return cards.map((card, idx) => ({
      ...card,
      numero: idx + 1,
    }));
  }, [filteredItems]);

  const visibleGerenciaCards = useMemo(() => {
    const q = cardSearchQuery.trim().toLowerCase();
    return gerenciaCardsData.filter((g) => {
      if (selectedCardGerencia !== 'ALL' && g.gerencia !== selectedCardGerencia) return false;
      if (!q) return true;
      const matchHeader =
        g.gerencia.toLowerCase().includes(q) ||
        g.responsablesList.join(' ').toLowerCase().includes(q) ||
        g.miembrosAsignados.join(' ').toLowerCase().includes(q);
      const matchDeliverables = g.entregables.some(
        (e) =>
          e.categoria.toLowerCase().includes(q) ||
          e.items.some(
            (it) =>
              it.actividadProceso.toLowerCase().includes(q) ||
              it.memberName.toLowerCase().includes(q)
          )
      );
      return matchHeader || matchDeliverables;
    });
  }, [gerenciaCardsData, selectedCardGerencia, cardSearchQuery]);

  // Global KPIs for filtered scope
  const kpiStats = useMemo(() => {
    const totalProcesos = filteredItems.length;
    const horasActividad = filteredItems.reduce((acc, r) => acc + r.horasMensualesActividadTotal, 0);
    const horasAutomatizadas = filteredItems.reduce(
      (acc, r) => acc + r.horasMensualesAutomatizadasTotal,
      0
    );
    const horasManuales = filteredItems.reduce((acc, r) => acc + r.horasManualesTotal, 0);
    const nominaProcesos = filteredItems.filter((r) => r.isNominaConfidential).length;
    const gerenciasActivas = new Set(filteredItems.map((r) => r.gerencia)).size;
    const personasActivas = new Set(filteredItems.map((r) => r.memberId).filter(Boolean)).size;
    const pctAuto = horasActividad > 0 ? (horasAutomatizadas / horasActividad) * 100 : 0;

    return {
      totalProcesos,
      horasActividad,
      horasAutomatizadas,
      horasManuales,
      fteManual: horasManuales / 152,
      nominaProcesos,
      gerenciasActivas,
      personasActivas,
      pctAuto,
    };
  }, [filteredItems]);

  const hasActiveFilters =
    selectedTeam !== 'ALL' ||
    selectedMemberId !== 'ALL' ||
    selectedGerencia !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    searchQuery.trim().length > 0;

  const handleClearFilters = () => {
    setSelectedTeam('ALL');
    setSelectedMemberId('ALL');
    setSelectedGerencia('ALL');
    setSelectedMonth('ALL');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Source Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3.5 shadow-xs">
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            {isEpMode
              ? 'Hoja 5 · Plan 2027 EP (Resumen por Equipo y Cuadros por Gerencia)'
              : 'Hoja 6 · Plan 2027 EF (Resumen por Equipo y Plan Detallado)'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncEfFromGoogle}
            disabled={isSyncingEf}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingEf ? 'animate-spin' : ''}`} />
            <span>{isSyncingEf ? 'Leyendo Google Sheets...' : 'Sincronizar Hoja 2027 EF'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-lg p-3 text-xs flex items-center justify-between gap-3 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-blue-600 shrink-0" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-500 hover:text-slate-800 text-xs font-semibold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Legacy Cache Notice (records synced before merged-cell & row-number fix) */}
      {hasLegacyCachedRecords && (
        <div className="rounded-lg p-3 text-xs flex flex-wrap items-center justify-between gap-3 border bg-amber-50 border-amber-200 text-amber-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-medium">
              Tienes datos en caché de una sincronización anterior. Haz clic en{' '}
              <strong>Sincronizar Hoja 2027 EF</strong> para volver a leer todas las gerencias, celdas combinadas y el corte exacto de filas 1–122 vs 125+.
            </span>
          </div>
          <button
            type="button"
            onClick={handleSyncEfFromGoogle}
            disabled={isSyncingEf}
            className="px-3 py-1.5 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-md cursor-pointer shrink-0"
          >
            Re-sincronizar ahora
          </button>
        </div>
      )}

      {/* Empty State */}
      {scopedSourceRecords.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-base font-bold text-slate-900">
              Aún no se han cargado registros de &ldquo;PLAN DE TRABAJO 2027 EF&rdquo;
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Sincroniza directamente con la pestaña <strong>PLAN DE TRABAJO 2027 EF</strong> de
              Google Sheets para cargar los procesos y sus responsables asignados.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSyncEfFromGoogle}
              disabled={isSyncingEf}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingEf ? 'animate-spin' : ''}`} />
              <span>Sincronizar PLAN DE TRABAJO 2027 EF</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Procesos Plan 2027 {isEpMode ? 'EP' : 'EF'}
                </span>
                <ListChecks className="w-4 h-4 text-blue-600" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-black font-mono tabular-nums text-slate-900">
                  {formatThousands(kpiStats.totalProcesos)}
                </span>
                <span className="text-xs font-semibold text-slate-600 font-mono tabular-nums">
                  {kpiStats.gerenciasActivas} gerencias
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                Atendidos por <strong className="text-slate-800">{kpiStats.personasActivas}</strong>{' '}
                colaboradores asignados
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Horas Actividad (Total)
                </span>
                <Clock className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-black font-mono tabular-nums text-slate-900">
                  {formatHours(kpiStats.horasActividad)}
                  <span className="text-sm font-bold text-slate-500 ml-1">h</span>
                </span>
                <span className="text-xs font-semibold text-indigo-700 font-mono tabular-nums">
                  {formatThousands(kpiStats.pctAuto, 1)}% auto
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 font-mono tabular-nums">
                Automatizadas: <strong className="text-slate-800">{formatHours(kpiStats.horasAutomatizadas)} h</strong>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Horas Manuales (Total)
                </span>
                <Layers className="w-4 h-4 text-amber-600" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-black font-mono tabular-nums text-slate-900">
                  {formatHours(kpiStats.horasManuales)}
                  <span className="text-sm font-bold text-slate-500 ml-1">h</span>
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                Capacidad manual objetivo a automatizar en 2027
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Asignaciones Exclusivas
                </span>
                <Lock className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-black font-mono tabular-nums text-slate-900">
                  {formatThousands(kpiStats.nominaProcesos)}
                </span>
                <span className="text-xs font-semibold text-emerald-800">
                  Nómina → Daniel G.
                </span>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Filter className="w-4 h-4 text-blue-600" />
                <span>Filtros de Resumen y Plan de Entregas</span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpiar filtros</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {/* Filtro Persona Encargada */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`personaSelect-${mode}`}
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Persona Encargada
                </label>
                <select
                  id={`personaSelect-${mode}`}
                  value={selectedMemberId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedMemberId(val);
                    if (val !== 'ALL') {
                      const mem = allEffectiveMembers.find((m) => m.id === val);
                      if (mem) setSelectedTeam(mem.teamId);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">Todas las personas ({allEffectiveMembers.length})</option>
                  {TEAMS.map((t) => (
                    <optgroup key={t.id} label={t.title}>
                      {allEffectiveMembers
                        .filter((m) => m.teamId === t.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.role})
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Filtro Equipo */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`teamSelect-${mode}`}
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Equipo
                </label>
                <select
                  id={`teamSelect-${mode}`}
                  value={selectedTeam}
                  onChange={(e) => {
                    setSelectedTeam(e.target.value as 'ALL' | TeamId);
                    setSelectedMemberId('ALL');
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">Todos los equipos (3)</option>
                  {TEAMS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.leader}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro Gerencia */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`gerenciaSelect-${mode}`}
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Gerencia
                </label>
                <select
                  id={`gerenciaSelect-${mode}`}
                  value={selectedGerencia}
                  onChange={(e) => setSelectedGerencia(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">Todas las gerencias ({allGerencias.length})</option>
                  {allGerencias.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro Mes de Entrega */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`monthSelect-${mode}`}
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Mes de Entrega 2027
                </label>
                <select
                  id={`monthSelect-${mode}`}
                  value={selectedMonth}
                  onChange={(e) =>
                    setSelectedMonth(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                  }
                  className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">Todos los meses (Ene–Dic 2027)</option>
                  {MONTHS_2027.map((m) => (
                    <option key={m.index} value={m.index}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Buscador */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`searchInput-${mode}`}
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Buscar actividad / macro
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id={`searchInput-${mode}`}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Actividad, macro, responsable..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Resumen por Equipo de Actividades y Horas (with 2-level drill-down) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-blue-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Resumen por Equipo de Actividades y Horas
                  </h2>
                  <p className="text-xs text-slate-500">
                    Haz clic sobre un equipo para desplegar sus gerencias, y selecciona una gerencia para desglosar sus actividades
                  </p>
                </div>
              </div>
              {selectedMemberId !== 'ALL' && (
                <div className="text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1 rounded-md">
                  Filtrado por:{' '}
                  {allEffectiveMembers.find((m) => m.id === selectedMemberId)?.name}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-3 px-4">Equipo / Líder</th>
                    <th className="py-3 px-4">Gerencias Asignadas</th>
                    <th className="py-3 px-4 text-center">Integrantes</th>
                    <th className="py-3 px-4 text-right">Actividades / Proc.</th>
                    <th className="py-3 px-4 text-right">Hrs Actividad (Total)</th>
                    <th className="py-3 px-4 text-right">Hrs Automatizadas</th>
                    <th className="py-3 px-4 text-right">Hrs Manuales (Total)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamSummaries.map((team) => {
                    const isExpanded = Boolean(expandedTeams[team.id]);
                    return (
                      <React.Fragment key={team.id}>
                        <tr
                          onClick={() => toggleTeamExpand(team.id)}
                          className={`cursor-pointer transition-colors ${
                            isExpanded ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-blue-600 shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                              <span className={`w-2 h-2 rounded-full ${team.accentDotClass}`} />
                              <span>{team.leader}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 max-w-md">
                            <div className="font-medium text-slate-700">
                              {team.gerenciasSet.length > 0
                                ? team.gerenciasSet.join(' · ')
                                : 'Sin gerencias asignadas'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono tabular-nums font-semibold text-slate-700">
                            {team.activeMembersCount} / {team.totalMembers}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatThousands(team.procesosCount)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-800">
                            {formatHours(team.horasActividad)} h
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-blue-700 font-semibold">
                            {formatHours(team.horasAutomatizadas)} h
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-amber-800">
                            {formatHours(team.horasManuales)} h
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={7} className="p-0 border-b border-slate-200">
                              <div className="pl-8 pr-4 py-3 space-y-2">
                                {team.gerenciaBreakdown.length === 0 ? (
                                  <div className="text-xs text-slate-500 py-2">
                                    Sin actividades para los filtros seleccionados en este equipo.
                                  </div>
                                ) : (
                                  <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-slate-200 bg-slate-100/80 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                          <th className="py-2 px-3">Gerencia (clic para desglosar actividades)</th>
                                          <th className="py-2 px-3 text-center">Colaboradores</th>
                                          <th className="py-2 px-3 text-right">Actividades / Proc.</th>
                                          <th className="py-2 px-3 text-right">Hrs Actividad</th>
                                          <th className="py-2 px-3 text-right">Hrs Automatizadas</th>
                                          <th className="py-2 px-3 text-right">Hrs Manuales</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {team.gerenciaBreakdown.map((ger) => {
                                          const gerKey = `${team.id}:::${ger.gerencia}`;
                                          const isGerExpanded = Boolean(expandedGerencias[gerKey]);
                                          return (
                                            <React.Fragment key={ger.gerencia}>
                                              <tr
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  toggleGerenciaExpand(team.id, ger.gerencia);
                                                }}
                                                className={`cursor-pointer transition-colors ${
                                                  isGerExpanded
                                                    ? 'bg-indigo-50/70'
                                                    : 'hover:bg-slate-50'
                                                }`}
                                              >
                                                <td className="py-2.5 px-3 font-semibold text-slate-900">
                                                  <div className="flex items-center gap-2">
                                                    {isGerExpanded ? (
                                                      <ChevronDown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                                    ) : (
                                                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    )}
                                                    <span>{ger.gerencia}</span>
                                                  </div>
                                                </td>
                                                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-600">
                                                  {ger.activeMembersCount}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                                                  {formatThousands(ger.procesosCount)}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                                                  {formatHours(ger.horasActividad)} h
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700 font-semibold">
                                                  {formatHours(ger.horasAutomatizadas)} h
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-800">
                                                  {formatHours(ger.horasManuales)} h
                                                </td>
                                              </tr>

                                              {isGerExpanded && (
                                                <tr
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="bg-slate-50/90"
                                                >
                                                  <td colSpan={6} className="p-3 border-b border-slate-200">
                                                    <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
                                                      <table className="w-full text-left border-collapse text-[11px]">
                                                        <thead>
                                                          <tr className="border-b border-slate-200 bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                                            <th className="py-2 px-2.5 w-8">#</th>
                                                            <th className="py-2 px-2.5">Actividad / Proceso</th>
                                                            <th className="py-2 px-2.5">Proceso Macro</th>
                                                            <th className="py-2 px-2.5">Persona Encargada</th>
                                                            <th className="py-2 px-2.5">Mes Entrega</th>
                                                            <th className="py-2 px-2.5 text-right">Hrs Act.</th>
                                                            <th className="py-2 px-2.5 text-right">Hrs Auto</th>
                                                            <th className="py-2 px-2.5 text-right">Hrs Manual</th>
                                                          </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                          {ger.items.map((act, aIdx) => (
                                                            <tr key={act.id} className="hover:bg-slate-50">
                                                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-400">
                                                                {aIdx + 1}
                                                              </td>
                                                              <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                                                                {act.actividadProceso}
                                                              </td>
                                                              <td className="py-1.5 px-2.5 text-slate-600">
                                                                {act.procesoMacro}
                                                              </td>
                                                              <td className="py-1.5 px-2.5 text-slate-800 font-medium whitespace-nowrap">
                                                                <span>{act.memberName}</span>
                                                              </td>
                                                              <td className="py-1.5 px-2.5 text-blue-800 font-semibold whitespace-nowrap">
                                                                {act.deliveryMonthLabel}
                                                              </td>
                                                              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-800">
                                                                {formatHours(act.horasMensualesActividadTotal)}
                                                              </td>
                                                              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-blue-700">
                                                                {formatHours(act.horasMensualesAutomatizadasTotal)}
                                                              </td>
                                                              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-bold text-amber-800">
                                                                {formatHours(act.horasManualesTotal)}
                                                              </td>
                                                            </tr>
                                                          ))}
                                                        </tbody>
                                                      </table>
                                                    </div>
                                                  </td>
                                                </tr>
                                              )}
                                            </React.Fragment>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  <tr className="bg-slate-100/80 border-t-2 border-slate-200 font-bold text-slate-900">
                    <td className="py-3 px-4" colSpan={2}>
                      Total Consolidado ({selectedMemberId === 'ALL' ? 'Todos los colaboradores' : 'Persona seleccionada'})
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      {teamSummaries.reduce((a, b) => a + b.activeMembersCount, 0)} / {allEffectiveMembers.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatThousands(teamSummaries.reduce((a, b) => a + b.procesosCount, 0))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatHours(teamSummaries.reduce((a, b) => a + b.horasActividad, 0))} h
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-800">
                      {formatHours(teamSummaries.reduce((a, b) => a + b.horasAutomatizadas, 0))} h
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-900">
                      {formatHours(teamSummaries.reduce((a, b) => a + b.horasManuales, 0))} h
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Desglose por Persona Encargada (solo Hoja 6, click to filter) */}
            {!isEpMode && (
              <div className="border-t border-slate-200">
                <div className="px-5 py-3 bg-slate-50/60 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <UserCheck className="w-4 h-4 text-indigo-600" />
                    <span>
                      Carga por Persona (haz clic en una fila para filtrar el plan)
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {memberSummaries.length} colaboradores visibles
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 px-4">Persona Encargada</th>
                        <th className="py-2.5 px-4">Equipo</th>
                        <th className="py-2.5 px-4">Rol</th>
                        <th className="py-2.5 px-4 text-right">Procesos</th>
                        <th className="py-2.5 px-4 text-right">Hrs Actividad</th>
                        <th className="py-2.5 px-4 text-right">Hrs Manuales</th>
                        <th className="py-2.5 px-4">Gerencias Asignadas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {memberSummaries.map((m) => {
                        const isSelected = selectedMemberId === m.id;
                        return (
                          <tr
                            key={m.id}
                            onClick={() =>
                              setSelectedMemberId((prev) => (prev === m.id ? 'ALL' : m.id))
                            }
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span>{m.name}</span>
                                {m.isNominaExclusive && (
                                  <span
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800"
                                    title="Exclusivo para Nómina (confidencial)"
                                  >
                                    <Lock className="w-3 h-3" />
                                    Nómina ({m.nominaCount})
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                              {m.teamLeader}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                              {m.role}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                              {formatThousands(m.procesosCount)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                              {formatHours(m.horasActividad)} h
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-amber-800">
                              {formatHours(m.horasManuales)} h
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 text-[11px] max-w-xs truncate">
                              {m.gerencias.join(' · ') || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* Bottom Section:
              - Hoja 5 (EP): Hoja 4-style "AUTOMATIZACIÓN DE PROCESOS CONTABLES Y FINANCIEROS 2027" Gerencia Cards
              - Hoja 6 (EF): Full detailed table with editable Month & Person
          */}
          {isEpMode ? (
            <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 mb-1">
                    <ListChecks className="w-4 h-4" />
                    <span>¿Qué se hará? · Resumen Ejecutivo por Gerencia (Filas 1–122)</span>
                  </div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    AUTOMATIZACIÓN DE PROCESOS CONTABLES Y FINANCIEROS 2027
                  </h2>
                </div>

                {/* Buscador interno de cuadros */}
                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={cardSearchQuery}
                    onChange={(e) => setCardSearchQuery(e.target.value)}
                    placeholder="Buscar gerencia, macro o actividad..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
                  />
                </div>
              </div>

              {/* Filtros rápidos por gerencia */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCardGerencia('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                    selectedCardGerencia === 'ALL'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Todas las Gerencias ({gerenciaCardsData.length})
                </button>
                {gerenciaCardsData.map((g) => (
                  <button
                    key={g.gerencia}
                    type="button"
                    onClick={() =>
                      setSelectedCardGerencia(
                        selectedCardGerencia === g.gerencia ? 'ALL' : g.gerencia
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                      selectedCardGerencia === g.gerencia
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {g.numero}. {g.gerencia}
                  </button>
                ))}
              </div>

              {/* Grid de tarjetas por Gerencia */}
              <div
                className={`grid gap-4 ${
                  visibleGerenciaCards.length === 1
                    ? 'grid-cols-1'
                    : 'grid-cols-1 lg:grid-cols-2'
                }`}
              >
                {visibleGerenciaCards.map((g) => {
                  const isHighlighted = selectedCardGerencia === g.gerencia;
                  return (
                    <div
                      key={g.gerencia}
                      className={`rounded-xl border p-5 flex flex-col justify-between transition-all ${
                        isHighlighted
                          ? 'bg-blue-50/30 border-blue-400 ring-2 ring-blue-500/20 shadow-xs'
                          : 'bg-slate-50/60 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="space-y-4">
                        {/* Cabecera de Gerencia */}
                        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3">
                          <div className="flex items-start gap-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-black text-sm shrink-0 bg-blue-600 text-white">
                              {g.numero}
                            </div>
                            <div>
                              <h3 className="font-extrabold text-slate-900 text-sm leading-snug">
                                {g.gerencia}
                              </h3>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-slate-600">
                                <span className="font-bold text-slate-800 inline-flex items-center gap-1">
                                  <UserCheck className="w-3 h-3 text-blue-600" />
                                  {g.responsablesList.join(' / ')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono font-bold text-blue-700 tabular-nums">
                                  {g.procesosCount} procesos ({g.participacionPct}%)
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-slate-700">
                                  {formatHours(g.horasActividad)} h act ·{' '}
                                  <strong className="text-amber-800">
                                    {formatHours(g.horasManuales)} h manuales
                                  </strong>
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Lista de Procesos / Entregables agrupados por Proceso Macro */}
                        <ul className="space-y-2.5">
                          {g.entregables.map((ent) => (
                            <li key={ent.categoria} className="flex items-start gap-2.5 text-xs leading-relaxed">
                              <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-blue-600" />
                              <div className="text-slate-700">
                                <strong className="text-slate-900 font-bold">
                                  {ent.categoria}:
                                </strong>{' '}
                                <span>
                                  {ent.items.map((it, idx) => (
                                    <React.Fragment key={it.id}>
                                      {idx > 0 && ', '}
                                      <span>{it.actividadProceso}</span>
                                    </React.Fragment>
                                  ))}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Pie de tarjeta con colaboradores asignados */}
                      <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate">
                          <strong className="text-slate-700">Equipo asignado:</strong>{' '}
                          {g.miembrosAsignados.join(', ')}
                        </span>
                        {g.hasNomina && (
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold shrink-0">
                            <Lock className="w-3 h-3" />
                            Confidencial
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {visibleGerenciaCards.length === 0 && (
                <div className="text-center py-10 text-slate-500 text-sm">
                  No se encontraron coincidencias para &ldquo;{cardSearchQuery}&rdquo;.
                </div>
              )}
            </section>
          ) : (
            /* Section 2 (Hoja 6 EF): Catálogo Detallado de Procesos Asignados */
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Plan Detallado de Entregas 2027 EF ({formatThousands(filteredItems.length)} procesos)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Incluye persona encargada (columna RESPONSABLE DALI) y detalle completo de la hoja EF
                    </p>
                  </div>
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                  <p className="font-semibold text-slate-700">
                    No hay procesos que coincidan con los filtros seleccionados.
                  </p>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="text-blue-700 font-semibold hover:underline cursor-pointer"
                  >
                    Restablecer filtros
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[680px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-20 bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-3">#</th>
                        <th className="py-3 px-3 min-w-[125px]">FECHA INICIO PLAN</th>
                        <th className="py-3 px-3 min-w-[125px]">FECHA FIN PLAN</th>
                        <th className="py-3 px-3 min-w-[230px]">Persona Encargada</th>
                        <th className="py-3 px-3 min-w-[190px]">Equipo</th>
                        <th className="py-3 px-3 min-w-[180px]">GERENCIA</th>
                        <th className="py-3 px-3 min-w-[160px]">ÁREA / SUBÁREA</th>
                        <th className="py-3 px-3 min-w-[120px]">TIPO DE PROCESO</th>
                        <th className="py-3 px-3 min-w-[180px]">PROCESO MACRO</th>
                        <th className="py-3 px-3 min-w-[240px]">ACTIVIDAD / PROCESO</th>
                        <th className="py-3 px-3 min-w-[110px]">FRECUENCIA</th>
                        <th className="py-3 px-3 min-w-[140px]">PUESTO</th>
                        <th className="py-3 px-3 min-w-[170px]">REPONSABLE FUNCIONAL</th>
                        <th className="py-3 px-3 text-center">¿DIGITALIZADO?</th>
                        <th className="py-3 px-3 text-center">¿ES AUTOMATIZABLE?</th>
                        <th className="py-3 px-3 min-w-[130px]">HERRAMIENTA</th>
                        <th className="py-3 px-3 text-right">% AUTO</th>
                        <th className="py-3 px-3 text-right">Hrs Actividad (Tot)</th>
                        <th className="py-3 px-3 text-right">Hrs Auto (Tot)</th>
                        <th className="py-3 px-3 text-right">Hrs Manuales (Tot)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredItems.map((item, idx) => {
                        const eligibleTeamMembers = allEffectiveMembers.filter(
                          (m) => m.teamId === item.teamId
                        );
                        const assignedMemberObj = item.memberId
                          ? allEffectiveMembers.find((m) => m.id === item.memberId)
                          : undefined;
                        const selectOptions =
                          assignedMemberObj &&
                          !eligibleTeamMembers.some((m) => m.id === assignedMemberObj.id)
                            ? [assignedMemberObj, ...eligibleTeamMembers]
                            : eligibleTeamMembers;
                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {item.fechaInicioPlan || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {item.fechaFinPlan || '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                aria-label={`Persona encargada para ${item.actividadProceso}`}
                                value={item.memberId}
                                onChange={(e) =>
                                  handleOverrideMember(item, e.target.value)
                                }
                                className="w-full px-2 py-1 text-xs font-semibold bg-white text-slate-900 border border-slate-200 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
                              >
                                <option value=""></option>
                                {selectOptions.map((tm) => (
                                  <option key={tm.id} value={tm.id}>
                                    {tm.name} ({tm.role})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                              {item.teamLeader}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {item.gerencia}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{item.areaSubArea}</td>
                            <td className="py-2.5 px-3 text-slate-600">{item.tipoProceso}</td>
                            <td className="py-2.5 px-3 text-slate-700 font-medium">
                              {item.procesoMacro}
                            </td>
                            <td className="py-2.5 px-3 text-slate-900 font-semibold">
                              {item.actividadProceso}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{item.frecuencia}</td>
                            <td className="py-2.5 px-3 text-slate-600">{item.puesto}</td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {item.responsableFuncional}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">
                              <span
                                className={
                                  item.digitalizado === 'Sí' ? 'text-blue-700' : 'text-slate-500'
                                }
                              >
                                {item.digitalizado}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">
                              <span
                                className={
                                  item.esAutomatizable === 'Sí'
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                                }
                              >
                                {item.esAutomatizable}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{item.herramienta}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                              {formatThousands(item.porcentajeAutomatizado, 1)}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatHours(item.horasMensualesActividadTotal)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700 font-semibold">
                              {formatHours(item.horasMensualesAutomatizadasTotal)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-800">
                              {formatHours(item.horasManualesTotal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
