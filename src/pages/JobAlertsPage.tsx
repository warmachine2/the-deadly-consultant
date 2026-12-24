import React, { useState, useEffect, useMemo, useRef } from 'react';
import { JOB_BOARD_MODAL_DISMISSED_KEY, openJobBoardModal } from "@/lib/jobBoardGate";
import { useJobBoardUnlocked } from "@/hooks/useJobBoardUnlocked";
import JobBoardUnlockModal from "@/components/JobBoardUnlockModal";
import { useToast } from '@/hooks/use-toast';
import { Table as MuiTable, TableBody as MuiTableBody, TableCell as MuiTableCell, TableContainer, TableHead as MuiTableHead, TableRow as MuiTableRow, TableSortLabel, Tooltip, IconButton, Collapse, useMediaQuery, Stack } from '@mui/material';
import { KeyboardArrowDown, KeyboardArrowUp } from '@mui/icons-material';
import { Filter, Loader2, RefreshCw, Search, ChevronDown, ChevronUp, Calendar, BarChart3, ChevronLeft, ChevronRight, CalendarCheck, X, Clock, Clock4, Clock8, Plane, Car, Home, DollarSign, LayoutGrid, TableIcon, Briefcase, Users, Play, Check, Globe, MapPin, Info, ArrowUpRight, Linkedin, Mail, Phone, Lock } from 'lucide-react';
import JobFreshnessGraph from '@/components/JobFreshnessGraph';
import NetworkHealthPanel from '@/components/NetworkHealthPanel';
import AcademyBannerCard from '@/components/AcademyBannerCard';
import { format, isWithinInterval, parse } from 'date-fns';
import { normalizeSourceName, getUniqueJobSources, matchesJobSources } from '@/lib/jobSourceMatching';
import { INITIAL_JOB_FILTERS, clearedJobFilters, countActiveJobFilters } from '@/lib/jobFilterState';
import TopNav from '@/components/TopNav';
import { Button } from '@/components/ui/button';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  normalizeCountry,
  buildCountryFilterOptions,
  extractCity,
  formatCardCityCountry,
  isCanadaLocation,
  matchesCityFilters,
  ONTARIO_REMOTE_UNLISTED_VALUE,
  CITY_NOT_LISTED_VALUE,
} from '@/lib/countryUtils';
import JobAnalyticsCharts from '@/components/JobAnalyticsCharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
const siSystemsLogoUrl = '/si-systems-logo.jpg';
const provisoLogoUrl = '/proviso-logo.jpg';
const insightGlobalLogoUrl = '/insight-global-logo.jpg';
const procomLogoUrl = '/Procom_LOGO.png';
const agilusLogoUrl = '/Agilus_LOGO.png';
const tundraLogoUrl = '/tundra-logo.png';
const gttLogoUrl = '/gtt-logo.png';
const nerdyHireLogoUrl = '/nerdy-hire-logo.png';
const nttDataLogoUrl = '/ntt-data-logo.png';
const hrBrainLogoUrl = '/hr-brain-logo.png';
const axelonLogoUrl = '/axelon-logo.svg';
const sohoSquareLogoUrl = '/soho-square-logo.svg';
const mondoLogoUrl = '/mondo-logo.svg';
const ptpLogoUrl = '/ptp-logo.png';
const kforceLogoUrl = '/kforce-logo.png';
const teksystemsLogoUrl = '/teksystems-logo.png';
const tesLogoUrl = '/tes-logo.jpg';
const motionLogoUrl = '/motion-recruitment-logo.jpg';
const ITEMS_PER_PAGE = 20;
const PREVIEW_JOB_LIMIT = 3;
interface JobData {
  date: string;
  role: string;
  term: string;
  duties: string;
  requiredExperience: string;
  requiredSkills: string;
  additionalRequirements: string;
  comments: string;
  workType: string;
  company: string;
  recruiterEmail: string;
  recruiterPhone: string;
  recruiterName?: string;
  recruiterLinkedIn?: string;
  strategy: string;
  earningEstimate: string;
  location: string; // City/State/Province/Country
  source?: string; // Source of the job (e.g., ProViso, Insight Global, etc.)
  companyInfo?: string[]; // Array of company info bullet points (optional)
  jobId?: string; // Job ID from the source data
  jobLink?: string; // Original job posting link
}
type Order = 'asc' | 'desc';
/**
 * Stable, unique row key for the card and table lists.
 * The live feed contains duplicate scrapes (the same Job ID on several rows),
 * so the row's position in the filtered list is appended: keys stay unique and
 * a key changes whenever a different job takes that slot, which is what stops an
 * expanded card or open video drawer from following a card onto the next page.
 */
export const getJobRowKey = (job: JobData, rowIndex: number): string => {
  if (job.jobId) return `job-${job.jobId}-${rowIndex}`;
  if (job.jobLink) return `${job.jobLink}-${rowIndex}`;
  return `job-idx-${rowIndex}`;
};

const SHEET_ID = '107YoIhvv0VYBWQXlvNNB4T98iw7POO_YRVJ633alVig';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`;

// --- KAN-311: stale-while-revalidate cache ---
const JOB_CACHE_KEY = 'ztopm_job_alerts_cache_v4';
/**
 * Cache-safe text coercion. localStorage can hold records written by an older
 * build or hand-edited JSON, where a field is null, a number or a boolean
 * instead of a string — any of which throws the moment a card calls
 * .trim()/.toLowerCase() on it and blanks the whole board.
 */
export const asText = (value: unknown): string =>
  typeof value === 'string' ? value
    : typeof value === 'number' && Number.isFinite(value) ? String(value)
    : '';

const JOB_TEXT_FIELDS = [
  'date', 'role', 'term', 'duties', 'requiredExperience', 'requiredSkills',
  'additionalRequirements', 'comments', 'workType', 'company', 'recruiterEmail',
  'recruiterPhone', 'recruiterName', 'recruiterLinkedIn', 'strategy',
  'earningEstimate', 'location', 'source', 'jobId', 'jobLink',
] as const;

/** One cached record => a renderable JobData, or null when it is unusable. */
export const sanitizeCachedJob = (value: unknown): JobData | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const job = {} as Record<(typeof JOB_TEXT_FIELDS)[number], string>;
  JOB_TEXT_FIELDS.forEach(field => { job[field] = asText(raw[field]); });
  // A row without a role has nothing to render or categorise.
  if (!job.role.trim()) return null;
  const bullets = Array.isArray(raw.companyInfo)
    ? raw.companyInfo.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : [];
  return { ...job, companyInfo: bullets.length > 0 ? bullets : undefined };
};

/** Drop corrupt records and coerce the rest into safe JobData rows. */
export const sanitizeCachedJobs = (values: unknown): JobData[] =>
  Array.isArray(values)
    ? values.map(sanitizeCachedJob).filter((job): job is JobData => job !== null)
    : [];

const readJobCache = (): JobData[] | null => {
  try {
    const raw = localStorage.getItem(JOB_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const jobs = Array.isArray(parsed) ? parsed : parsed?.jobs;
    const clean = sanitizeCachedJobs(jobs);
    return clean.length > 0 ? clean : null;
  } catch {
    return null;
  }
};
const writeJobCache = (jobs: JobData[]) => {
  try {
    localStorage.setItem(JOB_CACHE_KEY, JSON.stringify({ jobs, cachedAt: Date.now() }));
  } catch {
    /* quota or private mode — ignore */
  }
};

// Skeleton placeholder matching the Job Card shape for cold visits
const JobCardSkeleton: React.FC = () => (
  <div className="volumetric-glass job-board-navy-card rounded-2xl p-5 sm:p-6 animate-pulse">
    <div className="grid grid-cols-1 md:grid-cols-3 items-start gap-4 mb-4">
      <div className="h-4 w-28 rounded bg-white/10" />
      <div className="justify-self-center h-9 w-40 rounded-full bg-white/10" />
      <div className="justify-self-end h-8 w-24 rounded-lg bg-white/10" />
    </div>
    <div className="h-7 w-3/4 rounded bg-[#FFDD40]/25 mb-3" />
    <div className="flex flex-wrap gap-2 mb-5">
      <div className="h-6 w-24 rounded-full bg-[#00d4ff]/20" />
      <div className="h-6 w-20 rounded-full bg-white/10" />
      <div className="h-6 w-28 rounded-full bg-white/10" />
      <div className="h-6 w-16 rounded-full bg-white/10" />
    </div>
    <div className="space-y-4">
      <div>
        <div className="h-4 w-32 rounded bg-[#FFDD40]/20 mb-2" />
        <div className="h-3 w-full rounded bg-white/10 mb-2" />
        <div className="h-3 w-11/12 rounded bg-white/10 mb-2" />
        <div className="h-3 w-9/12 rounded bg-white/10" />
      </div>
      <div>
        <div className="h-4 w-40 rounded bg-[#FFDD40]/20 mb-2" />
        <div className="h-3 w-10/12 rounded bg-white/10 mb-2" />
        <div className="h-3 w-8/12 rounded bg-white/10" />
      </div>
    </div>
    <div className="mt-6 flex items-center justify-between gap-3">
      <div className="h-10 w-44 rounded-xl bg-white/10" />
      <div className="h-10 w-32 rounded-xl bg-[#FFDD40]/20" />
    </div>
  </div>
);

const HassanEmailIcon: React.FC<{ className?: string }> = ({ className = "h-6 w-6" }) => (
  <svg
    viewBox="0 0 24 18"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${className} shrink-0`}
    aria-hidden="true"
  >
    {/* Envelope body - solid yellow rounded rect */}
    <rect x="0" y="0" width="24" height="18" rx="2.5" fill="#FFDD40" />

    {/* Top flap - darker yellow V shape pointing down to center */}
    <path d="M0 0 L12 10 L24 0 Z" fill="#F5C800" />

    {/* Bottom-left fold line */}
    <line x1="0" y1="18" x2="10" y2="9" stroke="#D4A800" strokeWidth="0.8" />

    {/* Bottom-right fold line */}
    <line x1="24" y1="18" x2="14" y2="9" stroke="#D4A800" strokeWidth="0.8" />
  </svg>
);


// Canonical list of recruitment sources with descriptions
const sourceDescriptions: Record<string, string> = {
  "Hassan's recruiter Network": "Recruiters and headhunters from Hassan's network directly from his email. Live connections built over a ten-year span. Insider hidden jobs.",
  "Proviso": "Toronto-based IT staffing agency supporting technology and business teams across Canada's financial industry for 15+ years.",
  "Insight Global": "Global staffing and professional services agency founded in 2001, specializing in IT, healthcare, finance, and engineering talent.",
  "Insight Global Dallas": "Insight Global's Dallas team placing Project Management, Agile, and technology talent across Texas and the wider US market.",
  "S.i. Systems": "Canada's largest IT staffing agency offering contract and direct hire staffing since 1994, connecting top employers with IT talent.",
  "NTT Data": "Global IT services and consulting leader providing technology and business solutions, staffing, and outsourcing services.",
  "Agilus Work Solutions": "Canadian recruitment and staffing firm specializing in temporary, contract, and permanent placements across industries.",
  "Tundra Technical Solutions": "Canadian IT staffing and recruitment agency connecting organizations with technology professionals nationwide.",
  "Procom": "Canada's leading IT staffing and consulting services firm, providing technology talent and workforce solutions.",
  "Nerdy Hire": "Specialized tech recruitment platform delivering vetted Project Management, Scrum, and Agile talent across North America.",
  "HR Brain": "HR and talent solutions provider specializing in recruitment, staffing, and workforce consulting services.",
  "Axelon Services Corporation": "Global staffing and consulting firm delivering IT, finance, and healthcare workforce solutions since 1973.",
  "GTT (Global Technical Talent)": "Premier IT and Engineering staffing provider delivering top-tier Project Management, Scrum, and Agile talent across North America.",
  "Soho Square Solutions": "Financial services staffing and consulting firm connecting top talent with banks, fintechs, and investment firms.",
  "Mondo": "Leading US IT, tech, and digital staffing specialist providing contract PM, Agile, and technical consulting placements nationwide.",
  "Peterson Technology Partners (PTP)": "Premier Chicago-based IT & Tech Staffing firm founded in 1997, specializing in PM, Agile, and technology consulting placements.",
  "Kforce": "Leading technology and professional staffing solutions firm, connecting premier Project Management and technology talent nationwide.",
  "TEKsystems": "Industry leader in IT staffing, talent solutions, and technology services, delivering digital transformation, cloud, and agile project delivery across North America.",
  "TES – The Employment Solution": "Premier Canadian IT & engineering staffing and recruitment firm founded in 1975, delivering enterprise Project Management, Technology, and Digital Transformation consulting talent across Canada.",
  "Motion Recruitment": "Leading nationwide IT and technology recruitment agency specializing in Project Management, Software Engineering, and digital transformation consulting across the San Francisco Bay Area and USA.",
  "Tanisha Systems Inc.": "Specialized boutique IT staffing and consulting firm placing contract Project Management and technology talent",
};

// Frontend display labels for sources (does not affect underlying data values)
const sourceDisplayNames: Record<string, string> = {
  "Hassan's recruiter Network": "Hassan's Recruiter Network",
  "Agilus Work Solutions": "Agilus",
  "Axelon Services Corporation": "Axelon Services",
  // KAN-238: the four US target agencies are shown with their target city
  "Kforce": "KForce - Boston",
  "KForce": "KForce - Boston",
  "Mondo": "Mondo - New York",
  "Peterson Technology Partners (PTP)": "Peterson Technology Partners (PTP) - Chicago",
  "Peterson Technology Partners": "Peterson Technology Partners (PTP) - Chicago",
  "PTP": "Peterson Technology Partners (PTP) - Chicago",
  "Insight Global Dallas": "Insight Global - Dallas",
  "TEKsystems": "TEKsystems - Austin",
  "TES – The Employment Solution": "TES – The Employment Solution",
  "Motion Recruitment": "Motion Recruitment - San Francisco",
};


const getSourceDisplayName = (source: string): string => sourceDisplayNames[source] || source;

// Normalize raw work-type strings to clean badges: Remote / Hybrid / On-site (or null = no chip)
const normalizeWorkMode = (workType: string): 'Remote' | 'Hybrid' | 'On-site' | null => {
  const lower = asText(workType).toLowerCase().trim();
  if (!lower) return null;
  if (lower === 'true' || lower.includes('remote')) return 'Remote';
  if (lower.includes('hybrid')) return 'Hybrid';
  if (lower === 'false' || lower.includes('on-site') || lower.includes('onsite') || lower.includes('in-person') || lower.includes('in person') || lower.includes('in-office')) return 'On-site';
  return null;
};

// Enforce monthly salary ($/mo) across all formats:
// - Hourly rates (e.g. '$91/hr USD', '$85 - $96/Hours', '$35 USD hourly') convert
//   at hourly * 1.14 * 160 (KAN-327). Slash-free 'hourly' wording counts too.
// - Annual salaries (e.g. '$76,000 - $126,000/yr USD') convert at annual / 12.
// - Already-monthly amounts missing '/mo' (e.g. '$12,758 CAD') get '/mo' appended; '/month' standardizes to '/mo'.
// - Compact 'k'/'K' thousands amounts (e.g. '$120k', '$85K') are expanded to full
//   numbers ('$120,000') before any conversion, so hourly, annual, monthly and
//   getMonthlyAmount all see the same normalized amounts.
// - Currency (CAD/USD) is preserved from the string or inferred from the location
//   (Canadian cities => CAD, otherwise USD).
// Expand '$120k'/'$85K' style compact amounts to '$120,000'. Requires a leading '$'
// so ordinary words like '401k' are never mistaken for a salary.
const expandKAmounts = (s: string): string =>
  s.replace(/\$\s*([\d,]+(?:\.\d+)?)\s*([kK])(?![a-zA-Z])/g, (match, num: string) => {
    const v = parseFloat(num.replace(/,/g, ''));
    if (!isFinite(v) || v <= 0) return match;
    return '$' + (v * 1000).toLocaleString('en-US');
  });

export const formatEarningsMonthly = (raw: string, location: string = ''): string => {
  const str = expandKAmounts(asText(raw).trim());
  if (!str) return '';
  const isHourly = /(\/\s*(hr|hrs|hour|hours|h)\b|\bhourly\b)/i.test(str);
  const isAnnual = /\/\s*(yr|year|annum)\b/i.test(str) || /\bannual(ly)?\b/i.test(str);
  const hasEst = /\*\s*Est\.?/i.test(str);

  // Currency: preserve from the string, else infer from location
  let currency = /\bCAD\b/i.test(str) ? 'CAD' : /\bUSD\b/i.test(str) ? 'USD' : '';
  if (!currency) {
    const loc = asText(location).toLowerCase();
    currency = /(canada|canadian|toronto|vancouver|montreal|calgary|ottawa)/.test(loc) ? 'CAD' : 'USD';
  }

  // Standalone rate words carry no amount; drop them before pulling numbers out
  // so '$35 USD hourly' yields exactly one rate (35) and nothing else.
  const stripRateWords = (s: string): string => s.replace(/\b(hourly|USD|CAD)\b/gi, ' ');

  const convertNumbers = (divisor: number, multiplier: number = 1, source: string = str): string[] =>
    Array.from(source.matchAll(/\$?\s*([\d,]+(?:\.\d+)?)\s*([kK])?(?![a-zA-Z])/g))
      .map(m => {
        const v = parseFloat(m[1].replace(/[^0-9.]/g, ''));
        if (!isFinite(v) || v <= 0) return null;
        // 'k'/'K' thousands apply only to $-prefixed amounts, so bare words like
        // '401k' keep their pre-existing plain-number behavior.
        const scaled = m[0].includes('$') && m[2] ? v * 1000 : v;
        return '$' + Math.round((scaled * multiplier) / divisor).toLocaleString('en-US');
      })
      .filter((s): s is string => s !== null);

  if (isHourly) {
    const converted = convertNumbers(1, 160 * 1.14, stripRateWords(str));
    if (converted.length === 0) return str;
    let out = converted.join(' - ') + '/mo ' + currency;
    if (hasEst) out += ' *Est.';
    return out;
  }

  if (isAnnual) {
    const converted = convertNumbers(12, 1, stripRateWords(str));
    if (converted.length === 0) return str;
    let out = converted.join(' - ') + '/mo ' + currency;
    if (hasEst) out += ' *Est.';
    return out;
  }

  // Already monthly (explicitly or implied): standardize '/month' -> '/mo', append '/mo' if missing
  let out = str.replace(/\/\s*month\b/gi, '/mo');
  const hasAmount = /\$\s*[\d,]/.test(out) || /\/\s*mo\b/i.test(out);
  if (!hasAmount) return str;
  if (!/\/\s*mo\b/i.test(out)) {
    if (/\b(CAD|USD)\b/i.test(out)) {
      out = out.replace(/(\d)\s+(\b(?:CAD|USD)\b)/i, '$1/mo $2');
    } else {
      out = out + '/mo';
    }
  }
  if (!new RegExp(`\\b${currency}\\b`, 'i').test(out)) {
    if (hasEst) out = out.replace(/\s*\*\s*Est\.?\s*$/i, '');
    out = out + ' ' + currency + (hasEst ? ' *Est.' : '');
  }
  return out;
};

// First numeric amount of the (possibly converted) monthly earnings string, for filtering/ratings
export const getMonthlyAmount = (raw: string, location: string = ''): number => {
  const formatted = formatEarningsMonthly(raw, location);
  const m = formatted.match(/([\d,]+(?:\.\d+)?)/);
  return m ? Math.round(parseFloat(m[1].replace(/,/g, ''))) : 0;
};

// Parse the minimum years of experience from a job's experience text (and role as fallback):
// ranges ("5-7 years" -> 5), simple ("5+ years" -> 5, "3 years" -> 3), and senior-role defaults.
export const parseExperienceYears = (requiredExperience: string, role: string = ''): number => {
  const expText = asText(requiredExperience).toLowerCase();
  // Range first (e.g. "5-7 years" -> 5), then simple "5+ years" / "3 years"
  const rangeMatch = expText.match(/(\d+)\s*[-–to]+\s*\d+\+?\s*(?:years?|yrs?)/i);
  const yearMatch = rangeMatch ? rangeMatch : expText.match(/(\d+)\+?\s*(?:years?|yrs?)/i);
  if (yearMatch) return parseInt(yearMatch[1]);
  // Senior-level roles without an explicit number count as 5+ years
  if (/senior|lead|principal|director|head/.test(expText + ' ' + asText(role).toLowerCase())) {
    return 5;
  }
  return 0;
};

// Parse Company Info JSON string to array
export const parseCompanyInfo = (infoStr: string): string[] => {
  if (!infoStr) return [];
  const isValidBioItem = (item: any): boolean => {
    if (typeof item !== 'string') return false;
    const trimmed = item.trim();
    if (!trimmed) return false;
    if (/^(n\/?a|none|null|undefined)$/i.test(trimmed)) return false;
    return true;
  };
  try {
    // Try parsing as JSON array
    const parsed = JSON.parse(infoStr);
    if (Array.isArray(parsed)) {
      return parsed.map(s => (typeof s === 'string' ? s.trim() : '')).filter(isValidBioItem);
    }
  } catch {
    // If not valid JSON, split by newlines or semicolons
    return infoStr.split(/[;\n]/).map(s => s.trim()).filter(isValidBioItem);
  }
  return [];
};

export const parseCSV = (csvText: string): JobData[] => {
  // Handle multi-line quoted fields properly
  const rows: JobData[] = [];
  const chars = csvText.split('');
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;
  let isFirstRow = true;
  let rowNumber = 0;
  
  const addRow = (row: string[]) => {
    rowNumber++;
    // Undated recruiter rows remain valid when they contain a role.
    if (row.length >= 2 && row[1]?.trim()) {
      let canonicalSource = normalizeSourceName(row[17] || '');
      // The Sources column rarely spells out "Dallas", so an Insight Global job
      // that mentions Dallas anywhere in its row is classified as the Dallas team.
      if (canonicalSource === 'Insight Global' && row.some(cell => /dallas/i.test(cell || ''))) {
        canonicalSource = 'Insight Global Dallas';
      }
      const parsedCompanyInfo = row[16] ? parseCompanyInfo(row[16]) : undefined;
      const sanitizedCompanyInfo =
        parsedCompanyInfo && parsedCompanyInfo.length > 0 ? parsedCompanyInfo : undefined;
      const companyInfo =
        canonicalSource === 'NTT Data' && (!sanitizedCompanyInfo || sanitizedCompanyInfo.length <= 1)
          ? [
              'NTT DATA Corporation',
              'Global IT services and consulting leader operating in 50+ countries',
              'Premier provider of digital innovation, cloud transformation, and systems integration',
              'Delivering enterprise AI and BI-FinTech solutions worldwide',
            ]
          : canonicalSource === 'Motion Recruitment' &&
              (!sanitizedCompanyInfo || sanitizedCompanyInfo.length <= 1)
            ? [
                'Motion Recruitment Partners',
                'Leading North American IT staffing and consulting firm specializing in contract Project Management, Agile, and tech leadership',
                'Deep recruitment expertise across the San Francisco Bay Area and 16+ nationwide tech hubs',
                'Delivering enterprise IT solutions, digital transformation, and specialized consulting talent',
              ]
            : sanitizedCompanyInfo;

      rows.push({
        date: row[0]?.trim() || 'N/A',
        role: row[1] || '',
        term: row[2] || '',
        duties: row[3] || '',
        requiredExperience: row[4] || '',
        requiredSkills: row[5] || '',
        additionalRequirements: row[6] || '',
        comments: row[7] || '',
        workType: row[8] || '',
        company: row[9] || '',
        recruiterEmail: row[10] || '',
        recruiterPhone: row[11] || '',
        recruiterName: row[20]?.trim() || '',
        recruiterLinkedIn: row[21]?.trim() || '',
        strategy: row[12] || '',
        earningEstimate: formatEarningsMonthly(row[13] || '', row[14] || ''),
        location: row[14] || '',
        source: canonicalSource, // Sources is column 18 (index 17), normalized to canonical names (case-insensitive aliases)
        companyInfo,
        jobId: row[19]?.trim() || '', // Job ID is column 20 (index 19)
        jobLink: row[18]?.trim() || '' // Link is column 19 (index 18)
      });
      console.log(`Parsed row ${rowNumber}: ${row[1]} at ${row[9]}`);
    } else {
      console.log(`Skipped row ${rowNumber}: insufficient data`, row.slice(0, 3));
    }
  };

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const nextChar = chars[i + 1];
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        currentField += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\n' || char === '\r' && nextChar === '\n') && !inQuotes) {
      // End of row
      if (char === '\r') i++; // Skip \n in \r\n
      currentRow.push(currentField.trim());
      currentField = '';
      if (isFirstRow) {
        isFirstRow = false;
        console.log('CSV Header columns:', currentRow.length, currentRow);
      } else {
        addRow(currentRow);
      }
      currentRow = [];
    } else {
      currentField += char;
    }
  }

  // Handle last row if no trailing newline
  if (currentRow.length > 0 || currentField) {
    currentRow.push(currentField.trim());
    if (!isFirstRow) {
      addRow(currentRow);
    }
  }
  
  console.log(`Total rows parsed: ${rows.length}`);
  return rows;
};
const parseDate = (dateStr: string): Date | null => {
  const text = asText(dateStr);
  if (!text) return null;

  // Try various date formats
  const formats = ['yyyy-MM-dd', 'yyyy-M-d', 'MM/dd/yyyy', 'M/d/yyyy', 'dd/MM/yyyy'];
  for (const fmt of formats) {
    try {
      const parsed = parse(text, fmt, new Date());
      if (!isNaN(parsed.getTime())) return parsed;
    } catch {
      continue;
    }
  }

  // Fallback to native parsing
  const date = new Date(text);
  return isNaN(date.getTime()) ? null : date;
};
const columns: {
  id: keyof JobData;
  label: string;
  minWidth?: number;
  truncate?: number;
}[] = [{
  id: 'date',
  label: 'Date',
  minWidth: 100
}, {
  id: 'role',
  label: 'Role',
  minWidth: 150
}, {
  id: 'location',
  label: 'Location',
  minWidth: 120
}, {
  id: 'term',
  label: 'Term',
  minWidth: 80
}, {
  id: 'duties',
  label: 'Duties',
  minWidth: 200,
  truncate: 150
}, {
  id: 'requiredExperience',
  label: 'Required Experience',
  minWidth: 150
}, {
  id: 'requiredSkills',
  label: 'Required Skills',
  minWidth: 150
}, {
  id: 'additionalRequirements',
  label: 'Additional Requirements',
  minWidth: 150
}, {
  id: 'comments',
  label: 'Comments',
  minWidth: 120,
  truncate: 150
}, {
  id: 'workType',
  label: 'Remote/Hybrid/In-Person',
  minWidth: 120
}, {
  id: 'company',
  label: 'Company',
  minWidth: 120
}, {
  id: 'recruiterEmail',
  label: 'Recruiter Email',
  minWidth: 150
}, {
  id: 'recruiterPhone',
  label: 'Recruiter Phone',
  minWidth: 120
}, {
  id: 'strategy',
  label: 'Strategy',
  minWidth: 200
}, {
  id: 'earningEstimate',
  label: 'Earning Estimate',
  minWidth: 150
}];

// Expandable text component
const ExpandableText: React.FC<{
  text: string;
  maxLength: number;
}> = ({
  text,
  maxLength
}) => {
  const [expanded, setExpanded] = useState(false);
  if (!text || text.length <= maxLength) {
    return <span>{text}</span>;
  }
  return <div>
      <span>{expanded ? text : text.substring(0, maxLength) + '...'}</span>
      <button onClick={() => setExpanded(!expanded)} className="ml-2 text-xs font-medium hover:underline" style={{
      color: '#FFDD40'
    }}>
        {expanded ? 'Show Less' : 'Read More'}
      </button>
    </div>;
};

// Duties text component with expandable full content
const DutiesText: React.FC<{
  text: string;
}> = ({ text }) => {
  const [expanded, setExpanded] = useState(true);
  const previewLength = 200;
  
  if (!text || text.length <= previewLength) {
    return <p className="text-xl md:text-2xl text-white">{text}</p>;
  }
  
  return (
    <div>
      <p className="text-xl md:text-2xl text-white">
        {expanded ? text : text.substring(0, previewLength) + '...'}
      </p>
      <button 
        onClick={() => setExpanded(!expanded)} 
        className="mt-2 text-base font-medium hover:underline transition-colors"
        style={{ color: '#FFDD40' }}
      >
        {expanded ? '▲ Show Less' : '▼ Show More'}
      </button>
    </div>
  );
};

// Calculate job age helper
const calculateJobAge = (dateStr: string): string => {
  const jobDate = parseDate(dateStr);
  if (!jobDate) return 'N/A';
  const today = new Date();
  const diffTime = today.getTime() - jobDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Future';
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 14) return '1 week ago';
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 60) return '1 month ago';
  return `${Math.floor(diffDays / 30)} months ago`;
};


// Strategy Video Expanded Player
const StrategyVideoPlayer: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="mt-4 rounded-xl overflow-hidden" style={{
      background: 'linear-gradient(135deg, rgba(244, 201, 3, 0.1), rgba(255, 227, 97, 0.05))',
      border: '1px solid rgba(244, 201, 3, 0.3)'
    }}>
      {/* Header with close button */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <span className="text-sm md:text-base font-bold text-white">
          <span className="text-[#F4C903]">10k/mo+</span> AI / BI-FinTech PM Strategy Guide <span className="text-white/70">[20min]</span>
        </span>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5 text-white/70 hover:text-white" />
        </button>
      </div>
      
      {/* Video Embed */}
      <div className="relative w-full" style={{ aspectRatio: '16 / 9' }}>
        <iframe
          src="https://www.youtube.com/embed/rJnACxKL0Tk?autoplay=1"
          title="10k/mo+ AI / BI-FinTech PM Strategy Guide"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 w-full h-full"
        />
      </div>
    </div>
  );
};

// KAN-274: deterministic source destination routing
// KAN-318: never dump candidates on generic directories, login gates, or unrelated roles
export const getSourceDestinationUrl = (source?: string, jobLink?: string, roleTitle?: string): string | null => {
  if (!source) return null;
  const s = source.trim();
  const lower = s.toLowerCase();

  // Hassan / Hassan’s Recruiter Network / email: span only. Not a link.
  if (lower.includes('hassan') || lower.includes('email')) {
    return null;
  }

  // Procom: open public candidate portal (never route to broken /job/{id} links or contractor login gates)
  if (lower.includes('procom')) {
    const jl = jobLink?.trim() ?? '';
    // Direct SmartRecruiters links work directly
    if (jl.startsWith('http') && jl.includes('smartrecruiters.com/ProcomServices/')) {
      return jl;
    }
    // All other Procom jobs: route to the open public candidate portal (avoids login gates & blank screens)
    return 'https://myprocom-portal.procomservices.com/jobs?loginType=contractor&lang=en';
  }

  // Insight Global: use direct job link (normalizing /job/ -> /jobs/ so live links return 200 OK), else fallback to search
  if (lower.includes('insight global')) {
    const jl = jobLink?.trim() ?? '';
    if (jl.startsWith('http')) {
      return jl.replace('insightglobal.com/job/', 'insightglobal.com/jobs/');
    }
    return 'https://insightglobal.com/jobs/search/all/project?page=1&size=10';
  }

  // S.i. Systems / SI Systems: direct canonical job posting URL
  if (lower.includes('s.i. systems') || lower.includes('si systems') || lower.includes('s.i systems')) {
    const jl = jobLink?.trim() ?? '';
    // If it's already a direct /jobs/... link, use it directly
    if (jl.startsWith('http') && jl.includes('sisystems.com/jobs/')) {
      return jl;
    }
    // If it has encyJobId, construct the canonical direct job URL matching their live site
    const encyMatch = jl.match(/encyJobId=([0-9a-fA-F]+)/);
    if (encyMatch) {
      const slug = (roleTitle || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (slug) {
        return `https://www.sisystems.com/jobs/${slug}/${encyMatch[1]}/`;
      }
    }
    if (jl.startsWith('http') && !jl.includes('AsyncPage.aspx') && !jl.includes('search-it-jobs/?')) {
      return jl;
    }
    return 'https://www.sisystems.com/search-it-jobs/';
  }

  // Proviso: use job Link if present, else https://proviso.ca/jobs
  if (lower.includes('proviso')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://proviso.ca/jobs';
  }

  // Agilus: use job Link if present, else https://agilus.ca/jobs
  if (lower.includes('agilus')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://agilus.ca/jobs';
  }

  // Tundra Technical Solutions: use job Link if present, else https://community.tundratechnical.ca/jobs/
  if (lower.includes('tundra')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://community.tundratechnical.ca/jobs/';
  }

  // GTT (Global Technical Talent): use job Link if present, else https://careers.gttit.com/
  if (lower.includes('gtt') || lower.includes('global technical talent')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://careers.gttit.com/';
  }

  // Nerdy Hire: use job Link if present, else https://nerdyhire.com/jobs.php
  if (lower.includes('nerdy')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://nerdyhire.com/jobs.php';
  }

  // NTT Data: use job Link if present, else https://careers.services.global.ntt/global/en
  if (lower.includes('ntt')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://careers.services.global.ntt/global/en';
  }

  // HR Brain: use job Link if present, else https://hrbrain.com/jobs/
  if (lower.includes('hr brain') || lower.includes('hrbrain')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://hrbrain.com/jobs/';
  }

  // Axelon Services: use job Link if present, else https://www.axelon.com/job-seekers/
  if (lower.includes('axelon')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://www.axelon.com/job-seekers/';
  }

  // Soho Square Solutions: use job Link if present, else https://sohosquaresolutions.com/careers/
  if (lower.includes('soho square') || lower.includes('soho')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://sohosquaresolutions.com/careers/';
  }

  // Mondo: use job Link if present, else https://mondo.com/jobs/
  if (lower.includes('mondo')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://mondo.com/jobs/';
  }

  // Peterson Technology Partners: use job Link if present, else https://www.ptechpartners.com/jobs/
  if (lower.includes('peterson') || lower === 'ptp') {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://www.ptechpartners.com/jobs/';
  }

  // Kforce: use job Link if present, else https://www.kforce.com/find-work/search-jobs/
  if (lower.includes('kforce')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://www.kforce.com/find-work/search-jobs/';
  }

  // TEKsystems: use job Link if present, else https://careers.teksystems.com/us/en/search-results
  if (lower.includes('teksystems') || lower.includes('tek systems')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://careers.teksystems.com/us/en/search-results';
  }

  // Motion Recruitment: use job Link if present, else https://motionrecruitment.com/tech-jobs
  if (lower.includes('motion')) {
    if (jobLink && jobLink.trim().startsWith('http')) return jobLink.trim();
    return 'https://motionrecruitment.com/tech-jobs';
  }




  // Any other source: use job Link if it starts with http. Else not clickable.
  if (jobLink && jobLink.trim().startsWith('http')) {
    return jobLink.trim();
  }

  return null;
};

// Source attribution badge shown on every job card
const SourceBadge: React.FC<{ source?: string; jobLink?: string; roleTitle?: string }> = ({ source, jobLink, roleTitle }) => {
  if (!source) return null;
  const normalizedSource = asText(source).trim();
  const canonicalSource = normalizeSourceName(normalizedSource);
  const isHassanEmail = /hassan|email/i.test(normalizedSource) || canonicalSource === "Hassan's recruiter Network";
  const displayName = isHassanEmail ? "Hassan's Email" : getSourceDisplayName(canonicalSource);

  const destinationUrl = getSourceDestinationUrl(source, jobLink, roleTitle);
  const hasLink = Boolean(destinationUrl);

  const isSiSystems = canonicalSource === "S.i. Systems";
  const isProviso = canonicalSource === "Proviso";
  const isInsightGlobal = canonicalSource === "Insight Global" || canonicalSource === "Insight Global Dallas";
  const isProcom = canonicalSource === "Procom";
  const isAgilus = canonicalSource === "Agilus Work Solutions";
  const isTundra = canonicalSource === "Tundra Technical Solutions" || canonicalSource.toLowerCase().includes("tundra");
  const isGtt = canonicalSource === "GTT (Global Technical Talent)" || canonicalSource.toLowerCase().includes("gtt") || canonicalSource.toLowerCase().includes("global technical talent");
  const isNerdyHire = canonicalSource === "Nerdy Hire" || canonicalSource.toLowerCase().includes("nerdy");
  const isNttData = canonicalSource === "NTT Data" || canonicalSource.toLowerCase().includes("ntt");
  const isHrBrain = canonicalSource === "HR Brain" || canonicalSource.toLowerCase().includes("hr brain") || canonicalSource.toLowerCase().includes("hrbrain");
  const isAxelon = canonicalSource === "Axelon Services Corporation" || canonicalSource.toLowerCase().includes("axelon");
  const isSohoSquare = canonicalSource === "Soho Square Solutions" || canonicalSource.toLowerCase().includes("soho");
  const isMondo = canonicalSource === "Mondo" || canonicalSource.toLowerCase().includes("mondo");
  const isPtp = canonicalSource === "Peterson Technology Partners" || canonicalSource.toLowerCase().includes("peterson") || canonicalSource.toLowerCase() === "ptp";
  const isKforce = canonicalSource === "Kforce" || canonicalSource.toLowerCase().includes("kforce");
  const isTeksystems = canonicalSource === "TEKsystems" || canonicalSource.toLowerCase().includes("teksystems");
  const isTes = canonicalSource === "TES – The Employment Solution" || canonicalSource.toLowerCase().includes("tes") || canonicalSource.toLowerCase().includes("employment solution");
  const isMotion = canonicalSource === "Motion Recruitment" || canonicalSource.toLowerCase().includes("motion");

  const content = (
    <>
      {(isSiSystems || isProviso || isInsightGlobal || isProcom || isAgilus || isTundra || isGtt || isNerdyHire || isNttData || isHrBrain || isAxelon || isSohoSquare || isMondo || isPtp || isKforce || isTeksystems || isTes || isMotion) && (
        <span className="h-8 w-auto flex items-center justify-center rounded overflow-hidden bg-white px-1">
          {isSiSystems && (
            <img src={siSystemsLogoUrl} alt="SI Systems" className="h-7 w-auto object-contain" />
          )}
          {isProviso && (
            <img src={provisoLogoUrl} alt="Proviso" className="h-7 w-auto object-contain" />
          )}
          {isInsightGlobal && (
            <img src={insightGlobalLogoUrl} alt="Insight Global" className="h-7 w-auto object-contain" />
          )}
          {isProcom && (
            <img src={procomLogoUrl} alt="Procom" className="h-7 w-auto object-contain" />
          )}
          {isAgilus && (
            <img src={agilusLogoUrl} alt="Agilus" className="h-7 w-auto object-contain" />
          )}
          {isTundra && (
            <img src={tundraLogoUrl} alt="Tundra Technical Solutions" className="h-7 w-auto object-contain" />
          )}
          {isGtt && (
            <img src={gttLogoUrl} alt="GTT (Global Technical Talent)" className="h-7 w-auto object-contain" />
          )}
          {isNerdyHire && (
            <img src={nerdyHireLogoUrl} alt="Nerdy Hire" className="h-7 w-auto object-contain" />
          )}
          {isNttData && (
            <img src={nttDataLogoUrl} alt="NTT Data" className="h-7 w-auto object-contain" />
          )}
          {isHrBrain && (
            <img src={hrBrainLogoUrl} alt="HR Brain" className="h-7 w-auto object-contain" />
          )}
          {isAxelon && (
            <img src={axelonLogoUrl} alt="Axelon Services" className="h-7 w-auto object-contain" />
          )}
          {isSohoSquare && (
            <img src={sohoSquareLogoUrl} alt="Soho Square Solutions" className="h-6 w-auto object-contain" />
          )}
          {isMondo && (
            <img src={mondoLogoUrl} alt="Mondo" className="h-7 w-auto object-contain" />
          )}
          {isPtp && (
            <img src={ptpLogoUrl} alt="Peterson Technology Partners" className="h-7 w-auto object-contain" />
          )}
          {isKforce && (
            <img src={kforceLogoUrl} alt="Kforce" className="h-5 w-auto object-contain" />
          )}
          {isTeksystems && (
            <img src={teksystemsLogoUrl} alt="TEKsystems" className="h-6 w-auto object-contain" />
          )}
          {isTes && (
            <img src={tesLogoUrl} alt="TES – The Employment Solution" className="h-6 w-auto object-contain rounded-[4px]" />
          )}
          {isMotion && (
            <img src={motionLogoUrl} alt="Motion Recruitment" className="h-6 w-auto object-contain rounded-[4px]" />
          )}
        </span>
      )}
      {isHassanEmail && (
        <HassanEmailIcon className="h-6 w-6" />
      )}
      <span className="text-white">{displayName}</span>
      {hasLink && <ArrowUpRight className="w-3.5 h-3.5 text-white/60" />}
    </>
  );

  if (hasLink && destinationUrl) {
    return (
      <a
        href={destinationUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 px-4 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-white/15 w-fit mx-auto"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
      >
        {content}
      </a>
    );
  }

  return (
    <span className="flex items-center gap-3 px-4 py-2 rounded-lg text-sm font-medium w-fit mx-auto" style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}>
      {content}
    </span>
  );
};

// Job card component (used for both mobile and desktop)
const JobCard: React.FC<{
  job: JobData;
  isDesktop?: boolean;
}> = ({
  job,
  isDesktop = false
}) => {
  const [expanded, setExpanded] = useState(true);
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const { toast } = useToast();
  const jobAge = calculateJobAge(job.date);
  return <div className={`volumetric-glass job-board-navy-card rounded-2xl p-6 md:p-8 transition-all duration-300 hover:border-sky-300/45 w-full ${isDesktop ? '' : 'mb-5'}`}>
      {/* Mobile header: strictly stacked 3 rows (< md) */}
      <div className="md:hidden flex flex-col gap-3">
        {/* Row 1: source badge / logo only */}
        <div className="flex items-center">
          <SourceBadge source={job.source} jobLink={job.jobLink} roleTitle={job.role} />
        </div>

        {/* Row 2: Book Session CTA + expand toggle */}
        <div className="flex items-start gap-2">
          <div className="flex flex-col items-center flex-1 min-w-0">
            <a href="/book-session" className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-300 desktop-hover-scale-105 whitespace-normal text-center leading-tight animate-subtle-glow" style={{
              background: 'linear-gradient(135deg, rgba(255, 221, 64, 0.2), rgba(255, 221, 64, 0.1))',
              border: '1px solid rgba(255, 221, 64, 0.5)',
              color: '#FFDD40'
            }}>
              <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Free 10-Min Path Call</span>
            </a>
            <span className="text-[10px] mt-1" style={{
              color: 'rgba(255, 255, 255, 0.5)'
            }}>Free</span>
          </div>
          <IconButton size="small" onClick={() => setExpanded(!expanded)} sx={{
            color: '#FFDD40',
            backgroundColor: 'rgba(255, 221, 64, 0.1)',
            '&:hover': {
              backgroundColor: 'rgba(255, 221, 64, 0.2)'
            }
          }}>
            {expanded ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
          </IconButton>
        </div>

        {/* Row 3: title, company, meta */}
        <div className="min-w-0">
          <h3 className="text-[1.625rem] md:text-[2rem] font-bold leading-tight break-words" style={{
            color: '#FFDD40'
          }}>
            {job.role}
          </h3>
          <p className="text-white font-semibold text-xl md:text-2xl mt-2">
            {job.company}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-white/90 text-lg md:text-xl mt-3">
            <span className="whitespace-nowrap flex-shrink-0">{job.date}</span>
            <span className="px-2.5 py-0.5 whitespace-nowrap text-xs sm:text-sm md:text-lg font-medium rounded-full" style={{
              backgroundColor: 'rgba(255, 221, 64, 0.2)',
              color: '#FFDD40'
            }}>
              {jobAge}
            </span>
            <span>•</span>
            <span className="truncate flex items-center gap-1.5">
              <MapPin className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
              {formatCardCityCountry(job)}
            </span>
            {job.jobId && job.jobId !== 'N/A' && job.jobId !== 'n/a' && <>
              <span>•</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(job.jobId!);
                  toast({
                    title: "Job ID copied!",
                    duration: 1800,
                  });
                }}
                className="cursor-pointer hover:underline focus:outline-none"
              >
                <span className="md:hidden">Job ID </span>
                <span className="hidden md:inline">ID: </span>
                {job.jobId.substring(0, 8)}…
              </button>
            </>}
          </div>
        </div>
      </div>

      {/* Desktop header: 3-column grid (md and up) — unchanged */}
      <div className="hidden md:grid md:grid-cols-[1fr_auto_1fr] items-start gap-4">
        <div className="min-w-0">
          <h3 className="text-[1.625rem] md:text-[2rem] font-bold leading-tight break-words" style={{
            color: '#FFDD40'
          }}>
            {job.role}
          </h3>
          <p className="text-white font-semibold text-xl md:text-2xl mt-2">
            {job.company}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-white/90 text-lg md:text-xl mt-3">
            <span className="whitespace-nowrap flex-shrink-0">{job.date}</span>
            <span className="px-2.5 py-0.5 whitespace-nowrap text-xs sm:text-sm md:text-lg font-medium rounded-full" style={{
              backgroundColor: 'rgba(255, 221, 64, 0.2)',
              color: '#FFDD40'
            }}>
              {jobAge}
            </span>
            <span>•</span>
            <span className="truncate flex items-center gap-1.5">
              <MapPin className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
              {formatCardCityCountry(job)}
            </span>
            {job.jobId && job.jobId !== 'N/A' && job.jobId !== 'n/a' && <>
              <span>•</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(job.jobId!);
                  toast({
                    title: "Job ID copied!",
                    duration: 1800,
                  });
                }}
                className="cursor-pointer hover:underline focus:outline-none"
              >
                <span className="md:hidden">Job ID </span>
                <span className="hidden md:inline">ID: </span>
                {job.jobId.substring(0, 8)}…
              </button>
            </>}
          </div>
        </div>

        {/* Centered source badge aligned with the role title */}
        <div className="flex justify-center">
          <SourceBadge source={job.source} jobLink={job.jobLink} roleTitle={job.role} />
        </div>

        <div className="flex items-start gap-3 justify-end">
          {/* Mini CTA */}
          <div className="flex flex-col items-center">
            <a href="/book-session" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 desktop-hover-scale-105 whitespace-nowrap animate-subtle-glow" style={{
              background: 'linear-gradient(135deg, rgba(255, 221, 64, 0.2), rgba(255, 221, 64, 0.1))',
              border: '1px solid rgba(255, 221, 64, 0.5)',
              color: '#FFDD40'
            }}>
              <CalendarCheck className="w-3.5 h-3.5" />
              <span className="flex flex-col items-start leading-tight">
                <span>Free 10-Min Path Call</span>
              </span>
            </a>
            <span className="text-[10px] mt-1" style={{
              color: 'rgba(255, 255, 255, 0.5)'
            }}>Free</span>
          </div>
          <IconButton size="medium" onClick={() => setExpanded(!expanded)} sx={{
            color: '#FFDD40',
            backgroundColor: 'rgba(255, 221, 64, 0.1)',
            '&:hover': {
              backgroundColor: 'rgba(255, 221, 64, 0.2)'
            }
          }}>
            {expanded ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
          </IconButton>
        </div>
      </div>


      {/* Company Info Banner - Centered below header */}
      {Array.isArray(job.companyInfo) && job.companyInfo.length > 0 && (
        <div className="mt-4 p-4 md:p-5 rounded-xl" style={{
          background: 'linear-gradient(135deg, rgba(0, 212, 255, 0.08), rgba(0, 150, 180, 0.05))',
          border: '1px solid rgba(0, 212, 255, 0.25)',
          boxShadow: '0 4px 16px rgba(0, 212, 255, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.05)'
        }}>
          <div className="flex items-center gap-2 mb-3">
            <Briefcase className="w-5 h-5" style={{ color: '#00d4ff' }} />
            <p className="text-lg font-semibold uppercase tracking-wider" style={{
              color: '#00d4ff'
            }}>About {job.company}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
            {(Array.isArray(job.companyInfo) ? job.companyInfo : []).map((info, index) => (
              <div key={index} className="flex items-start gap-2">
                <span className="mt-2.5 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: '#FFDD40' }} />
                <span className="text-lg text-white/90 leading-relaxed">{info}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tags */}
      <div className="mt-4 flex gap-3 flex-wrap">
        <span className="px-4 py-2 text-lg md:text-xl font-medium rounded-full inline-flex items-center gap-2" style={{
        backgroundColor: 'rgba(0, 212, 255, 0.15)',
        color: '#00d4ff',
        border: '1px solid rgba(0, 212, 255, 0.3)'
      }}>
          {(() => {
            const termLower = asText(job.term).toLowerCase();
            const hasYear = termLower.includes('year') || termLower.includes('12 month');
            const monthMatch = termLower.match(/(\d+)\s*month/);
            const months = monthMatch ? parseInt(monthMatch[1]) : (hasYear ? 12 : 0);
            if (months >= 12) return <Clock className="w-5 h-5" />;
            if (months >= 6) return <Clock8 className="w-5 h-5" />;
            return <Clock4 className="w-5 h-5" />;
          })()}
          {job.term}
        </span>
        {(() => {
          const workMode = normalizeWorkMode(job.workType);
          if (!workMode) return null;
          return (
            <span className="px-4 py-2 text-lg md:text-xl font-medium rounded-full inline-flex items-center gap-2" style={{
            backgroundColor: 'rgba(0, 212, 255, 0.15)',
            color: '#00d4ff',
            border: '1px solid rgba(0, 212, 255, 0.3)'
          }}>
              {workMode === 'Remote' ? <Plane className="w-5 h-5" /> : workMode === 'Hybrid' ? <Home className="w-5 h-5" /> : <Car className="w-5 h-5" />}
              {workMode}
            </span>
          );
        })()}
        {job.earningEstimate && <span className="px-4 py-2 text-lg md:text-xl font-medium rounded-full inline-flex items-center gap-2" style={{
        backgroundColor: 'rgba(76, 175, 80, 0.15)',
        color: '#4caf50',
        border: '1px solid rgba(76, 175, 80, 0.3)'
      }}>
          {(() => {
            const amount = getMonthlyAmount(job.earningEstimate, job.location);
            const dollarCount = amount >= 18000 ? 3 : amount > 15000 ? 2 : 1;
            return (
              <span className="inline-flex" style={{ color: '#FFDD40' }}>
                {[...Array(dollarCount)].map((_, i) => <DollarSign key={i} className="w-4 h-4 -mx-0.5" />)}
              </span>
            );
          })()}
          {(() => {
            const formatted = formatEarningsMonthly(job.earningEstimate, job.location);
            const locationLower = asText(job.location).toLowerCase();
            const fallbackCurrency = locationLower.includes('canada') || locationLower.includes('toronto') || locationLower.includes('vancouver') || locationLower.includes('montreal') || locationLower.includes('calgary') || locationLower.includes('ottawa') ? 'CAD' : 'USD';
            const hasCurrency = /\b(CAD|USD)\b/i.test(formatted);
            const hasEst = /\*\s*Est\.?/i.test(formatted);
            return (
              <>
                {formatted}
                {!hasCurrency && <span className="ml-1 text-base opacity-80">{fallbackCurrency}</span>}
                {!hasEst && <span className="ml-1 text-base opacity-80">*Est.</span>}
              </>
            );
          })()}
          </span>}
        
        {/* Strategy Video Tag Button */}
        <button 
          onClick={() => setIsVideoOpen(!isVideoOpen)}
          className="px-4 py-2 text-lg md:text-xl font-medium rounded-full inline-flex items-center gap-2 transition-all duration-300 hover:scale-105 cursor-pointer group"
          style={{
            backgroundColor: isVideoOpen ? 'rgba(244, 201, 3, 0.25)' : 'rgba(244, 201, 3, 0.15)',
            color: '#F4C903',
            border: '1px solid rgba(244, 201, 3, 0.4)'
          }}
        >
          <div 
            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110"
            style={{
              background: 'linear-gradient(135deg, #F4C903, #FFE361)',
              boxShadow: '0 0 8px rgba(244, 201, 3, 0.5)'
            }}
          >
            <Play className="w-3 h-3 text-black ml-0.5" fill="black" />
          </div>
          <span className="text-white group-hover:text-[#F4C903] transition-colors">
            <span className="hidden md:inline">Strategy Guide</span>
            <span className="md:hidden">Video</span>
          </span>
          <span className="text-white/60 text-base">[20m]</span>
        </button>
      </div>

      {/* Strategy Video Player - Shows when expanded */}
      {isVideoOpen && <StrategyVideoPlayer onClose={() => setIsVideoOpen(false)} />}

      {/* Job Freshness Timeline */}
      <JobFreshnessGraph dateStr={job.date} />

      {/* Preview (always visible) */}
      {job.duties && <div className="mt-5">
          <p className="text-lg md:text-xl font-semibold uppercase tracking-wider mb-2" style={{
        color: '#FFDD40'
      }}>Duties</p>
          <DutiesText text={job.duties} />
        </div>}
      
      {/* Expanded Content */}
      <Collapse in={expanded}>
        <div className="mt-5 pt-5 border-t border-white/10 space-y-5">
          {job.requiredExperience && <div>
              <p className="text-lg md:text-xl font-semibold uppercase tracking-wider mb-2" style={{
            color: '#00d4ff'
          }}>Required Experience</p>
              <p className="text-xl md:text-2xl text-white">{job.requiredExperience}</p>
            </div>}
          {job.requiredSkills && <div>
              <p className="text-lg md:text-xl font-semibold uppercase tracking-wider mb-2" style={{
            color: '#00d4ff'
          }}>Required Skills</p>
              <p className="text-xl md:text-2xl text-white">{job.requiredSkills}</p>
            </div>}
          {job.additionalRequirements && <div>
              <p className="text-lg md:text-xl font-semibold uppercase tracking-wider mb-2" style={{
            color: '#00d4ff'
          }}>Additional Requirements</p>
              <p className="text-xl md:text-2xl text-white">{job.additionalRequirements}</p>
            </div>}
          {job.comments && <div>
              <p className="text-lg md:text-xl font-semibold uppercase tracking-wider mb-2" style={{
            color: '#00d4ff'
          }}>Comments</p>
              <p className="text-xl md:text-2xl text-white">{job.comments}</p>
            </div>}
          
          {((() => {
            const name = asText(job.recruiterName).trim();
            const email = asText(job.recruiterEmail).trim();
            const phone = asText(job.recruiterPhone).trim();
            const linkedIn = asText(job.recruiterLinkedIn).trim();
            return Boolean(name || (email && email.toLowerCase() !== 'n/a') || (phone && phone.toLowerCase() !== 'n/a') || linkedIn);
          })()) && <div className="pt-3 border-t border-white/10">
              <p className="text-lg md:text-xl font-semibold uppercase tracking-wider mb-3" style={{
            color: '#FFDD40'
          }}>Recruiter Contact</p>
              <div className="space-y-3">
                {asText(job.recruiterName).trim() && <p className="text-xl md:text-2xl font-semibold text-white">{job.recruiterName}</p>}
                <div className="flex flex-wrap items-center gap-3 md:gap-4">
                  {asText(job.recruiterEmail).trim().toLowerCase() !== 'n/a' && asText(job.recruiterEmail).trim() && <a href={`mailto:${job.recruiterEmail}`} className="inline-flex items-center gap-2 text-lg md:text-xl text-white hover:text-[#00d4ff] transition-colors">
                      <Mail className="w-5 h-5 text-[#00d4ff]" />
                      {job.recruiterEmail}
                    </a>}
                  {asText(job.recruiterPhone).trim().toLowerCase() !== 'n/a' && asText(job.recruiterPhone).trim() && <a href={`tel:${asText(job.recruiterPhone).replace(/[^0-9+\-]/g, '')}`} className="inline-flex items-center gap-2 text-lg md:text-xl text-white hover:text-[#00d4ff] transition-colors">
                      <Phone className="w-5 h-5 text-[#00d4ff]" />
                      {job.recruiterPhone}
                    </a>}
                  {asText(job.recruiterLinkedIn).trim().toLowerCase() !== 'n/a' && asText(job.recruiterLinkedIn).trim() && <a href={asText(job.recruiterLinkedIn).startsWith('http') ? job.recruiterLinkedIn : `https://${job.recruiterLinkedIn}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-lg md:text-xl text-white hover:text-[#00d4ff] transition-colors">
                      <Linkedin className="w-5 h-5 text-[#00d4ff]" />
                      LinkedIn
                    </a>}
                </div>
              </div>
            </div>}

        </div>
      </Collapse>
    </div>;
};

// Date Range Picker Component
const DateRangePicker: React.FC<{
  startDate: Date | undefined;
  endDate: Date | undefined;
  onStartChange: (date: Date | undefined) => void;
  onEndChange: (date: Date | undefined) => void;
}> = ({
  startDate,
  endDate,
  onStartChange,
  onEndChange
}) => {
  return <div className="flex gap-2 items-center">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className={cn("w-[115px] justify-start text-left font-medium bg-gray-800/80 border-[#FFDD40]/30 hover:bg-gray-700 hover:border-[#FFDD40] text-[#FFDD40] text-xs px-2.5 py-2 h-auto", !startDate && "text-[#FFDD40]/60")}>
            <Calendar className="mr-1.5 h-3.5 w-3.5 shrink-0" />
            {startDate ? format(startDate, "MMM d") : "Start"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 bg-[#0F2336] border border-[#FFDD40]/30 z-[100]" align="start">
          <CalendarComponent mode="single" selected={startDate} onSelect={onStartChange} initialFocus className="p-3 pointer-events-auto" />
        </PopoverContent>
      </Popover>
      <span className="text-[#FFDD40]/50 text-sm font-medium">→</span>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className={cn("w-[115px] justify-start text-left font-medium bg-gray-800/80 border-[#FFDD40]/30 hover:bg-gray-700 hover:border-[#FFDD40] text-[#FFDD40] text-xs px-2.5 py-2 h-auto", !endDate && "text-[#FFDD40]/60")}>
            <Calendar className="mr-1.5 h-3.5 w-3.5 shrink-0" />
            {endDate ? format(endDate, "MMM d") : "End"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 bg-[#0F2336] border border-[#FFDD40]/30 z-[100]" align="start">
          <CalendarComponent mode="single" selected={endDate} onSelect={onEndChange} initialFocus className="p-3 pointer-events-auto" />
        </PopoverContent>
      </Popover>
    </div>;
};
const JobAlertsPage: React.FC = () => {
  const [cachedJobs] = useState<JobData[] | null>(() => readJobCache());
  const [data, setData] = useState<JobData[]>(() => cachedJobs ?? []);
  const [loading, setLoading] = useState(() => !cachedJobs);
  const [error, setError] = useState<string | null>(null);
  const [orderBy, setOrderBy] = useState<keyof JobData>('date');
  const [order, setOrder] = useState<Order>('desc');

  // Filter states
  const [searchQuery, setSearchQuery] = useState(INITIAL_JOB_FILTERS.searchQuery);
  const [selectedCountry, setSelectedCountry] = useState<string>(INITIAL_JOB_FILTERS.selectedCountry);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([...INITIAL_JOB_FILTERS.selectedLocations]);
  const [selectedRoleType, setSelectedRoleType] = useState<string>(INITIAL_JOB_FILTERS.selectedRoleType);
  const [startDate, setStartDate] = useState<Date | undefined>(INITIAL_JOB_FILTERS.startDate);
  const [endDate, setEndDate] = useState<Date | undefined>(INITIAL_JOB_FILTERS.endDate);
  const [showFilters, setShowFilters] = useState(true);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [currentPage, setCurrentPage] = useState(INITIAL_JOB_FILTERS.currentPage);
  const [showStrategyModal, setShowStrategyModal] = useState(false);
  
  // New filter states
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [experienceFilter, setExperienceFilter] = useState<string>(INITIAL_JOB_FILTERS.experienceFilter);
  const [salaryFilter, setSalaryFilter] = useState<string>(INITIAL_JOB_FILTERS.salaryFilter);
  const [workTypeFilter, setWorkTypeFilter] = useState<string>(INITIAL_JOB_FILTERS.workTypeFilter);
  const [selectedSources, setSelectedSources] = useState<string[]>([...INITIAL_JOB_FILTERS.selectedSources]);
  const [filtersOpen, setFiltersOpen] = useState(true);


  // Role categorization helper
  const categorizeRole = (role: string): string => {
    const roleLower = asText(role).toLowerCase();
    if (roleLower.includes('fintech') || roleLower.includes('finance') || roleLower.includes('financial')) return 'FinTech';
    if (roleLower.includes('bi') || roleLower.includes('business intelligence') || roleLower.includes('data') || roleLower.includes('analytics')) return 'BI/Data';
    if (roleLower.includes('ai') || roleLower.includes('artificial') || roleLower.includes('machine learning') || roleLower.includes('ml')) return 'AI/ML';
    if (roleLower.includes('pm') || roleLower.includes('project manager') || roleLower.includes('product manager') || roleLower.includes('program')) return 'PM';
    return 'Other';
  };

  // Chart click handlers
  const handleRoleFilterClick = (roleType: string) => {
    setSelectedRoleType(roleType);
  };
  const handleCountryFilterClick = (country: string) => {
    setSelectedCountry(country);
  };
  const handleDateRangeClick = (start: Date, end: Date) => {
    setStartDate(start);
    setEndDate(end);
  };
  const isMobile = useMediaQuery('(max-width:768px)');
  const fetchData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const response = await fetch(CSV_URL + '&t=' + Date.now());
      if (!response.ok) throw new Error('Failed to fetch data');
      const csvText = await response.text();
      const parsedData = parseCSV(csvText);
      setData(parsedData);
      writeJobCache(parsedData);
      setError(null);
    } catch (err) {
      console.error('Fetch error:', err);
      // Silent background refresh must never break a cached view
      if (!silent) setError(err instanceof Error ? err.message : 'Failed to load job data');
    } finally {
      if (!silent) setLoading(false);
    }
  };
  useEffect(() => {
    // Cached visitors: revalidate silently in the background, keeping their page intact
    fetchData(Boolean(cachedJobs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Taste-first preview gate: do not auto-unlock on mount; modal opens only after previewing top 3 live roles.
  const boardUnlocked = useJobBoardUnlocked();
  const gateSentinelRef = useRef<HTMLDivElement | null>(null);
  const hasAutoTriggeredModalRef = useRef(false);

  // KAN-514: navy logo theme applies to the Job Board page only.
  useEffect(() => {
    document.body.classList.add('job-board-theme');
    return () => document.body.classList.remove('job-board-theme');
  }, []);
  const handleSort = (property: keyof JobData) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };

  // Extract unique locations, cities, role types, and sources from data
  const {
    countries,
    locations,
    cities,
    citiesByCountry,
    uniqueRoleTypes,
    uniqueSources
  } = useMemo(() => {
    const countrySet = new Set<string>();
    const locationSet = new Set<string>();
    const citySet = new Set<string>();
    const cityCountriesMap = new Map<string, Set<string>>();
    const roleTypeSet = new Set<string>();
    
    data.forEach(job => {
      // Extract role type
      roleTypeSet.add(categorizeRole(job.role));
      
      // Extract city from the work type / location description (e.g. "Hybrid - Toronto, ON")
      const city = extractCity(job.workType, job.location, job.comments);
      if (city) {
        citySet.add(city);
        // Track which countries each city belongs to (for cascading City dropdown)
        const country = isCanadaLocation(job.location, job.source) ? 'Canada' : normalizeCountry(job.location, job.source);
        if (country) {
          const set = cityCountriesMap.get(city) ?? new Set<string>();
          set.add(country);
          cityCountriesMap.set(city, set);
        }
      }
      
      if (job.location) {
        locationSet.add(job.location);
        const country = isCanadaLocation(job.location, job.source) ? 'Canada' : normalizeCountry(job.location, job.source);
        if (country) {
          countrySet.add(country);
        }
      }
    });
    return {
      countries: Array.from(countrySet).sort(),
      locations: Array.from(locationSet).sort(),
      cities: Array.from(citySet).sort(),
      citiesByCountry: cityCountriesMap,
      uniqueRoleTypes: Array.from(roleTypeSet).sort(),
      // Merge canonical sources with any additional sources found in the data
      uniqueSources: getUniqueJobSources(data, Object.keys(sourceDescriptions))
    };
  }, [data]);

  // Cities available for the selected country (cascading City dropdown)
  const availableCities = useMemo(() => {
    const list = selectedCountry === 'all'
      ? cities
      : Array.from(citiesByCountry.entries())
          .filter(([, countrySet]) => selectedCountry === 'Other'
            ? Array.from(countrySet).some(c => c !== 'Canada' && c !== 'USA')
            : countrySet.has(selectedCountry))
          .map(([city]) => city)
          .sort();
    return list.filter(city => city !== 'Canada');
  }, [cities, citiesByCountry, selectedCountry]);

  // Country dropdown options, including the "Other" bucket the chart uses
  const countryOptions = useMemo(() => buildCountryFilterOptions(countries), [countries]);

  const getCityOptionLabel = (value: string): string => {
    if (value === ONTARIO_REMOTE_UNLISTED_VALUE) return 'Ontario, Remote & City Not Listed';
    if (value === CITY_NOT_LISTED_VALUE) return 'City Not Listed';
    return value;
  };

  // Prune city selections that no longer apply when the selected country changes
  useEffect(() => {
    if (selectedLocations.length === 0) return;
    const pruned = selectedLocations.filter(loc => {
      if (loc === CITY_NOT_LISTED_VALUE) return true;
      if (loc === ONTARIO_REMOTE_UNLISTED_VALUE) {
        return selectedCountry === 'Canada' || selectedCountry === 'all';
      }
      if (loc === 'Remote' && (selectedCountry === 'Canada' || selectedCountry === 'all')) return true;
      if (data.length === 0) return true;
      return availableCities.includes(loc);
    });
    if (pruned.length !== selectedLocations.length) {
      setSelectedLocations(pruned);
    }
  }, [data.length, selectedCountry, selectedLocations, availableCities]);

  const filteredAndSortedData = useMemo(() => {
    let filtered = [...data];

    // Search filter (Role, Duties, Company)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(row => asText(row.role).toLowerCase().includes(query) || asText(row.duties).toLowerCase().includes(query) || asText(row.company).toLowerCase().includes(query));
    }

    // Role type filter (from chart click or dropdown)
    if (selectedRoleType !== 'all') {
      filtered = filtered.filter(row => categorizeRole(row.role) === selectedRoleType);
    }

    // Country filter
    if (selectedCountry !== 'all') {
      filtered = filtered.filter(row => {
        if (selectedCountry === 'Canada') {
          return isCanadaLocation(row.location, row.source);
        }
        if (selectedCountry === 'Other') {
          return !isCanadaLocation(row.location, row.source) && normalizeCountry(row.location, row.source) !== 'USA';
        }
        return normalizeCountry(row.location, row.source) === selectedCountry;
      });
    }

    // Location filter (multi-select supporting exact cities, Remote, City Not Listed, and Ontario preset)
    if (selectedLocations.length > 0) {
      filtered = filtered.filter(row => matchesCityFilters(row, selectedLocations));
    }
    
    // Experience filter
    if (experienceFilter !== 'all') {
      filtered = filtered.filter(row => {
        const years = parseExperienceYears(row.requiredExperience, row.role);
        
        if (experienceFilter === 'less5') {
          return years < 5;
        } else if (experienceFilter === 'more5') {
          return years >= 5;
        }
        return true;
      });
    }
    
    // Salary filter (uses converted monthly amount)
    if (salaryFilter !== 'all') {
      filtered = filtered.filter(row => {
        const amount = getMonthlyAmount(row.earningEstimate, row.location);
        
        if (salaryFilter === 'less15') {
          return amount <= 15000;
        } else if (salaryFilter === '15to18') {
          return amount > 15000 && amount < 18000;
        } else if (salaryFilter === 'more18') {
          return amount >= 18000;
        }
        return true;
      });
    }
    
    // Work type filter (by normalized work mode)
    if (workTypeFilter !== 'all') {
      filtered = filtered.filter(row => {
        const workMode = normalizeWorkMode(row.workType);
        if (workTypeFilter === 'remote') {
          return workMode === 'Remote';
        } else if (workTypeFilter === 'hybrid') {
          return workMode === 'Hybrid';
        } else if (workTypeFilter === 'onsite') {
          return workMode === 'On-site';
        }
        return true;
      });
    }
    
    // Sources filter (multi-select)
    if (selectedSources.length > 0) {
      filtered = filtered.filter(row => matchesJobSources(row, selectedSources));
    }

    // Date range filter
    if (startDate || endDate) {
      filtered = filtered.filter(row => {
        const jobDate = parseDate(row.date);
        if (!jobDate) return true; // Include jobs without valid dates

        if (startDate && endDate) {
          return isWithinInterval(jobDate, {
            start: startDate,
            end: endDate
          });
        } else if (startDate) {
          return jobDate >= startDate;
        } else if (endDate) {
          return jobDate <= endDate;
        }
        return true;
      });
    }

    // Sort
    // Original CSV row order, used to break date ties (newest appended row wins)
    const originalIndex = new Map(data.map((job, i) => [job, i] as const));
    filtered.sort((a, b) => {
      const aValue = a[orderBy];
      const bValue = b[orderBy];
      
      // Skip sorting if companyInfo field (array type)
      if (orderBy === 'companyInfo') return 0;
      
      if (orderBy === 'date') {
        const dateA = parseDate(aValue as string)?.getTime() || 0;
        const dateB = parseDate(bValue as string)?.getTime() || 0;
        if (dateA !== dateB) return order === 'asc' ? dateA - dateB : dateB - dateA;
        // Tied dates: newest appended CSV row first so fresh scrapes stay on top
        return (originalIndex.get(b) ?? 0) - (originalIndex.get(a) ?? 0);
      }
      
      const aStr = asText(aValue);
      const bStr = asText(bValue);
      return order === 'asc' ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
    });
    return filtered;
  }, [data, orderBy, order, searchQuery, selectedRoleType, selectedCountry, selectedLocations, startDate, endDate, experienceFilter, salaryFilter, workTypeFilter, selectedSources]);

  // Pagination + "Taste First, Gate Second" preview slice
  const isPreviewGated = !boardUnlocked && filteredAndSortedData.length > PREVIEW_JOB_LIMIT;
  const totalPages = Math.ceil(filteredAndSortedData.length / ITEMS_PER_PAGE);
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredAndSortedData.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredAndSortedData, currentPage]);
  const visibleJobs = useMemo(
    () => (isPreviewGated ? paginatedData.slice(0, PREVIEW_JOB_LIMIT) : paginatedData),
    [isPreviewGated, paginatedData]
  );
  const blurredTeaserJobs = useMemo(
    () => (isPreviewGated ? paginatedData.slice(PREVIEW_JOB_LIMIT, PREVIEW_JOB_LIMIT + 2) : []),
    [isPreviewGated, paginatedData]
  );

  // Trigger the unlock modal once when an un-unlocked visitor scrolls past the top 3 live contracts.
  useEffect(() => {
    if (!isPreviewGated || loading) return;
    if (hasAutoTriggeredModalRef.current) return;

    let isIntersecting = false;
    const maybeOpenModal = () => {
      if (hasAutoTriggeredModalRef.current || !isIntersecting || window.scrollY < 200) return;
      try {
        if (sessionStorage.getItem(JOB_BOARD_MODAL_DISMISSED_KEY) === "1") return;
      } catch {
        // Ignore private browsing storage errors.
      }
      hasAutoTriggeredModalRef.current = true;
      openJobBoardModal();
    };

    const el = gateSentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        isIntersecting = entries.some((entry) => entry.isIntersecting);
        maybeOpenModal();
      },
      { threshold: 0.15 }
    );
    observer.observe(el);

    const onScroll = () => maybeOpenModal();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [isPreviewGated, loading, viewMode, isMobile]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedRoleType, selectedCountry, selectedLocations, startDate, endDate, experienceFilter, salaryFilter, workTypeFilter, selectedSources]);

  // Clamp: when the data shrinks (refresh or tighter filters) so the current page
  // no longer exists, fall back to page 1 instead of rendering a blank list.
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  
  // Toggle source selection
  const toggleSource = (source: string) => {
    setSelectedSources(prev => 
      prev.includes(source) 
        ? prev.filter(s => s !== source)
        : [...prev, source]
    );
  };

  // Toggle city selection
  const toggleLocation = (location: string) => {
    setSelectedLocations(prev =>
      prev.includes(location)
        ? prev.filter(l => l !== location)
        : [...prev, location]
    );
  };
  
  // KAN-444: how many filters are narrowing the feed right now. Drives the
  // "N Active" badge and the mobile "Clear All Filters" shortcut.
  const activeFilterCount = useMemo(() => countActiveJobFilters({
    searchQuery,
    selectedRoleType,
    selectedCountry,
    selectedLocations,
    experienceFilter,
    salaryFilter,
    workTypeFilter,
    selectedSources,
    startDate,
    endDate
  }), [searchQuery, selectedRoleType, selectedCountry, selectedLocations, experienceFilter, salaryFilter, workTypeFilter, selectedSources, startDate, endDate]);

  const clearFilters = () => {
    const next = clearedJobFilters();
    setSearchQuery(next.searchQuery);
    setSelectedRoleType(next.selectedRoleType);
    setSelectedCountry(next.selectedCountry);
    setSelectedLocations(next.selectedLocations);
    setStartDate(next.startDate);
    setEndDate(next.endDate);
    setExperienceFilter(next.experienceFilter);
    setSalaryFilter(next.salaryFilter);
    setWorkTypeFilter(next.workTypeFilter);
    setSelectedSources(next.selectedSources);
    setCurrentPage(next.currentPage);
  };

  const renderInlineUnlockGate = () => (
    <div
      ref={gateSentinelRef}
      data-testid="job-board-inline-gate"
      className="volumetric-glass job-board-navy-card rounded-2xl p-6 md:p-8 text-center border border-[#FFDD40]/45 shadow-[0_0_40px_rgba(255,221,64,0.12)] my-6"
    >
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFDD40]/40 bg-[#FFDD40]/15 px-3.5 py-1 text-xs font-bold tracking-wider uppercase text-[#FFDD40] mb-3">
        <Lock className="w-3.5 h-3.5" />
        Free Instant Unlock
      </div>
      <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">
        Unlock All {filteredAndSortedData.length} Live Contracts + Direct Recruiter Links
      </h2>
      <p className="text-sm md:text-base text-slate-200/90 max-w-2xl mx-auto mb-5 leading-relaxed">
        You just previewed the top 3 live contracts above. Enter your first name and email to unlock every &lt;48hr contract across 19 North American recruiting agencies and Hassan&rsquo;s Recruiter Network - 100% free forever, no credit card required.
      </p>
      <button
        type="button"
        onClick={() => openJobBoardModal()}
        className="btn-executive-gold px-7 py-3.5 font-bold text-base inline-flex items-center gap-2 cursor-pointer"
      >
        <Lock className="w-4 h-4" />
        Unlock All {filteredAndSortedData.length} Contracts (Free)
      </button>
    </div>
  );

  return <div className="min-h-screen overflow-x-hidden flex flex-col">
      <TopNav />
      
      <main className="flex-1 px-4 md:px-6 pb-6 pt-16">
        <AcademyBannerCard className="job-board-navy-card mb-6" />

        {/* Network Health Control Panel */}
        <NetworkHealthPanel jobs={data} />

        {/* Header Section */}
        <div className="volumetric-glass rounded-3xl p-6 md:p-10 mb-6">
          <h1 className="text-3xl md:text-5xl font-bold mb-3 text-[#F2C94C] leading-tight">
            Data &amp; AI Orchestration PM Consulting Contracts Job Board
          </h1>
          <p className="text-slate-100 text-lg md:text-xl mb-4">
            The Most Comprehensive Data &amp; AI Orchestration PM Consulting Contracts Job Board in North America
          </p>
          <div className="mb-5">
            <span className="inline-flex items-center gap-2 rounded-lg border border-amber-300/35 bg-amber-400/10 px-3.5 py-2 text-sm md:text-base font-medium text-amber-200">
              <span>⚠️ Skip roles older than 48 hours - recruiters submit top candidates within this window.</span>
            </span>
          </div>

          {/* Search Bar - Inside Header */}
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-sky-200/70" />
            <input 
              type="text" 
              placeholder="Search by Role, Duties, or Company..." 
              value={searchQuery} 
              onChange={e => setSearchQuery(e.target.value)} 
              className="w-full pl-12 pr-4 py-3.5 rounded-[10px] bg-[#041022]/40 backdrop-blur-md border border-white/25 text-white placeholder:text-slate-300/60 focus:outline-none focus:bg-[#071a33]/55 focus:border-sky-300/80 focus:ring-2 focus:ring-sky-400/25 transition-colors text-base shadow-[inset_0_2px_6px_rgba(0,0,0,0.42),0_1px_0_rgba(255,255,255,0.16)]" 
            />
          </div>

          {/* CTA Buttons */}
          <div className="text-center">
            <div className="flex flex-wrap gap-4 justify-center items-center">
              <a href="/book-session" className="btn-executive-gold inline-flex items-center px-7 py-3.5 font-bold text-base">
                <CalendarCheck className="w-5 h-5 mr-2 shrink-0" />
                Free 10-Min $10k/mo Path Call
              </a>
            </div>
            <p className="text-sm md:text-base mt-3.5 text-slate-200/90 max-w-2xl mx-auto">
              Map your career pivot and discover if my Data &amp; AI Orchestration PM Consultant Academy can help you land these roles - a personal one-on-one call with me
            </p>
          </div>
        </div>

        {/* Strategy Session Modal */}
        <Dialog open={showStrategyModal} onOpenChange={setShowStrategyModal}>
          <DialogContent className="volumetric-glass border-sky-300/30 max-w-md">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-[#F2C94C]">
                Discuss your AI-Proof Pivot: Certs, Tools, $10k/mo Gigs
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <p className="text-slate-200/90">
                Book a free 30-minute strategy session to discuss your career pivot, certification paths, and how to land these high-paying consulting gigs.
              </p>
              <a href="/book-session" className="btn-executive-gold flex items-center justify-center w-full px-6 py-3.5 font-bold text-center">
                <CalendarCheck className="inline-block w-5 h-5 mr-2" />
                Schedule on Calendly
              </a>
            </div>
          </DialogContent>
        </Dialog>

        {/* Analytics Section - Collapsible (Above Filters) */}
        {!loading && data.length > 0 && (
          <Collapsible open={showAnalytics} onOpenChange={setShowAnalytics} className="mb-6">
            <div className="volumetric-glass rounded-2xl overflow-hidden">
              <CollapsibleTrigger asChild>
                <button className="w-full flex items-center justify-between p-4 md:p-5 hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-3">
                    <BarChart3 className="w-5 h-5" style={{ color: '#00d4ff' }} />
                    <span className="text-lg font-bold" style={{ color: '#00d4ff' }}>
                      Analytics Dashboard
                    </span>
                  </div>
                  {showAnalytics ? (
                    <ChevronUp className="w-5 h-5" style={{ color: '#00d4ff' }} />
                  ) : (
                    <ChevronDown className="w-5 h-5" style={{ color: '#00d4ff' }} />
                  )}
                </button>
              </CollapsibleTrigger>
              
              <CollapsibleContent>
                <div className="px-4 pb-5 md:px-5 md:pb-6 border-t border-white/10">
                  <div className="mt-4">
                    <JobAnalyticsCharts 
                      data={data} 
                      onRoleFilterClick={handleRoleFilterClick} 
                      onCountryFilterClick={handleCountryFilterClick} 
                      onDateRangeClick={handleDateRangeClick} 
                    />
                  </div>
                </div>
              </CollapsibleContent>
            </div>
          </Collapsible>
        )}

        {/* Filters Section - Collapsible (Below Analytics, Above Job List) */}
        {!loading && data.length > 0 && (
          <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen} className="mb-6">
            <div className="volumetric-glass job-board-navy-glass-filter rounded-2xl overflow-hidden">
              <CollapsibleTrigger asChild>
                <button className="w-full flex items-center justify-between p-5 md:p-6 hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-3">
                    <Filter className="w-6 h-6" style={{ color: '#FFDD40' }} />
                    <span className="text-xl md:text-2xl font-bold" style={{ color: '#FFDD40' }}>
                      Filters
                    </span>
                    {activeFilterCount > 0 && (
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-[#FFDD40]/20 text-[#FFDD40]">
                        {activeFilterCount} Active
                      </span>
                    )}
                    <span className="text-sm text-white/60 ml-2">
                      {filteredAndSortedData.length} job{filteredAndSortedData.length !== 1 ? 's' : ''} found
                    </span>
                  </div>
                  {filtersOpen ? (
                    <ChevronUp className="w-6 h-6" style={{ color: '#FFDD40' }} />
                  ) : (
                    <ChevronDown className="w-6 h-6" style={{ color: '#FFDD40' }} />
                  )}
                </button>
              </CollapsibleTrigger>
              
              <CollapsibleContent>
                <div className="px-5 pb-6 md:px-6 md:pb-8 border-t border-white/10 space-y-5 pt-5">
                  
                  {/* Filter Grid - Responsive */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Sources Multi-Select - First/Prominent - Full width mobile, 2 cols on md+ */}
                    <div className="flex flex-col gap-1.5 col-span-1 md:col-span-2">
                      <label className="text-sm font-bold text-[#FFDD40] flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        Sources
                      </label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button 
                            variant="outline" 
                            className={cn(
                              "w-full justify-between px-4 py-3 h-11 rounded-xl bg-[#0F2336] border-white/20 hover:bg-[#17334F] hover:border-[#FFDD40]/50 text-sm transition-colors",
                              selectedSources.length > 0 
                                ? "border-[#FFDD40]/40 text-white" 
                                : "text-white"
                            )}
                          >
                            <span className={cn(
                              "truncate transition-colors",
                              selectedSources.length > 0 
                                ? "text-[#FFDD40] font-semibold md:text-white md:font-medium" 
                                : "text-white font-medium"
                            )}>
                              {selectedSources.length === 0 
                                ? 'All Sources' 
                                : selectedSources.length <= 2
                                  ? selectedSources.map(getSourceDisplayName).join(', ')
                                  : `${selectedSources.length} selected`
                              }
                            </span>
                            <ChevronDown className={cn(
                              "w-4 h-4 ml-2 shrink-0 transition-colors",
                              selectedSources.length > 0 ? "text-[#FFDD40] opacity-80 md:text-white md:opacity-50" : "text-white opacity-50"
                            )} />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[320px] p-0 bg-[#0F2336] border border-white/20 z-[100]" align="start">
                          <Command className="bg-transparent">
                            <CommandInput placeholder="Search sources..." className="border-b border-white/10" />
                            <CommandList>
                              <CommandEmpty>No sources found.</CommandEmpty>
                              <CommandGroup>
                                {/* Clear All option */}
                                {selectedSources.length > 0 && (
                                  <CommandItem
                                    onSelect={() => setSelectedSources([])}
                                    className="cursor-pointer text-white/70 hover:text-white"
                                  >
                                    <X className="w-4 h-4 mr-2" />
                                    Clear selection ({selectedSources.length})
                                  </CommandItem>
                                )}
                                {/* Hassan's Recruiter Network pinned first */}
                                {uniqueSources.filter(s => s === "Hassan's recruiter Network").map(source => {
                                  const description = sourceDescriptions[source] || `Staffing agency providing professional recruitment services.`;
                                  const isSelected = selectedSources.includes(source);
                                  return (
                                    <CommandItem
                                      key={source}
                                      keywords={[source, getSourceDisplayName(source)]}

                                      onSelect={() => toggleSource(source)}
                                      className="cursor-pointer hover:bg-cyan-500/20 data-[selected=true]:bg-cyan-500/20 flex-col items-start gap-1 py-2"
                                    >
                                      <div className="flex items-center gap-2 w-full">
                                        <Checkbox
                                          checked={isSelected}
                                          className="border-white/30 data-[state=checked]:bg-[#FFDD40] data-[state=checked]:border-[#FFDD40]"
                                        />
                                        <span className="font-medium" style={{ color: '#FFDD40' }}>{getSourceDisplayName(source)}</span>
                                      </div>
                                      {isSelected && (
                                        <p className="text-white/50 text-xs pl-6 leading-relaxed">{description}</p>
                                      )}
                                    </CommandItem>
                                  );
                                })}
                                {/* All other sources in existing alpha order */}
                                {uniqueSources.filter(s => s !== "Hassan's recruiter Network").map(source => {
                                  const description = sourceDescriptions[source] || `Staffing agency providing professional recruitment services.`;
                                  const isSelected = selectedSources.includes(source);
                                  return (
                                    <CommandItem
                                      key={source}
                                      keywords={[source, getSourceDisplayName(source)]}

                                      onSelect={() => toggleSource(source)}
                                      className="cursor-pointer hover:bg-cyan-500/20 data-[selected=true]:bg-cyan-500/20 flex-col items-start gap-1 py-2"
                                    >
                                      <div className="flex items-center gap-2 w-full">
                                        <Checkbox
                                          checked={isSelected}
                                          className="border-white/30 data-[state=checked]:bg-[#FFDD40] data-[state=checked]:border-[#FFDD40]"
                                        />
                                        <span className="text-white font-medium">{getSourceDisplayName(source)}</span>
                                      </div>
                                      {isSelected && (
                                        <p className="text-white/50 text-xs pl-6 leading-relaxed">{description}</p>
                                      )}
                                    </CommandItem>
                                  );
                                })}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                    
                    {/* Country Filter */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-white/60 flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        Country
                      </label>
                      <select 
                        value={selectedCountry} 
                        onChange={e => setSelectedCountry(e.target.value)} 
                        className="px-4 py-3 h-11 rounded-xl bg-[#0F2336] border border-white/20 text-white text-sm focus:outline-none focus:border-[#FFDD40]/50 transition-colors cursor-pointer"
                      >
                      {countryOptions.map(option => (
                        <option key={option.value} value={option.value} className="bg-[#0F2336] text-white">{option.label}</option>
                      ))}
                      </select>
                    </div>
                    
                    {/* City Multi-Select */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-white/60 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        City
                      </label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-between px-4 py-3 h-11 rounded-xl bg-[#0F2336] border-white/20 hover:bg-[#17334F] hover:border-[#FFDD40]/50 text-sm transition-colors",
                              selectedLocations.length > 0
                                ? "border-[#FFDD40]/40 text-white"
                                : "text-white"
                            )}
                          >
                            <span className={cn(
                              "truncate transition-colors",
                              selectedLocations.length > 0
                                ? "text-[#FFDD40] font-semibold md:text-white md:font-medium"
                                : "text-white font-medium"
                            )}>
                              {selectedLocations.length === 0
                                ? 'All Cities & Remote'
                                : selectedLocations.length <= 2
                                  ? selectedLocations.map(getCityOptionLabel).join(', ')
                                  : `${selectedLocations.length} selected`
                              }
                            </span>
                            <ChevronDown className={cn(
                              "w-4 h-4 ml-2 shrink-0 transition-colors",
                              selectedLocations.length > 0 ? "text-[#FFDD40] opacity-80 md:text-white md:opacity-50" : "text-white opacity-50"
                            )} />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[300px] p-0 bg-[#0F2336] border border-white/20 z-[100]" align="start">
                          <Command className="bg-transparent">
                            <CommandInput placeholder="Search cities..." className="border-b border-white/10" />
                            <CommandList>
                              <CommandEmpty>No cities found.</CommandEmpty>
                              <CommandGroup>
                                {selectedLocations.length > 0 && (
                                  <CommandItem
                                    onSelect={() => setSelectedLocations([])}
                                    className="cursor-pointer text-white/70 hover:text-white"
                                  >
                                    <X className="w-4 h-4 mr-2" />
                                    Clear selection ({selectedLocations.length})
                                  </CommandItem>
                                )}
                                {/* Pinned quick options */}
                                {(availableCities.includes('Remote') || selectedCountry === 'Canada' || selectedCountry === 'all') && (
                                  <CommandItem
                                    key="Remote"
                                    keywords={['Remote', 'Work from home', 'WFH']}
                                    onSelect={() => toggleLocation('Remote')}
                                    className="cursor-pointer hover:bg-cyan-500/20 data-[selected=true]:bg-cyan-500/20 py-2"
                                  >
                                    <div className="flex items-center gap-2 w-full">
                                      <Checkbox
                                        checked={selectedLocations.includes('Remote')}
                                        className="border-white/30 data-[state=checked]:bg-[#FFDD40] data-[state=checked]:border-[#FFDD40]"
                                      />
                                      <span className="font-medium" style={{ color: '#FFDD40' }}>Remote</span>
                                    </div>
                                  </CommandItem>
                                )}
                                <CommandItem
                                  key={CITY_NOT_LISTED_VALUE}
                                  keywords={['City Not Listed', 'Unlisted', 'No city']}
                                  onSelect={() => toggleLocation(CITY_NOT_LISTED_VALUE)}
                                  className="cursor-pointer hover:bg-cyan-500/20 data-[selected=true]:bg-cyan-500/20 py-2"
                                >
                                  <div className="flex items-center gap-2 w-full">
                                    <Checkbox
                                      checked={selectedLocations.includes(CITY_NOT_LISTED_VALUE)}
                                      className="border-white/30 data-[state=checked]:bg-[#FFDD40] data-[state=checked]:border-[#FFDD40]"
                                    />
                                    <span className="font-medium text-white">City Not Listed</span>
                                  </div>
                                </CommandItem>
                                {(selectedCountry === 'Canada' || selectedCountry === 'all') && (
                                  <CommandItem
                                    key={ONTARIO_REMOTE_UNLISTED_VALUE}
                                    keywords={['Ontario', 'Remote', 'City Not Listed', 'GTA']}
                                    onSelect={() => toggleLocation(ONTARIO_REMOTE_UNLISTED_VALUE)}
                                    className="cursor-pointer hover:bg-cyan-500/20 data-[selected=true]:bg-cyan-500/20 py-2"
                                  >
                                    <div className="flex items-center gap-2 w-full">
                                      <Checkbox
                                        checked={selectedLocations.includes(ONTARIO_REMOTE_UNLISTED_VALUE)}
                                        className="border-white/30 data-[state=checked]:bg-[#FFDD40] data-[state=checked]:border-[#FFDD40]"
                                      />
                                      <span className="font-medium text-white">Ontario, Remote &amp; City Not Listed</span>
                                    </div>
                                  </CommandItem>
                                )}
                                {availableCities.filter(c => c !== 'Remote').map(city => {
                                  const isSelected = selectedLocations.includes(city);
                                  return (
                                    <CommandItem
                                      key={city}
                                      keywords={[city]}
                                      onSelect={() => toggleLocation(city)}
                                      className="cursor-pointer hover:bg-cyan-500/20 data-[selected=true]:bg-cyan-500/20 py-2"
                                    >
                                      <div className="flex items-center gap-2 w-full">
                                        <Checkbox
                                          checked={isSelected}
                                          className="border-white/30 data-[state=checked]:bg-[#FFDD40] data-[state=checked]:border-[#FFDD40]"
                                        />
                                        <span className="text-white font-medium">{city}</span>
                                      </div>
                                    </CommandItem>
                                  );
                                })}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                    
                    {/* Experience Filter */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-white/60 flex items-center gap-1">
                        <Briefcase className="w-3 h-3" />
                        Experience
                      </label>
                      <select 
                        value={experienceFilter} 
                        onChange={e => setExperienceFilter(e.target.value)} 
                        className="px-4 py-3 h-11 rounded-xl bg-[#0F2336] border border-white/20 text-white text-sm focus:outline-none focus:border-[#FFDD40]/50 transition-colors cursor-pointer"
                      >
                        <option value="all" className="bg-[#0F2336] text-white">All Experience</option>
                        <option value="less5" className="bg-[#0F2336] text-white">&lt; 5 Years</option>
                        <option value="more5" className="bg-[#0F2336] text-white">≥ 5 Years</option>
                      </select>
                    </div>
                    
                    {/* Salary Filter */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-white/60 flex items-center gap-1">
                        <DollarSign className="w-3 h-3" style={{ color: '#FFDD40' }} />
                        Salary Range
                      </label>
                      <select 
                        value={salaryFilter} 
                        onChange={e => setSalaryFilter(e.target.value)} 
                        className="px-4 py-3 h-11 rounded-xl bg-[#0F2336] border border-white/20 text-white text-sm focus:outline-none focus:border-[#FFDD40]/50 transition-colors cursor-pointer"
                      >
                        <option value="all" className="bg-[#0F2336] text-white">All Salaries</option>
                        <option value="less15" className="bg-[#0F2336] text-white">≤ $15k/mo</option>
                        <option value="15to18" className="bg-[#0F2336] text-white">$15k - $18k/mo</option>
                        <option value="more18" className="bg-[#0F2336] text-white">≥ $18k/mo</option>
                      </select>
                    </div>
                    
                    {/* Work Type Filter */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-white/60 flex items-center gap-1">
                        <Home className="w-3 h-3" />
                        Work Type
                      </label>
                      <select 
                        value={workTypeFilter} 
                        onChange={e => setWorkTypeFilter(e.target.value)} 
                        className="px-4 py-3 h-11 rounded-xl bg-[#0F2336] border border-white/20 text-white text-sm focus:outline-none focus:border-[#FFDD40]/50 transition-colors cursor-pointer"
                      >
                        <option value="all" className="bg-[#0F2336] text-white">All Types</option>
                        <option value="remote" className="bg-[#0F2336] text-white">Remote</option>
                        <option value="hybrid" className="bg-[#0F2336] text-white">Hybrid</option>
                        <option value="onsite" className="bg-[#0F2336] text-white">On-site</option>
                      </select>
                    </div>
                    
                    {/* Role Type Dropdown */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-white/60 flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        Role Type
                      </label>
                      <select 
                        value={selectedRoleType} 
                        onChange={e => setSelectedRoleType(e.target.value)} 
                        className="px-4 py-3 h-11 rounded-xl bg-[#0F2336] border border-white/20 text-white text-sm focus:outline-none focus:border-[#FFDD40]/50 transition-colors cursor-pointer"
                      >
                        <option value="all" className="bg-[#0F2336] text-white">All Roles</option>
                        {uniqueRoleTypes.map(role => (
                          <option key={role} value={role} className="bg-[#0F2336] text-white">{role}</option>
                        ))}
                      </select>
                    </div>
                    
                    {/* Date Range */}
                    <div className="flex flex-col gap-1.5 md:col-span-2 lg:col-span-1">
                      <label className="text-xs text-white/60">Date Range</label>
                      <DateRangePicker 
                        startDate={startDate} 
                        endDate={endDate} 
                        onStartChange={setStartDate} 
                        onEndChange={setEndDate} 
                      />
                    </div>
                  </div>
                  
                  {/* Action Row */}
                  <div className="flex gap-3 flex-wrap items-center justify-between pt-3">
                    <div className="flex gap-3 items-center flex-wrap">
                      <button 
                        onClick={() => {
                          try {
                            localStorage.removeItem(JOB_CACHE_KEY);
                          } catch {
                            /* ignore */
                          }
                          setCurrentPage(1);
                          fetchData();
                        }} 

                        disabled={loading} 
                        className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white transition-colors flex items-center gap-2 font-medium shadow-lg shadow-cyan-500/25"
                      >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                      </button>
                      <button 
                        onClick={clearFilters} 
                        className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-foreground hover:border-[#FFDD40]/50 transition-colors font-medium"
                      >
                        Clear Filters
                      </button>
                      
                      {/* View Mode Toggle */}
                      <div className="flex rounded-xl overflow-hidden border border-white/20">
                        <button 
                          onClick={() => setViewMode('card')}
                          className={`px-4 py-2.5 flex items-center gap-2 text-sm font-medium transition-all ${viewMode === 'card' ? 'text-black' : 'bg-[#0F2336] text-white hover:bg-[#17334F]'}`}
                          style={viewMode === 'card' ? { backgroundColor: '#FFDD40' } : {}}
                        >
                          <LayoutGrid className="w-4 h-4" />
                          Card
                        </button>
                        <button 
                          onClick={() => setViewMode('table')}
                          className={`px-4 py-2.5 flex items-center gap-2 text-sm font-medium transition-all ${viewMode === 'table' ? 'text-black' : 'bg-[#0F2336] text-white hover:bg-[#17334F]'}`}
                          style={viewMode === 'table' ? { backgroundColor: '#FFDD40' } : {}}
                        >
                          <TableIcon className="w-4 h-4" />
                          Table
                        </button>
                      </div>
                    </div>
                    
                    {/* Active Filters Display */}
                    {(selectedCountry !== 'all' || selectedLocations.length > 0 || selectedRoleType !== 'all' || selectedSources.length > 0) && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {selectedCountry !== 'all' && (
                          <span className="px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1" style={{
                            backgroundColor: 'rgba(255, 221, 64, 0.2)',
                            color: '#FFDD40'
                          }}>
                            {selectedCountry}
                            <button onClick={() => setSelectedCountry('all')} className="ml-1 hover:opacity-70" aria-label="Remove country filter">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                        {selectedLocations.length > 0 && (
                          <span className="px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1" style={{
                            backgroundColor: 'rgba(255, 221, 64, 0.2)',
                            color: '#FFDD40'
                          }}>
                            {selectedLocations.length === 1
                              ? getCityOptionLabel(selectedLocations[0])
                              : `${selectedLocations.length} cities`}
                            <button onClick={() => setSelectedLocations([])} className="ml-1 hover:opacity-70" aria-label="Remove city filter">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                        {selectedRoleType !== 'all' && (
                          <span className="px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1" style={{
                            backgroundColor: 'rgba(255, 221, 64, 0.2)',
                            color: '#FFDD40'
                          }}>
                            {selectedRoleType}
                            <button onClick={() => setSelectedRoleType('all')} className="ml-1 hover:opacity-70" aria-label="Remove role type filter">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                        {selectedSources.length > 0 && (
                          <span className="px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1" style={{
                            backgroundColor: 'rgba(255, 221, 64, 0.2)',
                            color: '#FFDD40'
                          }}>
                            {selectedSources.length === 1
                              ? getSourceDisplayName(selectedSources[0])
                              : `${selectedSources.length} sources`}
                            <button onClick={() => setSelectedSources([])} className="ml-1 hover:opacity-70" aria-label="Remove sources filter">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CollapsibleContent>
            </div>
          </Collapsible>
        )}


        {/* Recruiter contact disclaimer */}
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 backdrop-blur-sm sm:px-5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300/80" aria-hidden="true" />
          <p className="text-sm sm:text-base font-medium leading-relaxed text-white/95">
            <span className="font-bold text-[#FFDD40]">Note:</span> Only jobs sourced from Hassan&rsquo;s Recruiter Network include the recruiter&rsquo;s direct email and/or phone number. For all other listings, please contact the agency using the details provided in the job posting.
          </p>
        </div>

        {loading ? <div className="space-y-6">
            <JobCardSkeleton />
            <JobCardSkeleton />
            <JobCardSkeleton />
          </div> : error ? <div className="volumetric-glass rounded-3xl p-8 text-center">
            <p className="text-red-400">{error}</p>
          </div> : viewMode === 'table' ? (
          // Table View
          <div className="volumetric-glass job-board-navy-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Date</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Role</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Company</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Location</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap w-[80px]">Term</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap w-[120px]">Work Type</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Salary</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Experience</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Status</TableHead>
                    <TableHead className="text-[#FFDD40] font-bold whitespace-nowrap">Contact</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAndSortedData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                        No jobs found for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    <>
                    {visibleJobs.map((job, index) => {
                      const jobDate = parseDate(job.date);
                      const hoursAgo = jobDate ? Math.round((Date.now() - jobDate.getTime()) / (1000 * 60 * 60)) : 0;
                      const status = hoursAgo <= 6 ? 'HOT' : hoursAgo <= 24 ? 'Ideal' : hoursAgo <= 48 ? 'Hurry' : 'Stale';
                      const statusColor = hoursAgo <= 6 ? '#ff4444' : hoursAgo <= 24 ? '#4ade80' : hoursAgo <= 48 ? '#FFDD40' : '#ef4444';
                      
                      const amount = getMonthlyAmount(job.earningEstimate, job.location);
                      const dollarCount = amount >= 18000 ? 3 : amount > 15000 ? 2 : 1;
                      const workMode = normalizeWorkMode(job.workType);
                      const formattedEarnings = formatEarningsMonthly(job.earningEstimate, job.location);
                      const locationLower = asText(job.location).toLowerCase();
                      const currency = locationLower.includes('canada') || locationLower.includes('toronto') || locationLower.includes('vancouver') || locationLower.includes('montreal') || locationLower.includes('calgary') || locationLower.includes('ottawa') ? 'CAD' : 'USD';
                      const earningsHasCurrency = /\b(CAD|USD)\b/i.test(formattedEarnings);
                      const earningsHasEst = /\*\s*Est\.?/i.test(formattedEarnings);
                      
                      return (
                        <TableRow key={getJobRowKey(job, (currentPage - 1) * ITEMS_PER_PAGE + index)} className="border-white/10 hover:bg-white/5">
                          <TableCell className="text-white whitespace-nowrap">
                            <div className="flex flex-col">
                              <span>{job.date}</span>
                              <span className="text-xs text-white/50">{hoursAgo}h ago</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-white font-medium max-w-[200px]">
                            <span className="line-clamp-2">{job.role}</span>
                          </TableCell>
                          <TableCell className="text-white whitespace-nowrap">{job.company}</TableCell>
                          <TableCell className="text-white/80 whitespace-nowrap max-w-[150px] truncate">{formatCardCityCountry(job)}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="px-2 py-1 rounded-full text-xs" style={{ backgroundColor: 'rgba(0, 212, 255, 0.15)', color: '#00d4ff', border: '1px solid rgba(0, 212, 255, 0.3)' }}>
                              {job.term}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {workMode && (
                              <span className="px-2 py-1 rounded-full text-xs inline-flex items-center gap-1" style={{ backgroundColor: 'rgba(0, 212, 255, 0.15)', color: '#00d4ff', border: '1px solid rgba(0, 212, 255, 0.3)' }}>
                                {workMode === 'Remote' ? <Plane className="w-3 h-3" /> : workMode === 'Hybrid' ? <Home className="w-3 h-3" /> : <Car className="w-3 h-3" />}
                                {workMode}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {job.earningEstimate && (
                              <span className="px-2 py-1 rounded-full text-xs inline-flex items-center gap-1" style={{ backgroundColor: 'rgba(76, 175, 80, 0.15)', color: '#4caf50', border: '1px solid rgba(76, 175, 80, 0.3)' }}>
                                <span className="inline-flex" style={{ color: '#FFDD40' }}>
                                  {[...Array(dollarCount)].map((_, i) => <DollarSign key={i} className="w-3 h-3 -mx-0.5" />)}
                                </span>
                                {formattedEarnings}{!earningsHasCurrency && ` ${currency}`}{!earningsHasEst && ' *Est.'}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-white/80 max-w-[120px] truncate text-xs">{job.requiredExperience}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span 
                              className="px-2 py-1 rounded-full text-xs font-bold"
                              style={{ 
                                backgroundColor: `${statusColor}20`,
                                color: statusColor,
                                boxShadow: `0 0 8px ${statusColor}40`
                              }}
                            >
                              {status}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {asText(job.recruiterEmail).trim().toLowerCase() !== 'n/a' && asText(job.recruiterEmail).trim() && (
                              <a href={`mailto:${job.recruiterEmail}`} className="text-[#00d4ff] hover:underline text-xs">
                                Email
                              </a>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {isPreviewGated && blurredTeaserJobs.map((job, index) => (
                      <TableRow
                        key={`teaser-${getJobRowKey(job, PREVIEW_JOB_LIMIT + index)}`}
                        className="border-white/10 blur-[6px] opacity-40 pointer-events-none select-none"
                        aria-hidden="true"
                      >
                        <TableCell className="text-white whitespace-nowrap">{job.date}</TableCell>
                        <TableCell className="text-white font-medium max-w-[200px]">{job.role}</TableCell>
                        <TableCell className="text-white whitespace-nowrap">{job.company}</TableCell>
                        <TableCell className="text-white/80 whitespace-nowrap">{formatCardCityCountry(job)}</TableCell>
                        <TableCell className="whitespace-nowrap">{job.term}</TableCell>
                        <TableCell className="whitespace-nowrap">{normalizeWorkMode(job.workType) || 'Hybrid'}</TableCell>
                        <TableCell className="whitespace-nowrap">{job.earningEstimate}</TableCell>
                        <TableCell className="text-white/80 max-w-[120px] truncate text-xs">{job.requiredExperience}</TableCell>
                        <TableCell className="whitespace-nowrap">HOT</TableCell>
                        <TableCell className="whitespace-nowrap">Locked</TableCell>
                      </TableRow>
                    ))}
                    </>
                  )}
                </TableBody>
              </Table>
            </div>
            
            {isPreviewGated && (
              <div className="px-4 md:px-6 pb-2">
                {renderInlineUnlockGate()}
              </div>
            )}

            {/* Pagination for Table */}
            {!isPreviewGated && totalPages > 1 && <div className="flex justify-center items-center gap-2 p-4 border-t border-white/10 flex-wrap">
              <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30 hover:border-[#FFDD40]/50 transition-colors">
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  return (
                    <button 
                      key={pageNum} 
                      onClick={() => setCurrentPage(pageNum)} 
                      className={`w-10 h-10 rounded-xl text-sm font-medium transition-all ${currentPage === pageNum ? 'text-black' : 'bg-white/5 border border-white/10 hover:border-[#FFDD40]/50'}`} 
                      style={currentPage === pageNum ? { backgroundColor: '#FFDD40' } : {}}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30 hover:border-[#FFDD40]/50 transition-colors">
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-sm text-muted-foreground ml-2">
                ({filteredAndSortedData.length} total)
              </span>
            </div>}
          </div>
        ) : isMobile ?
      // Mobile view - cards
      <div>
            {filteredAndSortedData.length === 0 ? <div className="volumetric-glass rounded-3xl p-8 text-center">
                <p className="text-muted-foreground">No jobs found for the selected filters.</p>
              </div> : <>
                {visibleJobs.map((job, index) => <JobCard key={getJobRowKey(job, (currentPage - 1) * ITEMS_PER_PAGE + index)} job={job} />)}
                {isPreviewGated && renderInlineUnlockGate()}
                {isPreviewGated && blurredTeaserJobs.length > 0 && (
                  <div className="relative rounded-2xl overflow-hidden mt-4">
                    <div className="blur-[7px] opacity-40 pointer-events-none select-none" aria-hidden="true">
                      {blurredTeaserJobs.map((job, index) => (
                        <JobCard key={`teaser-m-${getJobRowKey(job, PREVIEW_JOB_LIMIT + index)}`} job={job} />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => openJobBoardModal()}
                      aria-label="Unlock remaining contracts"
                      className="absolute inset-0 bg-gradient-to-b from-transparent via-[#071526]/45 to-[#071526]/90 cursor-pointer"
                    />
                  </div>
                )}
                {/* Pagination for Mobile */}
                {!isPreviewGated && totalPages > 1 && <div className="flex justify-center items-center gap-4 mt-6 mb-4">
                    <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30 hover:border-[#FFDD40]/50 transition-colors">
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-sm text-muted-foreground">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30 hover:border-[#FFDD40]/50 transition-colors">
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>}
              </>}
          </div> :
      // Desktop view - cards grid
      <div>
            {filteredAndSortedData.length === 0 ? <div className="volumetric-glass rounded-3xl p-8 text-center">
                <p className="text-muted-foreground">No jobs found for the selected filters.</p>
              </div> : <>
                <div className="flex flex-col gap-6">
                  {visibleJobs.map((job, index) => <JobCard key={getJobRowKey(job, (currentPage - 1) * ITEMS_PER_PAGE + index)} job={job} isDesktop />)}
                </div>
                {isPreviewGated && renderInlineUnlockGate()}
                {isPreviewGated && blurredTeaserJobs.length > 0 && (
                  <div className="relative rounded-2xl overflow-hidden mt-4">
                    <div className="flex flex-col gap-6 blur-[7px] opacity-40 pointer-events-none select-none" aria-hidden="true">
                      {blurredTeaserJobs.map((job, index) => (
                        <JobCard key={`teaser-d-${getJobRowKey(job, PREVIEW_JOB_LIMIT + index)}`} job={job} isDesktop />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => openJobBoardModal()}
                      aria-label="Unlock remaining contracts"
                      className="absolute inset-0 bg-gradient-to-b from-transparent via-[#071526]/45 to-[#071526]/90 cursor-pointer"
                    />
                  </div>
                )}
                {/* Pagination for Desktop */}
                {!isPreviewGated && totalPages > 1 && <div className="flex justify-center items-center gap-2 mt-8 flex-wrap">
                    <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30 hover:border-[#FFDD40]/50 transition-colors">
                      <ChevronLeft className="w-4 h-4" />
                      Previous
                    </button>
                    
                    {/* Page numbers */}
                    <div className="flex items-center gap-1">
                      {Array.from({
                length: Math.min(5, totalPages)
              }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                return <button key={pageNum} onClick={() => setCurrentPage(pageNum)} className={`w-10 h-10 rounded-xl text-sm font-medium transition-all ${currentPage === pageNum ? 'text-black' : 'bg-white/5 border border-white/10 hover:border-[#FFDD40]/50'}`} style={currentPage === pageNum ? {
                  backgroundColor: '#FFDD40'
                } : {}}>
                            {pageNum}
                          </button>;
              })}
                    </div>
                    
                    <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30 hover:border-[#FFDD40]/50 transition-colors">
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    
                    <span className="text-sm text-muted-foreground ml-2">
                      ({filteredAndSortedData.length} total)
                    </span>
                  </div>}
              </>}
          </div>}
      </main>

      {/* KAN-444: mobile-only shortcut to reset everything in one tap */}
      {activeFilterCount > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 rounded-full bg-gray-900/95 border border-[#FFDD40]/40 shadow-2xl backdrop-blur-md animate-fade-in md:hidden">
          <span className="text-xs font-semibold text-[#FFDD40]">{activeFilterCount} Active</span>
          <span className="h-4 w-px bg-white/20" />
          <button onClick={clearFilters} className="flex items-center gap-1.5 text-xs font-bold text-white hover:text-[#FFDD40] transition-colors">
            <X className="w-3.5 h-3.5" /> Clear All
          </button>
        </div>
      )}

      <JobBoardUnlockModal />

      <footer className="glass-effect rounded-t-3xl mt-auto py-4 px-4">
        <div className="max-w-7xl mx-auto text-center text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} Zero to PM Consultant. All rights reserved.</p>
        </div>
      </footer>
    </div>;
};
export default JobAlertsPage;