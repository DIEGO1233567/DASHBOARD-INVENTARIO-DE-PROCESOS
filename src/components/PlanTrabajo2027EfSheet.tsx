import React, { useMemo, useRef, useState } from 'react';
import ExcelJS from 'exceljs';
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
  ShieldAlert,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { Plan2027EfRecord } from '../types/sheets';
import { formatHours, formatThousands } from '../utils/sheetsParser';
import {
  DEFAULT_SPREADSHEET_ID,
  fetchPlan2027EfData,
  GoogleApiDisabledError,
  parsePlan2027EfExcelBuffer,
  requestGoogleAccessToken,
} from '../services/googleDriveService';

interface PlanTrabajo2027EfSheetProps {
  records: Plan2027EfRecord[];
  onUpdateRecords: (next: Plan2027EfRecord[]) => void;
  spreadsheetId?: string;
}

type TeamId = 'alexis' | 'zyanya' | 'diego';
type MemberRole = 'Becario' | 'Especialista';

interface TeamMemberConfig {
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
    title: 'Equipo Alexis Ramírez Sánchez',
    gerenciasLabel: 'Activo fijo y servicios · Control de Ingresos · Control de Ingresos Operación',
    accentDotClass: 'bg-sky-600',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  {
    id: 'zyanya',
    leader: 'Zyanya Daniela Velasco Ramírez',
    title: 'Equipo Zyanya Daniela Velasco Ramírez',
    gerenciasLabel:
      'Sbb, Importadoras y Extranjeras LPC · Consolidación Información Financiera · Consolidación Operaciones',
    accentDotClass: 'bg-violet-600',
    badgeClass: 'bg-violet-50 text-violet-900 border-violet-200',
  },
  {
    id: 'diego',
    leader: 'Diego Armando Martínez Patiño',
    title: 'Equipo Diego Armando Martínez Patiño',
    gerenciasLabel: 'CE - Gestión de Proveedores · Cuentas por Pagar · Nómina (Exclusivo Daniel)',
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
    targetRangeLabel: '1–2 proc/mes',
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

const OVERRIDES_STORAGE_KEY = 'liverpool_plan_2027_ef_overrides_v1';

interface ManualOverride {
  memberId?: string;
  deliveryMonth?: number;
}

interface AssignedProcessItem extends Plan2027EfRecord {
  teamId: TeamId;
  teamLeader: string;
  teamTitle: string;
  memberId: string;
  memberName: string;
  memberRole: MemberRole;
  isNominaConfidential: boolean;
  deliveryMonth: number; // 1..12
  deliveryMonthLabel: string;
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

function resolveTeamForRecord(rec: Plan2027EfRecord): TeamId {
  const g = stripAccentsUpper(rec.gerencia);
  const a = stripAccentsUpper(rec.areaSubArea);
  const resp = stripAccentsUpper(rec.responsableDali);

  // Equipo Diego Armando Martínez Patiño: CE - Gestión de Proveedores, Cuentas por Pagar, Nomina
  if (
    g.includes('NOMINA') ||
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

  // Equipo Zyanya Daniela Velasco Ramírez: Sbb, Importadoras y Extranjeras LPC, Consolidación Info Fin, Consolidación Oper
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

  // Equipo Alexis Ramírez Sánchez: Activo fijo y servicios, Control de Ingresos, Control de Ingresos Operacion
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

  // Secondary check on Area/Subarea
  if (a.includes('NOMINA') || a.includes('CXP') || a.includes('PROVEEDOR')) return 'diego';
  if (a.includes('CONSOLID') || a.includes('IMPORTADOR') || a.includes('SBB')) return 'zyanya';
  if (a.includes('ACTIVO FIJO') || a.includes('INGRESO')) return 'alexis';

  // Fallback by RESPONSABLE DALI
  if (resp.includes('DIEGO')) return 'diego';
  if (resp.includes('ZYANYA') || resp.includes('ZYAN')) return 'zyanya';
  if (resp.includes('ALEXIS')) return 'alexis';

  return 'alexis';
}

function getEffortHours(rec: Plan2027EfRecord): number {
  if (rec.horasManualesTotal > 0) return rec.horasManualesTotal;
  if (rec.horasMensualesActividadTotal > 0) return rec.horasMensualesActividadTotal;
  return 0;
}

/**
 * Distributes processes within each team equitably by process count first and effort hours second,
 * strictly enforcing:
 * - Nómina -> Daniel García Velázquez ONLY
 * - Becarios -> 1 process/month (yearly target cap 12, overflow only if total team volume demands it)
 * - Especialistas -> 1–2 processes/month adjusted by monthly hours
 */
function buildWorkPlanDistribution(
  records: Plan2027EfRecord[],
  overrides: Record<string, ManualOverride>
): AssignedProcessItem[] {
  if (!records || records.length === 0) return [];

  const memberById = new Map<string, TeamMemberConfig>();
  TEAM_MEMBERS.forEach((m) => memberById.set(m.id, m));

  const teamById = new Map<TeamId, TeamConfig>();
  TEAMS.forEach((t) => teamById.set(t.id, t));

  const danielMember = TEAM_MEMBERS.find((m) => m.isNominaExclusive)!;

  // Group records by team
  const recordsByTeam: Record<TeamId, Plan2027EfRecord[]> = {
    alexis: [],
    zyanya: [],
    diego: [],
  };

  records.forEach((rec) => {
    const teamId = resolveTeamForRecord(rec);
    recordsByTeam[teamId].push(rec);
  });

  // Track assigned records per member
  const memberBuckets = new Map<string, { rec: Plan2027EfRecord; effort: number; isNomina: boolean }[]>();
  TEAM_MEMBERS.forEach((m) => memberBuckets.set(m.id, []));

  const memberStats = new Map<string, { count: number; hours: number }>();
  TEAM_MEMBERS.forEach((m) => memberStats.set(m.id, { count: 0, hours: 0 }));

  const recordToAssignedMember = new Map<string, TeamMemberConfig>();

  (['alexis', 'zyanya', 'diego'] as TeamId[]).forEach((teamId) => {
    const teamRecords = recordsByTeam[teamId];
    const teamMembers = TEAM_MEMBERS.filter((m) => m.teamId === teamId);

    // 1. Separate confidential Nómina processes (strictly assigned to Daniel García Velázquez)
    const nominaList: Plan2027EfRecord[] = [];
    const generalList: Plan2027EfRecord[] = [];

    teamRecords.forEach((rec) => {
      if (isNominaRecord(rec)) {
        nominaList.push(rec);
      } else {
        generalList.push(rec);
      }
    });

    // Assign all Nómina items first to Daniel so his baseline count & hours are respected
    nominaList
      .slice()
      .sort((a, b) => getEffortHours(b) - getEffortHours(a))
      .forEach((rec) => {
        const effort = getEffortHours(rec);
        memberBuckets.get(danielMember.id)!.push({ rec, effort, isNomina: true });
        const st = memberStats.get(danielMember.id)!;
        st.count += 1;
        st.hours += effort;
        recordToAssignedMember.set(rec.id, danielMember);
      });

    // 2. Apply any non-Nómina manual member overrides first so counts stay balanced around them
    const remainingGeneral: Plan2027EfRecord[] = [];
    generalList.forEach((rec) => {
      const ov = overrides[rec.id];
      if (ov?.memberId) {
        const chosen = memberById.get(ov.memberId);
        if (chosen && chosen.teamId === teamId) {
          const effort = getEffortHours(rec);
          memberBuckets.get(chosen.id)!.push({ rec, effort, isNomina: false });
          const st = memberStats.get(chosen.id)!;
          st.count += 1;
          st.hours += effort;
          recordToAssignedMember.set(rec.id, chosen);
          return;
        }
      }
      remainingGeneral.push(rec);
    });

    // 3. Distribute remaining processes sorted descending by hours -> LPT balancing by (count, hours)
    remainingGeneral
      .slice()
      .sort((a, b) => {
        const diff = getEffortHours(b) - getEffortHours(a);
        if (Math.abs(diff) > 0.01) return diff;
        return b.horasMensualesActividadTotal - a.horasMensualesActividadTotal;
      })
      .forEach((rec) => {
        const effort = getEffortHours(rec);

        // Yearly target cap: 12 for Becarios (1/month), 24 for Especialistas (1-2/month)
        let candidates = teamMembers.filter((m) => {
          const st = memberStats.get(m.id)!;
          return st.count < m.maxPerMonth * 12;
        });

        // If every member reached 12 or 24/yr, keep becarios <= 12 first if specialists can still take more; else open to all
        if (candidates.length === 0) {
          const specialists = teamMembers.filter((m) => m.role === 'Especialista');
          candidates = specialists.length > 0 ? specialists : teamMembers;
        }

        // Pick member with smallest count first; tie-breaker: smallest total hours
        candidates.sort((a, b) => {
          const sa = memberStats.get(a.id)!;
          const sb = memberStats.get(b.id)!;
          if (sa.count !== sb.count) return sa.count - sb.count;
          if (Math.abs(sa.hours - sb.hours) > 0.01) return sa.hours - sb.hours;
          // Slight tie-breaker: especialistas vs becarios order preserved
          return 0;
        });

        const chosen = candidates[0];
        memberBuckets.get(chosen.id)!.push({ rec, effort, isNomina: false });
        const st = memberStats.get(chosen.id)!;
        st.count += 1;
        st.hours += effort;
        recordToAssignedMember.set(rec.id, chosen);
      });
  });

  // 4. Schedule delivery months (Ene..Dic 2027) per collaborator
  const result: AssignedProcessItem[] = [];

  TEAM_MEMBERS.forEach((member) => {
    const items = memberBuckets.get(member.id) || [];
    if (items.length === 0) return;

    const monthCounts = new Array(12).fill(0);
    const monthHours = new Array(12).fill(0);
    const assignedMonthByRecId = new Map<string, number>();

    // First lock any manual delivery month overrides
    const unscheduled: { rec: Plan2027EfRecord; effort: number; isNomina: boolean }[] = [];
    items.forEach((item) => {
      const ov = overrides[item.rec.id];
      if (ov?.deliveryMonth && ov.deliveryMonth >= 1 && ov.deliveryMonth <= 12) {
        assignedMonthByRecId.set(item.rec.id, ov.deliveryMonth);
        monthCounts[ov.deliveryMonth - 1] += 1;
        monthHours[ov.deliveryMonth - 1] += item.effort;
      } else {
        unscheduled.push(item);
      }
    });

    // Sort unscheduled items descending by effort hours
    unscheduled.sort((a, b) => b.effort - a.effort);

    if (member.role === 'Becario') {
      // Becario: strictly 1 process per month across Ene..Dic 2027 (if <=12, fills empty months sequentially/balanced)
      unscheduled.forEach((item) => {
        // Find months with 0 tasks first (starting from Jan -> Dec), or lowest count + lowest hours
        let bestIdx = 0;
        let foundEmpty = false;
        for (let m = 0; m < 12; m++) {
          if (monthCounts[m] === 0) {
            bestIdx = m;
            foundEmpty = true;
            break;
          }
        }
        if (!foundEmpty) {
          for (let m = 1; m < 12; m++) {
            if (
              monthCounts[m] < monthCounts[bestIdx] ||
              (monthCounts[m] === monthCounts[bestIdx] && monthHours[m] < monthHours[bestIdx])
            ) {
              bestIdx = m;
            }
          }
        }
        monthCounts[bestIdx] += 1;
        monthHours[bestIdx] += item.effort;
        assignedMonthByRecId.set(item.rec.id, bestIdx + 1);
      });
    } else {
      // Especialista: between 1 and 2 processes/month, adjusted to hours so heavy tasks never stack
      // Pass 1: Ensure every empty month (count === 0) receives 1 of the heavier processes first
      const remainingSecondPass: { rec: Plan2027EfRecord; effort: number; isNomina: boolean }[] = [];
      unscheduled.forEach((item) => {
        let emptyIdx = -1;
        for (let m = 0; m < 12; m++) {
          if (monthCounts[m] === 0) {
            emptyIdx = m;
            break;
          }
        }
        if (emptyIdx !== -1) {
          monthCounts[emptyIdx] += 1;
          monthHours[emptyIdx] += item.effort;
          assignedMonthByRecId.set(item.rec.id, emptyIdx + 1);
        } else {
          remainingSecondPass.push(item);
        }
      });

      // Pass 2: Place lighter processes into months with count < 2 choosing the lowest total monthly hours first
      remainingSecondPass.forEach((item) => {
        let candidateIndices = [];
        for (let m = 0; m < 12; m++) {
          if (monthCounts[m] < 2) candidateIndices.push(m);
        }
        if (candidateIndices.length === 0) {
          candidateIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
        }

        candidateIndices.sort((a, b) => {
          if (monthCounts[a] !== monthCounts[b]) return monthCounts[a] - monthCounts[b];
          if (Math.abs(monthHours[a] - monthHours[b]) > 0.01) return monthHours[a] - monthHours[b];
          return b - a; // Prefer later months on exact tie so heavy early months stay balanced
        });

        const bestIdx = candidateIndices[0];
        monthCounts[bestIdx] += 1;
        monthHours[bestIdx] += item.effort;
        assignedMonthByRecId.set(item.rec.id, bestIdx + 1);
      });
    }

    const team = teamById.get(member.teamId)!;
    items.forEach((item) => {
      const mNum = assignedMonthByRecId.get(item.rec.id) || 1;
      const mMeta = MONTHS_2027.find((x) => x.index === mNum) || MONTHS_2027[0];
      result.push({
        ...item.rec,
        teamId: member.teamId,
        teamLeader: team.leader,
        teamTitle: team.title,
        memberId: member.id,
        memberName: member.name,
        memberRole: member.role,
        isNominaConfidential: item.isNomina,
        deliveryMonth: mNum,
        deliveryMonthLabel: mMeta.label,
        effortHours: item.effort,
      });
    });
  });

  // Sort final list chronologically by month, then team, then member, then hours desc
  result.sort((a, b) => {
    if (a.deliveryMonth !== b.deliveryMonth) return a.deliveryMonth - b.deliveryMonth;
    if (a.teamId !== b.teamId) return a.teamId.localeCompare(b.teamId);
    if (a.memberName !== b.memberName) return a.memberName.localeCompare(b.memberName, 'es');
    return b.effortHours - a.effortHours;
  });

  return result;
}

export const PlanTrabajo2027EfSheet: React.FC<PlanTrabajo2027EfSheetProps> = ({
  records,
  onUpdateRecords,
  spreadsheetId,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedTeam, setSelectedTeam] = useState<'ALL' | TeamId>('ALL');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('ALL');
  const [selectedGerencia, setSelectedGerencia] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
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
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [overrides, setOverrides] = useState<Record<string, ManualOverride>>(() => {
    try {
      const saved = localStorage.getItem(OVERRIDES_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  const persistOverrides = (next: Record<string, ManualOverride>) => {
    setOverrides(next);
    try {
      localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleOverrideMember = (item: AssignedProcessItem, newMemberId: string) => {
    // Enforce confidentiality rule: Nómina can ONLY be assigned to Daniel García Velázquez
    if (item.isNominaConfidential) {
      return;
    }
    const next = {
      ...overrides,
      [item.id]: {
        ...overrides[item.id],
        memberId: newMemberId,
      },
    };
    persistOverrides(next);
  };

  const handleOverrideMonth = (item: AssignedProcessItem, newMonth: number) => {
    const next = {
      ...overrides,
      [item.id]: {
        ...overrides[item.id],
        deliveryMonth: newMonth,
      },
    };
    persistOverrides(next);
  };

  const handleResetOverrides = () => {
    persistOverrides({});
    setFeedback({
      type: 'info',
      text: 'Se restableció la distribución equitativa automática y la programación mensual 2027.',
    });
    setTimeout(() => setFeedback(null), 4000);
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
            spreadsheetId || DEFAULT_SPREADSHEET_ID
          );
          if (efRows.length === 0) {
            throw new Error(
              'La pestaña "PLAN DE TRABAJO 2027 EF" no contiene filas válidas con las columnas esperadas.'
            );
          }
          onUpdateRecords(efRows);
          setFeedback({
            type: 'success',
            text: `Sincronización exitosa: ${efRows.length} procesos importados desde "PLAN DE TRABAJO 2027 EF".`,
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

  const handleLocalExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parsePlan2027EfExcelBuffer(buffer);
      if (parsed.length === 0) {
        setFeedback({
          type: 'error',
          text: 'No se detectaron filas válidas de "PLAN DE TRABAJO 2027 EF" en el archivo seleccionado.',
        });
        return;
      }
      onUpdateRecords(parsed);
      setFeedback({
        type: 'success',
        text: `Archivo cargado: ${parsed.length} procesos importados desde "${file.name}".`,
      });
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: `Error leyendo archivo Excel: ${err?.message || 'Formato inválido.'}`,
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Full distributed plan (before UI filters)
  const assignedItems = useMemo(
    () => buildWorkPlanDistribution(records, overrides),
    [records, overrides]
  );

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
      const teamMembers = TEAM_MEMBERS.filter((m) => m.teamId === team.id);
      const activeMembersCount = new Set(teamItems.map((i) => i.memberId)).size;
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
        .sort(([a], [b]) => a.localeCompare(b, 'es'))
        .map(([gerencia, items]) => {
          const sortedItems = items.slice().sort((a, b) => {
            if (a.deliveryMonth !== b.deliveryMonth) return a.deliveryMonth - b.deliveryMonth;
            return b.effortHours - a.effortHours;
          });
          return {
            gerencia,
            items: sortedItems,
            procesosCount: sortedItems.length,
            activeMembersCount: new Set(sortedItems.map((i) => i.memberId)).size,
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
  }, [assignedItems, selectedMemberId, selectedGerencia, selectedMonth]);

  // Summary by Persona Encargada
  const memberSummaries = useMemo(() => {
    return TEAM_MEMBERS.filter((m) => selectedTeam === 'ALL' || m.teamId === selectedTeam).map(
      (member) => {
        const items = assignedItems.filter((i) => {
          if (i.memberId !== member.id) return false;
          if (selectedGerencia !== 'ALL' && i.gerencia !== selectedGerencia) return false;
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
  }, [assignedItems, selectedTeam, selectedGerencia]);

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
    const personasActivas = new Set(filteredItems.map((r) => r.memberId)).size;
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

  const handleExportXlsx = async () => {
    if (assignedItems.length === 0) return;
    setIsExporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Tablero Inventario de Procesos · Plan 2027 EF';

      // Hoja 1: Resumen por Equipo y Persona Encargada
      const wsResumen = workbook.addWorksheet('Resumen Equipos y Personas', {
        views: [{ showGridLines: true }],
      });
      wsResumen.columns = [
        { width: 32 },
        { width: 32 },
        { width: 20 },
        { width: 16 },
        { width: 20 },
        { width: 20 },
        { width: 20 },
        { width: 14 },
        { width: 42 },
      ];

      wsResumen.mergeCells('A1:I1');
      const rTitle = wsResumen.getCell('A1');
      rTitle.value = 'PLAN DE TRABAJO 2027 EF · RESUMEN POR EQUIPO Y PERSONA ENCARGADA';
      rTitle.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
      rTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
      rTitle.alignment = { horizontal: 'center', vertical: 'middle' };
      wsResumen.getRow(1).height = 30;

      const teamHeaders = [
        'Equipo / Líder',
        'Gerencias Asignadas',
        'Colaboradores',
        'Procesos',
        'Hrs Actividad Total',
        'Hrs Automatizadas',
        'Hrs Manuales Total',
        'FTE Manual',
        'Cobertura',
      ];
      teamHeaders.forEach((h, idx) => {
        const cell = wsResumen.getCell(3, idx + 1);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
        cell.alignment = { horizontal: idx >= 2 && idx <= 7 ? 'center' : 'left', vertical: 'middle' };
      });
      wsResumen.getRow(3).height = 24;

      teamSummaries.forEach((t, i) => {
        const r = 4 + i;
        wsResumen.getCell(r, 1).value = t.leader;
        wsResumen.getCell(r, 2).value = t.gerenciasLabel;
        wsResumen.getCell(r, 3).value = t.totalMembers;
        wsResumen.getCell(r, 4).value = t.procesosCount;
        wsResumen.getCell(r, 5).value = Number(t.horasActividad.toFixed(1));
        wsResumen.getCell(r, 6).value = Number(t.horasAutomatizadas.toFixed(1));
        wsResumen.getCell(r, 7).value = Number(t.horasManuales.toFixed(1));
        wsResumen.getCell(r, 8).value = Number(t.fteManual.toFixed(2));
        wsResumen.getCell(r, 9).value = t.gerenciasSet.join(', ');
      });

      // Tabla de Personas Encargadas
      const pHeaderRow = 9;
      const personHeaders = [
        'Persona Encargada',
        'Equipo',
        'Rol / Meta Mensual',
        'Procesos Asignados',
        'Hrs Actividad Total',
        'Hrs Manuales Total',
        'Meses Activos',
        'Máx Proc/Mes',
        'Gerencias Asignadas',
      ];
      personHeaders.forEach((h, idx) => {
        const cell = wsResumen.getCell(pHeaderRow, idx + 1);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
        cell.alignment = { horizontal: idx >= 3 && idx <= 7 ? 'center' : 'left', vertical: 'middle' };
      });
      wsResumen.getRow(pHeaderRow).height = 24;

      memberSummaries.forEach((m, i) => {
        const r = pHeaderRow + 1 + i;
        wsResumen.getCell(r, 1).value = m.name;
        wsResumen.getCell(r, 2).value = m.teamLeader;
        wsResumen.getCell(r, 3).value = m.targetRangeLabel;
        wsResumen.getCell(r, 4).value = m.procesosCount;
        wsResumen.getCell(r, 5).value = Number(m.horasActividad.toFixed(1));
        wsResumen.getCell(r, 6).value = Number(m.horasManuales.toFixed(1));
        wsResumen.getCell(r, 7).value = m.activeMonths;
        wsResumen.getCell(r, 8).value = m.maxInMonth;
        wsResumen.getCell(r, 9).value = m.gerencias.join(', ');
      });

      // Hoja 2: Calendario Mensual 2027 (Procesos por Mes)
      const wsCal = workbook.addWorksheet('Calendario 2027', {
        views: [{ showGridLines: true }],
      });
      wsCal.columns = [
        { width: 32 },
        { width: 26 },
        { width: 18 },
        ...MONTHS_2027.map(() => ({ width: 13 })),
        { width: 14 },
      ];
      const calHeaders = [
        'Persona Encargada',
        'Equipo',
        'Rol',
        ...MONTHS_2027.map((m) => `${m.short} 2027`),
        'Total Proc.',
      ];
      calHeaders.forEach((h, idx) => {
        const cell = wsCal.getCell(1, idx + 1);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
        cell.alignment = { horizontal: idx >= 3 ? 'center' : 'left', vertical: 'middle' };
      });
      wsCal.getRow(1).height = 24;

      memberSummaries.forEach((m, i) => {
        const r = 2 + i;
        wsCal.getCell(r, 1).value = m.name;
        wsCal.getCell(r, 2).value = m.teamLeader;
        wsCal.getCell(r, 3).value = m.role;
        m.monthCounts.forEach((cnt, mIdx) => {
          const c = wsCal.getCell(r, 4 + mIdx);
          c.value = cnt;
          c.alignment = { horizontal: 'center' };
        });
        const totC = wsCal.getCell(r, 16);
        totC.value = m.procesosCount;
        totC.font = { bold: true };
        totC.alignment = { horizontal: 'center' };
      });

      // Hoja 3: Detalle Completo (Plan de Trabajo 2027 EF)
      const wsDet = workbook.addWorksheet('Plan de Trabajo 2027 EF', {
        views: [{ showGridLines: true }],
      });
      const detHeaders = [
        'Mes de Entrega 2027',
        'Equipo Líder',
        'Persona Encargada',
        'Rol',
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
      wsDet.columns = detHeaders.map((_, idx) => ({
        width: idx === 8 || idx === 7 ? 36 : idx <= 2 ? 26 : 18,
      }));
      detHeaders.forEach((h, idx) => {
        const cell = wsDet.getCell(1, idx + 1);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
      });
      wsDet.getRow(1).height = 24;

      filteredItems.forEach((it, idx) => {
        const r = 2 + idx;
        const vals = [
          it.deliveryMonthLabel,
          it.teamLeader,
          it.memberName,
          it.memberRole,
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
          wsDet.getCell(r, cIdx + 1).value = v;
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Plan_Trabajo_2027_EF_${
        selectedMemberId !== 'ALL'
          ? selectedMemberId
          : selectedTeam !== 'ALL'
          ? selectedTeam
          : 'Consolidado'
      }.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error exportando Plan 2027 EF:', err);
      setFeedback({ type: 'error', text: 'No se pudo generar el archivo Excel.' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Source Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
            <span>Origen: Pestaña &ldquo;PLAN DE TRABAJO 2027 EF&rdquo;</span>
            <span aria-hidden="true">·</span>
            <span>Distribución equitativa por equipo y entrega mensual 2027</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-800 font-semibold">
              Nómina confidencial exclusiva de Daniel García Velázquez
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Hoja 5 · Plan de Trabajo 2027 EF (Distribución por Equipos)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSyncEfFromGoogle}
            disabled={isSyncingEf}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingEf ? 'animate-spin' : ''}`} />
            <span>{isSyncingEf ? 'Leyendo Google Sheets...' : 'Sincronizar Hoja 2027 EF'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleLocalExcelUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-600" />
            <span>Cargar .xlsx local</span>
          </button>

          {Object.keys(overrides).length > 0 && (
            <button
              type="button"
              onClick={handleResetOverrides}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer auto-asignación</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={isExporting || assignedItems.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>{isExporting ? 'Exportando...' : 'Exportar Plan 2027 EF (.xlsx)'}</span>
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

      {/* Empty State when PLAN DE TRABAJO 2027 EF hasn't been synced yet */}
      {records.length === 0 ? (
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
              Google Sheets o sube un libro <strong>.xlsx</strong> que contenga esa pestaña para
              distribuir automáticamente los procesos entre los 3 equipos, calcular sus horas y
              programar el mes de entrega 2027.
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
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Subir Excel (.xlsx)</span>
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
                  Procesos Plan 2027 EF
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
                <span className="text-xs font-semibold text-amber-800 font-mono tabular-nums">
                  {formatThousands(kpiStats.fteManual, 1)} FTE
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                Capacidad manual objetivo a automatizar en 2027
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Control Confidencial Nómina
                </span>
                <Lock className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-black font-mono tabular-nums text-slate-900">
                  {formatThousands(kpiStats.nominaProcesos)}
                </span>
                <span className="text-xs font-semibold text-emerald-800">
                  100% Daniel García V.
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                Becarios: 1 proc/mes · Especialistas: 1–2 proc/mes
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
                  htmlFor="efPersonaSelect"
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Persona Encargada
                </label>
                <select
                  id="efPersonaSelect"
                  value={selectedMemberId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedMemberId(val);
                    if (val !== 'ALL') {
                      const mem = TEAM_MEMBERS.find((m) => m.id === val);
                      if (mem) setSelectedTeam(mem.teamId);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">Todas las personas ({TEAM_MEMBERS.length})</option>
                  {TEAMS.map((t) => (
                    <optgroup key={t.id} label={t.title}>
                      {TEAM_MEMBERS.filter((m) => m.teamId === t.id).map((m) => (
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
                  htmlFor="efTeamSelect"
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Equipo
                </label>
                <select
                  id="efTeamSelect"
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
                  htmlFor="efGerenciaSelect"
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Gerencia
                </label>
                <select
                  id="efGerenciaSelect"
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
                  htmlFor="efMonthSelect"
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Mes de Entrega 2027
                </label>
                <select
                  id="efMonthSelect"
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
                  htmlFor="efSearchInput"
                  className="text-[11px] font-bold text-slate-600 uppercase tracking-wide"
                >
                  Buscar actividad / macro
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="efSearchInput"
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

          {/* Section 1: Resumen por Equipo de Actividades y Horas */}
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
                  {TEAM_MEMBERS.find((m) => m.id === selectedMemberId)?.name}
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
                            <div className="font-medium text-slate-700">{team.gerenciasLabel}</div>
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
                                                                <span className="inline-flex items-center gap-1">
                                                                  {act.isNominaConfidential && (
                                                                    <Lock className="w-3 h-3 text-emerald-700 shrink-0" />
                                                                  )}
                                                                  {act.memberName}
                                                                </span>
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
                      {teamSummaries.reduce((a, b) => a + b.activeMembersCount, 0)} / {TEAM_MEMBERS.length}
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

            {/* Desglose por Persona Encargada (click to filter) */}
            <div className="border-t border-slate-200">
              <div className="px-5 py-3 bg-slate-50/60 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  <span>
                    Carga Equitativa por Persona Encargada (haz clic en una fila para filtrar el plan)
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
                      <th className="py-2.5 px-4">Rol y Meta</th>
                      <th className="py-2.5 px-4 text-right">Procesos</th>
                      <th className="py-2.5 px-4 text-center">Máx / Mes</th>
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
                            {m.role} · {m.role === 'Becario' ? '1 proc/mes' : '1–2 proc/mes'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatThousands(m.procesosCount)}
                          </td>
                          <td className="py-2.5 px-4 text-center font-mono tabular-nums font-semibold">
                            <span
                              className={
                                (m.role === 'Becario' && m.maxInMonth > 1) ||
                                (m.role === 'Especialista' && m.maxInMonth > 2)
                                  ? 'text-amber-700 font-bold'
                                  : 'text-emerald-700 font-bold'
                              }
                            >
                              {m.maxInMonth}
                            </span>
                            <span className="text-slate-400"> / {m.maxPerMonth}</span>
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
          </section>

          {/* Section 2: Catálogo Detallado de Procesos Asignados (16 columnas + Mes de Entrega + Responsable) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-4 h-4 text-blue-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Plan Detallado de Entregas 2027 EF ({formatThousands(filteredItems.length)} procesos)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Incluye mes de entrega 2027, persona encargada (editable respetando confidencialidad de Nómina) y todas las columnas de la hoja EF
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 font-medium">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-700" />
                <span>Nómina bloqueada exclusivamente a Daniel García Velázquez</span>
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
                      <th className="py-3 px-3 min-w-[140px]">Mes Entrega 2027</th>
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
                      const eligibleTeamMembers = TEAM_MEMBERS.filter(
                        (m) => m.teamId === item.teamId
                      );
                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50 ${
                            item.isNominaConfidential ? 'bg-emerald-50/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              aria-label={`Mes de entrega para ${item.actividadProceso}`}
                              value={item.deliveryMonth}
                              onChange={(e) =>
                                handleOverrideMonth(item, Number(e.target.value))
                              }
                              className="px-2 py-1 text-xs font-semibold bg-blue-50 text-blue-900 border border-blue-200 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                              {MONTHS_2027.map((mo) => (
                                <option key={mo.index} value={mo.index}>
                                  {mo.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            {item.isNominaConfidential ? (
                              <div
                                className="flex items-center gap-1.5 text-xs font-bold text-emerald-900"
                                title="Confidencial Nómina: asignado exclusivamente a Daniel García Velázquez"
                              >
                                <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                <span>{item.memberName}</span>
                              </div>
                            ) : (
                              <select
                                aria-label={`Persona encargada para ${item.actividadProceso}`}
                                value={item.memberId}
                                onChange={(e) =>
                                  handleOverrideMember(item, e.target.value)
                                }
                                className="w-full px-2 py-1 text-xs font-semibold bg-white text-slate-900 border border-slate-200 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
                              >
                                {eligibleTeamMembers.map((tm) => (
                                  <option key={tm.id} value={tm.id}>
                                    {tm.name} ({tm.role})
                                  </option>
                                ))}
                              </select>
                            )}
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
        </>
      )}
    </div>
  );
};
