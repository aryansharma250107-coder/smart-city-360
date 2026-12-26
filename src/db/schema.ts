import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const departments = pgTable(
  'departments',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull().unique(),
    category: text('category').notNull(),
    headOfficer: text('head_officer').notNull(),
    contactEmail: text('contact_email').notNull(),
    contactPhone: text('contact_phone').notNull(),
    officeAddress: text('office_address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    slaHours: integer('sla_hours').notNull().default(48),
    description: text('description').notNull(),
    imageUrl: text('image_url'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('dept_code_idx').on(table.code)],
);

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    phone: text('phone').default(''),
    role: text('role').notNull().default('citizen'),
    departmentId: integer('department_id').references(() => departments.id),
    ward: text('ward').default('Ward 1 - Central'),
    address: text('address').default(''),
    idVerified: boolean('id_verified').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('users_role_idx').on(table.role)],
);

export const citizenProfiles = pgTable('citizen_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  nationalIdRef: text('national_id_ref').default(''),
  ward: text('ward').default('Ward 1 - Central'),
  pincode: text('pincode').default(''),
  address: text('address').default(''),
  familyMembers: integer('family_members').notNull().default(1),
  verificationStatus: text('verification_status').notNull().default('pending'),
  documentSummary: text('document_summary').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const departmentEmployees = pgTable(
  'department_employees',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id),
    departmentId: integer('department_id')
      .references(() => departments.id)
      .notNull(),
    employeeCode: text('employee_code').notNull().unique(),
    fullName: text('full_name').notNull(),
    designation: text('designation').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    ward: text('ward').notNull(),
    shift: text('shift').notNull().default('Morning (08:00–16:00)'),
    status: text('status').notNull().default('active'),
    attendanceRate: integer('attendance_rate').notNull().default(94),
    tasksCompleted: integer('tasks_completed').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('emp_dept_idx').on(table.departmentId)],
);

export const complaintCategories = pgTable('complaint_categories', {
  id: serial('id').primaryKey(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  name: text('name').notNull().unique(),
  defaultPriority: text('default_priority').notNull().default('medium'),
  slaHours: integer('sla_hours').notNull().default(48),
  description: text('description').notNull(),
});

export const complaints = pgTable(
  'complaints',
  {
    id: serial('id').primaryKey(),
    trackingId: text('tracking_id').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    categoryId: integer('category_id')
      .references(() => complaintCategories.id)
      .notNull(),
    departmentId: integer('department_id')
      .references(() => departments.id)
      .notNull(),
    citizenId: integer('citizen_id').references(() => users.id),
    reporterName: text('reporter_name').notNull(),
    reporterEmail: text('reporter_email').notNull(),
    reporterPhone: text('reporter_phone').default(''),
    priority: text('priority').notNull().default('medium'),
    status: text('status').notNull().default('submitted'),
    ward: text('ward').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    attachmentName: text('attachment_name'),
    attachmentDataUrl: text('attachment_data_url'),
    assignedOfficer: text('assigned_officer'),
    assignedWorkerId: integer('assigned_worker_id').references(() => departmentEmployees.id),
    aiCategorySuggestion: text('ai_category_suggestion'),
    aiPrioritySuggestion: text('ai_priority_suggestion'),
    aiSummary: text('ai_summary'),
    resolutionNotes: text('resolution_notes'),
    escalated: boolean('escalated').notNull().default(false),
    escalationReason: text('escalation_reason'),
    citizenRating: integer('citizen_rating'),
    citizenFeedback: text('citizen_feedback'),
    slaDueAt: timestamp('sla_due_at'),
    beforePhotoDataUrl: text('before_photo_data_url'),
    afterPhotoDataUrl: text('after_photo_data_url'),
    qrSourceCode: text('qr_source_code'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at'),
  },
  (table) => [
    index('complaints_status_idx').on(table.status),
    index('complaints_dept_idx').on(table.departmentId),
    index('complaints_ward_idx').on(table.ward),
  ],
);

export const complaintStatusHistory = pgTable(
  'complaint_status_history',
  {
    id: serial('id').primaryKey(),
    complaintId: integer('complaint_id')
      .references(() => complaints.id, { onDelete: 'cascade' })
      .notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    changedByName: text('changed_by_name').notNull(),
    changedByRole: text('changed_by_role').notNull(),
    note: text('note').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('csh_complaint_idx').on(table.complaintId)],
);

export const fieldWorkerTasks = pgTable('field_worker_tasks', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => departmentEmployees.id)
    .notNull(),
  complaintId: integer('complaint_id').references(() => complaints.id),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  title: text('title').notNull(),
  location: text('location').notNull(),
  scheduledDate: text('scheduled_date').notNull(),
  status: text('status').notNull().default('pending'),
  completionNotes: text('completion_notes'),
  evidenceDataUrl: text('evidence_data_url'),
  beforePhotoDataUrl: text('before_photo_data_url'),
  afterPhotoDataUrl: text('after_photo_data_url'),
  checkInLat: doublePrecision('check_in_lat'),
  checkInLng: doublePrecision('check_in_lng'),
  checkInAt: timestamp('check_in_at'),
  supervisorStatus: text('supervisor_status').notNull().default('pending_review'),
  supervisorNote: text('supervisor_note').default(''),
  supervisorReviewedAt: timestamp('supervisor_reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const fieldWorkerAttendance = pgTable('field_worker_attendance', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => departmentEmployees.id)
    .notNull(),
  attendanceDate: text('attendance_date').notNull(),
  status: text('status').notNull().default('present'),
  checkInTime: text('check_in_time').default('08:05'),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wasteRoutes = pgTable('waste_routes', {
  id: serial('id').primaryKey(),
  routeCode: text('route_code').notNull().unique(),
  ward: text('ward').notNull(),
  zoneName: text('zone_name').notNull(),
  scheduleDays: text('schedule_days').notNull(),
  pickupWindow: text('pickup_window').notNull(),
  vehicleNumber: text('vehicle_number').notNull(),
  driverName: text('driver_name').notNull(),
  segregationCompliance: integer('segregation_compliance').notNull().default(82),
  recycledTonsMonthly: doublePrecision('recycled_tons_monthly').notNull().default(18.5),
  status: text('status').notNull().default('active'),
  lastPickupAt: text('last_pickup_at').default('Today, 07:45 AM'),
});

export const waterSchedules = pgTable('water_schedules', {
  id: serial('id').primaryKey(),
  ward: text('ward').notNull(),
  zoneName: text('zone_name').notNull(),
  morningSlot: text('morning_slot').notNull(),
  eveningSlot: text('evening_slot').notNull(),
  pressureStatus: text('pressure_status').notNull().default('nominal'),
  qualityPh: doublePrecision('quality_ph').notNull().default(7.2),
  turbidityNtu: doublePrecision('turbidity_ntu').notNull().default(0.4),
  tdsPpm: integer('tds_ppm').notNull().default(210),
  chlorineMgL: doublePrecision('chlorine_mg_l').notNull().default(0.5),
  lastTestedAt: text('last_tested_at').notNull(),
  outageNotice: text('outage_notice').default(''),
});

export const infrastructureProjects = pgTable('infrastructure_projects', {
  id: serial('id').primaryKey(),
  projectCode: text('project_code').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  ward: text('ward').notNull(),
  contractor: text('contractor').notNull(),
  budgetAllocated: doublePrecision('budget_allocated').notNull(),
  budgetSpent: doublePrecision('budget_spent').notNull().default(0),
  progressPercent: integer('progress_percent').notNull().default(0),
  status: text('status').notNull().default('planned'),
  startDate: text('start_date').notNull(),
  targetDate: text('target_date').notNull(),
  notes: text('notes').default(''),
});

export const streetlights = pgTable('streetlights', {
  id: serial('id').primaryKey(),
  poleCode: text('pole_code').notNull().unique(),
  ward: text('ward').notNull(),
  roadName: text('road_name').notNull(),
  wattage: integer('wattage').notNull().default(90),
  type: text('type').notNull().default('LED'),
  status: text('status').notNull().default('operational'),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  lastInspectedAt: text('last_inspected_at').notNull(),
});

export const healthRecords = pgTable('health_records', {
  id: serial('id').primaryKey(),
  recordType: text('record_type').notNull(),
  title: text('title').notNull(),
  ward: text('ward').notNull(),
  location: text('location').notNull(),
  scheduledDate: text('scheduled_date').notNull(),
  officerName: text('officer_name').notNull(),
  status: text('status').notNull().default('scheduled'),
  summary: text('summary').notNull(),
});

export const trafficIncidents = pgTable('traffic_incidents', {
  id: serial('id').primaryKey(),
  incidentCode: text('incident_code').notNull().unique(),
  title: text('title').notNull(),
  incidentType: text('incident_type').notNull(),
  ward: text('ward').notNull(),
  location: text('location').notNull(),
  severity: text('severity').notNull().default('medium'),
  status: text('status').notNull().default('reported'),
  reportedAt: timestamp('reported_at').defaultNow().notNull(),
});

export const emergencyRequests = pgTable('emergency_requests', {
  id: serial('id').primaryKey(),
  requestCode: text('request_code').notNull().unique(),
  emergencyType: text('emergency_type').notNull(),
  severity: text('severity').notNull().default('high'),
  title: text('title').notNull(),
  description: text('description').notNull(),
  location: text('location').notNull(),
  ward: text('ward').notNull(),
  reporterName: text('reporter_name').notNull(),
  reporterPhone: text('reporter_phone').notNull(),
  assignedUnit: text('assigned_unit').default('Pending review'),
  status: text('status').notNull().default('logged'),
  responseNote: text('response_note').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const governmentSchemes = pgTable('government_schemes', {
  id: serial('id').primaryKey(),
  schemeCode: text('scheme_code').notNull().unique(),
  title: text('title').notNull(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  category: text('category').notNull(),
  eligibility: text('eligibility').notNull(),
  benefitSummary: text('benefit_summary').notNull(),
  requiredDocs: text('required_docs').notNull(),
  deadlineDate: text('deadline_date').notNull(),
  status: text('status').notNull().default('open'),
});

export const schemeApplications = pgTable('scheme_applications', {
  id: serial('id').primaryKey(),
  applicationCode: text('application_code').notNull().unique(),
  schemeId: integer('scheme_id')
    .references(() => governmentSchemes.id)
    .notNull(),
  userId: integer('user_id').references(() => users.id),
  applicantName: text('applicant_name').notNull(),
  applicantEmail: text('applicant_email').notNull(),
  ward: text('ward').notNull(),
  documentSummary: text('document_summary').notNull(),
  status: text('status').notNull().default('submitted'),
  reviewerNote: text('reviewer_note').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  severity: text('severity').notNull().default('info'),
  departmentId: integer('department_id').references(() => departments.id),
  targetWard: text('target_ward').default('All Wards'),
  body: text('body').notNull(),
  publishedBy: text('published_by').notNull(),
  isPinned: boolean('is_pinned').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  targetRole: text('target_role').default('all'),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const departmentBudgets = pgTable('department_budgets', {
  id: serial('id').primaryKey(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  fiscalYear: text('fiscal_year').notNull(),
  allocatedAmount: doublePrecision('allocated_amount').notNull(),
  utilizedAmount: doublePrecision('utilized_amount').notNull().default(0),
  committedAmount: doublePrecision('committed_amount').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projectExpenses = pgTable('project_expenses', {
  id: serial('id').primaryKey(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  projectId: integer('project_id').references(() => infrastructureProjects.id),
  description: text('description').notNull(),
  vendor: text('vendor').notNull(),
  amount: doublePrecision('amount').notNull(),
  status: text('status').notNull().default('pending'),
  requestedBy: text('requested_by').notNull(),
  expenseDate: text('expense_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorEmail: text('actor_email').notNull(),
    actorRole: text('actor_role').notNull(),
    action: text('action').notNull(),
    module: text('module').notNull(),
    entityRef: text('entity_ref').default(''),
    details: text('details').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_created_idx').on(table.createdAt)],
);

export const citizenFeedbacks = pgTable('citizen_feedbacks', {
  id: serial('id').primaryKey(),
  departmentId: integer('department_id').references(() => departments.id),
  complaintId: integer('complaint_id').references(() => complaints.id),
  citizenName: text('citizen_name').notNull(),
  rating: integer('rating').notNull(),
  category: text('category').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  ward: text('ward').default('Ward 1 - Central'),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// UPGRADE V2 NEW TABLES
// ========================
export const parkingZones = pgTable('parking_zones', {
  id: serial('id').primaryKey(),
  zoneCode: text('zone_code').notNull().unique(),
  name: text('name').notNull(),
  ward: text('ward').notNull(),
  address: text('address').notNull(),
  totalSlots: integer('total_slots').notNull(),
  occupiedSlots: integer('occupied_slots').notNull().default(0),
  evSlots: integer('ev_slots').notNull().default(0),
  evAvailable: integer('ev_available').notNull().default(0),
  hourlyRate: doublePrecision('hourly_rate').notNull().default(2.0),
  status: text('status').notNull().default('open'),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const environmentalReadings = pgTable('environmental_readings', {
  id: serial('id').primaryKey(),
  ward: text('ward').notNull(),
  stationName: text('station_name').notNull(),
  aqi: integer('aqi').notNull(),
  pm25: doublePrecision('pm25').notNull(),
  pm10: doublePrecision('pm10').notNull(),
  noiseDb: doublePrecision('noise_db').notNull(),
  temperatureC: doublePrecision('temperature_c').notNull(),
  humidityPct: integer('humidity_pct').notNull(),
  co2Ppm: integer('co2_ppm').notNull().default(420),
  airStatus: text('air_status').notNull().default('good'),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const publicFacilities = pgTable('public_facilities', {
  id: serial('id').primaryKey(),
  facilityCode: text('facility_code').notNull().unique(),
  name: text('name').notNull(),
  facilityType: text('facility_type').notNull(),
  ward: text('ward').notNull(),
  address: text('address').notNull(),
  openingHours: text('opening_hours').notNull(),
  contactPhone: text('contact_phone').notNull(),
  accessibility: text('accessibility').default('Wheelchair Accessible'),
  status: text('status').notNull().default('open'),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
});

export const citizenDocuments = pgTable('citizen_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  ownerEmail: text('owner_email').notNull(),
  title: text('title').notNull(),
  docType: text('doc_type').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  dataUrl: text('data_url').notNull(),
  verificationStatus: text('verification_status').notNull().default('pending'),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const citizenRewards = pgTable('citizen_rewards', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  citizenEmail: text('citizen_email').notNull(),
  citizenName: text('citizen_name').notNull(),
  points: integer('points').notNull(),
  actionType: text('action_type').notNull(),
  description: text('description').notNull(),
  referenceId: text('reference_id').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contractors = pgTable('contractors', {
  id: serial('id').primaryKey(),
  licenseCode: text('license_code').notNull().unique(),
  name: text('name').notNull(),
  specialty: text('specialty').notNull(),
  contactEmail: text('contact_email').notNull(),
  contactPhone: text('contact_phone').notNull(),
  activeProjects: integer('active_projects').notNull().default(0),
  completedProjects: integer('completed_projects').notNull().default(0),
  onTimePercent: integer('on_time_percent').notNull().default(90),
  rating: doublePrecision('rating').notNull().default(4.3),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const digitalServiceRequests = pgTable('digital_service_requests', {
  id: serial('id').primaryKey(),
  requestCode: text('request_code').notNull().unique(),
  serviceType: text('service_type').notNull(),
  title: text('title').notNull(),
  applicantName: text('applicant_name').notNull(),
  applicantEmail: text('applicant_email').notNull(),
  ward: text('ward').notNull(),
  address: text('address').notNull(),
  details: text('details').notNull(),
  feeAmount: doublePrecision('fee_amount').notNull().default(0),
  status: text('status').notNull().default('submitted'),
  assignedOfficer: text('assigned_officer').default('Citizen Service Desk'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qrCheckpoints = pgTable('qr_checkpoints', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  ward: text('ward').notNull(),
  address: text('address').notNull(),
  categoryHint: text('category_hint').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  scansCount: integer('scans_count').notNull().default(0),
  complaintsCount: integer('complaints_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// UPGRADE V3 CITIZEN ENGAGEMENT TABLES
// ========================
export const communitySuggestions = pgTable('community_suggestions', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  ward: text('ward').notNull(),
  authorName: text('author_name').notNull(),
  authorEmail: text('author_email').default(''),
  upvotes: integer('upvotes').notNull().default(1),
  status: text('status').notNull().default('under_review'),
  officialResponse: text('official_response').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const civicPolls = pgTable('civic_polls', {
  id: serial('id').primaryKey(),
  question: text('question').notNull(),
  description: text('description').default(''),
  ward: text('ward').notNull().default('All Wards'),
  category: text('category').notNull().default('Urban Planning'),
  optionsJson: text('options_json').notNull(),
  votesJson: text('votes_json').notNull(),
  status: text('status').notNull().default('open'),
  closesDate: text('closes_date').notNull(),
  createdBy: text('created_by').default('Municipal Commissioner Office'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pollVotes = pgTable('poll_votes', {
  id: serial('id').primaryKey(),
  pollId: integer('poll_id')
    .references(() => civicPolls.id, { onDelete: 'cascade' })
    .notNull(),
  voterKey: text('voter_key').notNull(),
  optionIndex: integer('option_index').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ecoParticipation = pgTable('eco_participation', {
  id: serial('id').primaryKey(),
  participantName: text('participant_name').notNull(),
  participantEmail: text('participant_email').default(''),
  ward: text('ward').notNull(),
  actionType: text('action_type').notNull(),
  description: text('description').notNull(),
  impactMetric: text('impact_metric').default(''),
  pointsAwarded: integer('points_awarded').notNull().default(40),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// UPGRADE V4 FINAL ENTERPRISE TABLES
// ========================
export const cities = pgTable('cities', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  stateRegion: text('state_region').notNull(),
  country: text('country').notNull().default('India'),
  adminName: text('admin_name').notNull(),
  adminEmail: text('admin_email').notNull(),
  population: integer('population').notNull().default(500000),
  areaSqKm: doublePrecision('area_sq_km').notNull().default(120),
  annualBudget: doublePrecision('annual_budget').notNull().default(25000000),
  slaTargetPercent: integer('sla_target_percent').notNull().default(90),
  cleanlinessIndex: integer('cleanliness_index').notNull().default(82),
  satisfactionScore: doublePrecision('satisfaction_score').notNull().default(4.2),
  lat: doublePrecision('lat').notNull().default(12.9716),
  lng: doublePrecision('lng').notNull().default(77.5946),
  isPrimary: boolean('is_primary').notNull().default(false),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cityZones = pgTable('city_zones', {
  id: serial('id').primaryKey(),
  cityId: integer('city_id')
    .references(() => cities.id, { onDelete: 'cascade' })
    .notNull(),
  zoneCode: text('zone_code').notNull().unique(),
  name: text('name').notNull(),
  wardLabel: text('ward_label').notNull(),
  zoneAdminName: text('zone_admin_name').notNull(),
  zoneAdminEmail: text('zone_admin_email').notNull(),
  population: integer('population').notNull().default(65000),
  areaSqKm: doublePrecision('area_sq_km').notNull().default(15),
  status: text('status').notNull().default('active'),
});

export const wardRankings = pgTable('ward_rankings', {
  id: serial('id').primaryKey(),
  ward: text('ward').notNull(),
  monthPeriod: text('month_period').notNull(),
  cleanlinessScore: integer('cleanliness_score').notNull(),
  resolutionScore: integer('resolution_score').notNull(),
  infrastructureScore: integer('infrastructure_score').notNull(),
  publicServiceScore: integer('public_service_score').notNull(),
  satisfactionScore: integer('satisfaction_score').notNull(),
  overallScore: doublePrecision('overall_score').notNull(),
  rankPosition: integer('rank_position').notNull(),
  notes: text('notes').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const slaRules = pgTable('sla_rules', {
  id: serial('id').primaryKey(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  priority: text('priority').notNull().default('high'),
  targetHours: integer('target_hours').notNull().default(24),
  warningThresholdHours: integer('warning_threshold_hours').notNull().default(6),
  escalateToRole: text('escalate_to_role').notNull().default('commissioner'),
  reminderIntervalHours: integer('reminder_interval_hours').notNull().default(4),
  autoEscalate: boolean('auto_escalate').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const contractorWorkOrders = pgTable('contractor_work_orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  contractorId: integer('contractor_id')
    .references(() => contractors.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: integer('project_id').references(() => infrastructureProjects.id),
  title: text('title').notNull(),
  ward: text('ward').notNull(),
  budgetAllocated: doublePrecision('budget_allocated').notNull().default(0),
  progressPercent: integer('progress_percent').notNull().default(0),
  progressPhotoDataUrl: text('progress_photo_data_url'),
  inspectionStatus: text('inspection_status').notNull().default('pending'),
  qualityScore: integer('quality_score').notNull().default(0),
  contractorRating: doublePrecision('contractor_rating').notNull().default(4.0),
  paymentStatus: text('payment_status').notNull().default('pending'),
  status: text('status').notNull().default('assigned'),
  dueDate: text('due_date').notNull(),
  inspectorNote: text('inspector_note').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const busRoutes = pgTable('bus_routes', {
  id: serial('id').primaryKey(),
  routeCode: text('route_code').notNull().unique(),
  name: text('name').notNull(),
  origin: text('origin').notNull(),
  destination: text('destination').notNull(),
  frequencyMinutes: integer('frequency_minutes').notNull().default(15),
  stopsJson: text('stops_json').notNull(),
  electricBuses: integer('electric_buses').notNull().default(4),
  operatingHours: text('operating_hours').notNull().default('05:30 – 22:30'),
  fareRange: text('fare_range').notNull().default('$0.50 – $2.00'),
  status: text('status').notNull().default('operational'),
});

export const roadClosures = pgTable('road_closures', {
  id: serial('id').primaryKey(),
  closureCode: text('closure_code').notNull().unique(),
  roadName: text('road_name').notNull(),
  ward: text('ward').notNull(),
  reason: text('reason').notNull(),
  diversionNote: text('diversion_note').notNull(),
  severity: text('severity').notNull().default('medium'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const disasterIncidents = pgTable('disaster_incidents', {
  id: serial('id').primaryKey(),
  incidentCode: text('incident_code').notNull().unique(),
  incidentType: text('incident_type').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  severity: text('severity').notNull().default('high'),
  riskZone: text('risk_zone').notNull(),
  ward: text('ward').notNull(),
  advisoryMessage: text('advisory_message').default(''),
  coordinatingUnit: text('coordinating_unit').default('Civic Resilience Cell (Simulated)'),
  reporterName: text('reporter_name').notNull(),
  lat: doublePrecision('lat').notNull().default(12.9716),
  lng: doublePrecision('lng').notNull().default(77.5946),
  status: text('status').notNull().default('active'),
  isSimulated: boolean('is_simulated').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const emergencyResources = pgTable('emergency_resources', {
  id: serial('id').primaryKey(),
  resourceCode: text('resource_code').notNull().unique(),
  name: text('name').notNull(),
  resourceType: text('resource_type').notNull(),
  ward: text('ward').notNull(),
  address: text('address').notNull(),
  capacity: integer('capacity').notNull().default(100),
  contactPhone: text('contact_phone').notNull(),
  status: text('status').notNull().default('ready'),
  lat: doublePrecision('lat').notNull().default(12.9716),
  lng: doublePrecision('lng').notNull().default(77.5946),
});

export const errorLogs = pgTable(
  'error_logs',
  {
    id: serial('id').primaryKey(),
    route: text('route').notNull(),
    method: text('method').notNull(),
    statusCode: integer('status_code').notNull().default(500),
    message: text('message').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('error_logs_created_idx').on(table.createdAt)],
);

export const databaseBackups = pgTable('database_backups', {
  id: serial('id').primaryKey(),
  backupCode: text('backup_code').notNull().unique(),
  createdBy: text('created_by').notNull(),
  tableCount: integer('table_count').notNull(),
  rowCount: integer('row_count').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  snapshotJson: text('snapshot_json').notNull(),
  status: text('status').notNull().default('completed'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
