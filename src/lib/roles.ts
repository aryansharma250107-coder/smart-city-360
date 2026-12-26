export type UserRole =
  | 'super_admin'
  | 'commissioner'
  | 'dept_admin'
  | 'dept_officer'
  | 'field_worker'
  | 'citizen'
  | 'emergency_officer';

export const USER_ROLES: { id: UserRole; label: string; shortLabel: string; summary: string }[] = [
  {
    id: 'super_admin',
    label: 'Super Administrator',
    shortLabel: 'Super Admin',
    summary: 'Full platform configuration, user management, audit logs, and all municipal modules.',
  },
  {
    id: 'commissioner',
    label: 'Municipal Commissioner',
    shortLabel: 'Commissioner',
    summary: 'Executive city overview, department SLA performance, budgets, and capital projects.',
  },
  {
    id: 'dept_admin',
    label: 'Department Administrator',
    shortLabel: 'Dept Admin',
    summary: 'Manage assigned department complaints, staff allocations, budgets, and reports.',
  },
  {
    id: 'dept_officer',
    label: 'Department Officer',
    shortLabel: 'Dept Officer',
    summary: 'Verify complaints, coordinate field workers, track resolutions, and update schedules.',
  },
  {
    id: 'field_worker',
    label: 'Field Worker',
    shortLabel: 'Field Worker',
    summary: 'View assigned tasks, log attendance, upload completion evidence, and update progress.',
  },
  {
    id: 'citizen',
    label: 'Citizen',
    shortLabel: 'Citizen',
    summary: 'Submit and track complaints, apply for government schemes, and use the city assistant.',
  },
  {
    id: 'emergency_officer',
    label: 'Emergency Response Officer',
    shortLabel: 'Emergency Officer',
    summary: 'Review emergency request logs, coordinate status updates, and view incident analytics.',
  },
];

export const ROLE_LABEL_MAP: Record<UserRole, string> = {
  super_admin: 'Super Administrator',
  commissioner: 'Municipal Commissioner',
  dept_admin: 'Department Administrator',
  dept_officer: 'Department Officer',
  field_worker: 'Field Worker',
  citizen: 'Citizen',
  emergency_officer: 'Emergency Response Officer',
};

export const WARDS = [
  'Ward 1 - Central',
  'Ward 2 - Riverfront',
  'Ward 3 - Civic Plaza',
  'Ward 4 - Northgate',
  'Ward 5 - Industrial Park',
  'Ward 6 - Greenbelt',
  'Ward 7 - Westend',
  'Ward 8 - Harbor District',
];

export const COMPLAINT_STATUSES = [
  { id: 'submitted', label: 'Submitted' },
  { id: 'verified', label: 'Verified' },
  { id: 'assigned', label: 'Assigned' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'citizen_feedback', label: 'Citizen Feedback' },
  { id: 'closed', label: 'Closed' },
] as const;

export const PRIORITY_LEVELS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'critical', label: 'Critical' },
] as const;

export const CITY_CENTER = { lat: 12.9716, lng: 77.5946 };

export type ModuleId =
  | 'dashboard'
  | 'command_center'
  | 'complaints'
  | 'departments'
  | 'citizens'
  | 'waste'
  | 'water'
  | 'infrastructure'
  | 'electricity'
  | 'health'
  | 'traffic'
  | 'parking'
  | 'environment'
  | 'emergency'
  | 'field_workers'
  | 'schemes'
  | 'service_center'
  | 'announcements'
  | 'ai_assistant'
  | 'city_map'
  | 'facilities'
  | 'qr_codes'
  | 'document_vault'
  | 'transparency'
  | 'finance'
  | 'analytics'
  | 'ward_analytics'
  | 'feedback'
  | 'engagement'
  | 'multi_city'
  | 'ward_ranking'
  | 'sla_engine'
  | 'digital_twin'
  | 'transit'
  | 'disaster'
  | 'enterprise_ops'
  | 'admin';

export const ROLE_ALLOWED_MODULES: Record<UserRole, ModuleId[]> = {
  super_admin: [
    'dashboard',
    'command_center',
    'complaints',
    'departments',
    'citizens',
    'waste',
    'water',
    'infrastructure',
    'electricity',
    'health',
    'traffic',
    'parking',
    'environment',
    'emergency',
    'field_workers',
    'schemes',
    'service_center',
    'announcements',
    'ai_assistant',
    'city_map',
    'facilities',
    'qr_codes',
    'document_vault',
    'transparency',
    'finance',
    'analytics',
    'ward_analytics',
    'feedback',
    'engagement',
    'multi_city',
    'ward_ranking',
    'sla_engine',
    'digital_twin',
    'transit',
    'disaster',
    'enterprise_ops',
    'admin',
  ],
  commissioner: [
    'dashboard',
    'command_center',
    'complaints',
    'departments',
    'waste',
    'water',
    'infrastructure',
    'electricity',
    'health',
    'traffic',
    'parking',
    'environment',
    'emergency',
    'schemes',
    'service_center',
    'announcements',
    'ai_assistant',
    'city_map',
    'facilities',
    'qr_codes',
    'transparency',
    'finance',
    'analytics',
    'ward_analytics',
    'feedback',
    'engagement',
    'multi_city',
    'ward_ranking',
    'sla_engine',
    'digital_twin',
    'transit',
    'disaster',
    'enterprise_ops',
  ],
  dept_admin: [
    'dashboard',
    'command_center',
    'complaints',
    'departments',
    'waste',
    'water',
    'infrastructure',
    'electricity',
    'health',
    'traffic',
    'parking',
    'environment',
    'field_workers',
    'schemes',
    'service_center',
    'announcements',
    'ai_assistant',
    'city_map',
    'facilities',
    'qr_codes',
    'finance',
    'analytics',
    'ward_analytics',
    'feedback',
    'engagement',
    'ward_ranking',
    'sla_engine',
    'digital_twin',
    'transit',
    'disaster',
  ],
  dept_officer: [
    'dashboard',
    'complaints',
    'departments',
    'waste',
    'water',
    'infrastructure',
    'electricity',
    'health',
    'traffic',
    'parking',
    'environment',
    'field_workers',
    'schemes',
    'service_center',
    'announcements',
    'ai_assistant',
    'city_map',
    'facilities',
    'qr_codes',
    'ward_analytics',
    'feedback',
    'engagement',
    'ward_ranking',
    'sla_engine',
    'digital_twin',
    'transit',
    'disaster',
  ],
  field_worker: [
    'dashboard',
    'field_workers',
    'complaints',
    'city_map',
    'facilities',
    'environment',
    'announcements',
    'ai_assistant',
  ],
  citizen: [
    'dashboard',
    'complaints',
    'service_center',
    'schemes',
    'announcements',
    'ai_assistant',
    'city_map',
    'facilities',
    'parking',
    'environment',
    'qr_codes',
    'document_vault',
    'transparency',
    'emergency',
    'feedback',
    'engagement',
    'ward_ranking',
    'digital_twin',
    'transit',
    'disaster',
    'citizens',
  ],
  emergency_officer: [
    'dashboard',
    'command_center',
    'emergency',
    'announcements',
    'traffic',
    'environment',
    'city_map',
    'facilities',
    'ai_assistant',
    'ward_analytics',
    'ward_ranking',
    'digital_twin',
    'transit',
    'disaster',
    'analytics',
  ],
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function statusColorClasses(status: string): string {
  const s = status.toLowerCase();
  if (
    s === 'resolved' ||
    s === 'closed' ||
    s === 'completed' ||
    s === 'approved' ||
    s === 'operational' ||
    s === 'active' ||
    s === 'open' ||
    s === 'nominal' ||
    s === 'verified' ||
    s === 'present' ||
    s === 'cleared' ||
    s === 'planned' ||
    s === 'ready' ||
    s === 'paid' ||
    s === 'passed'
  ) {
    return 'text-emerald-700 dark:text-emerald-400';
  }
  if (
    s === 'critical' ||
    s === 'high' ||
    s === 'faulty' ||
    s === 'rejected' ||
    s === 'declined' ||
    s === 'delayed' ||
    s === 'absent' ||
    s === 'blocked' ||
    s === 'low_pressure' ||
    s === 'outage' ||
    s === 'revision_requested' ||
    s === 'held' ||
    s === 'failed' ||
    s === 'severe'
  ) {
    return 'text-red-700 dark:text-red-400';
  }
  return 'text-amber-700 dark:text-amber-400';
}

export function humanizeLabel(value: string): string {
  if (!value) return '';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
