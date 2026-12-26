import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  announcements,
  auditLogs,
  busRoutes,
  cities,
  citizenDocuments,
  citizenFeedbacks,
  citizenProfiles,
  citizenRewards,
  cityZones,
  civicPolls,
  communitySuggestions,
  complaintCategories,
  complaints,
  complaintStatusHistory,
  contactMessages,
  contractors,
  contractorWorkOrders,
  databaseBackups,
  departmentBudgets,
  departmentEmployees,
  departments,
  digitalServiceRequests,
  disasterIncidents,
  ecoParticipation,
  emergencyRequests,
  emergencyResources,
  environmentalReadings,
  errorLogs,
  fieldWorkerAttendance,
  fieldWorkerTasks,
  governmentSchemes,
  healthRecords,
  infrastructureProjects,
  notifications,
  parkingZones,
  pollVotes,
  projectExpenses,
  publicFacilities,
  qrCheckpoints,
  roadClosures,
  schemeApplications,
  slaRules,
  streetlights,
  trafficIncidents,
  users,
  wardRankings,
  wasteRoutes,
  waterSchedules,
} from './src/db/schema.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  analyzeComplaintWithGemini,
  analyzeImageComplaintWithGemini,
  chatWithCityAssistant,
  generateManagementReport,
  generatePredictiveAnalytics,
  getSmartServiceRecommendations,
} from './src/lib/gemini.ts';
import { OPENAPI_SPEC } from './src/lib/openapi.ts';
import { USER_ROLES, WARDS } from './src/lib/roles.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(self), camera=()');
  if (process.env['NODE_ENV'] === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const slaJobState = {
  lastRunAt: null as string | null,
  runsCompleted: 0,
  lastOverdueCount: 0,
  intervalMinutes: 15,
  status: 'scheduled',
};

async function logAudit(
  actorEmail: string,
  actorRole: string,
  action: string,
  module: string,
  entityRef: string,
  details: string,
) {
  try {
    await db.insert(auditLogs).values({
      actorEmail,
      actorRole,
      action,
      module,
      entityRef,
      details,
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

async function createNotification(
  targetRole: string,
  title: string,
  message: string,
  type = 'info',
  userId?: number,
) {
  try {
    await db.insert(notifications).values({
      targetRole,
      title,
      message,
      type,
      userId: userId ?? null,
    });
  } catch (err) {
    console.error('Notification insert failed:', err);
  }
}

function handleError(res: Response, error: unknown, fallback = 'Operation failed') {
  console.error(fallback, error);
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.issues[0]?.message ?? 'Invalid input' });
    return;
  }
  const message = error instanceof Error ? error.message : fallback;
  const reqObj = res.req as Request | undefined;
  if (reqObj) {
    db.insert(errorLogs)
      .values({
        route: (reqObj.originalUrl || reqObj.path || '/api').slice(0, 200),
        method: (reqObj.method || 'GET').slice(0, 16),
        statusCode: 500,
        message: message.slice(0, 500),
      })
      .catch(() => {});
  }
  res.status(500).json({ error: message });
}

// Lazily ensure catalog is seeded once on first API request
app.use('/api', async (_req, _res, next) => {
  await ensureSeeded();
  next();
});

// ========================
// PUBLIC OVERVIEW & TRACK
// ========================
app.get('/api/public/overview', async (_req: Request, res: Response) => {
  try {
    const [
      deptRows,
      catRows,
      annRows,
      schemeRows,
      feedbackRows,
      complaintStats,
      citizenCountRow,
      empCountRow,
      waterRows,
      wasteRows,
      projectRows,
      lightRows,
    ] = await Promise.all([
      db.select().from(departments).orderBy(departments.name),
      db.select().from(complaintCategories).orderBy(complaintCategories.name),
      db.select().from(announcements).orderBy(desc(announcements.isPinned), desc(announcements.createdAt)).limit(8),
      db.select().from(governmentSchemes).orderBy(governmentSchemes.title),
      db.select().from(citizenFeedbacks).orderBy(desc(citizenFeedbacks.createdAt)).limit(6),
      db
        .select({
          status: complaints.status,
          total: count(),
        })
        .from(complaints)
        .groupBy(complaints.status),
      db.select({ total: count() }).from(users),
      db.select({ total: count() }).from(departmentEmployees),
      db.select().from(waterSchedules).orderBy(waterSchedules.ward),
      db.select().from(wasteRoutes).orderBy(wasteRoutes.routeCode),
      db.select().from(infrastructureProjects).orderBy(infrastructureProjects.projectCode),
      db.select().from(streetlights).orderBy(streetlights.poleCode),
    ]);

    const statusCounts: Record<string, number> = {};
    let totalComplaints = 0;
    for (const row of complaintStats) {
      const n = Number(row.total);
      statusCounts[row.status] = n;
      totalComplaints += n;
    }
    const resolvedComplaints =
      (statusCounts['resolved'] ?? 0) + (statusCounts['closed'] ?? 0) + (statusCounts['citizen_feedback'] ?? 0);
    const pendingComplaints = totalComplaints - resolvedComplaints;

    const avgRating =
      feedbackRows.length > 0
        ? Number((feedbackRows.reduce((s, f) => s + f.rating, 0) / feedbackRows.length).toFixed(1))
        : 0;

    res.json({
      stats: {
        totalDepartments: deptRows.length,
        totalEmployees: Number(empCountRow[0]?.total ?? 0),
        registeredUsers: Math.max(Number(citizenCountRow[0]?.total ?? 0), 1),
        totalComplaints,
        pendingComplaints,
        resolvedComplaints,
        resolutionRate: totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0,
        activeSchemes: schemeRows.filter((s) => s.status === 'open').length,
        avgRating,
        activeProjects: projectRows.length,
        operationalLights: lightRows.filter((l) => l.status === 'operational').length,
        totalLights: lightRows.length,
      },
      departments: deptRows,
      categories: catRows,
      announcements: annRows,
      schemes: schemeRows,
      feedbacks: feedbackRows,
      waterSchedules: waterRows,
      wasteRoutes: wasteRows,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load public overview');
  }
});

app.get('/api/public/track/:trackingId', async (req: Request, res: Response) => {
  try {
    const rawId = String(req.params.trackingId || '').trim().toUpperCase();
    if (!rawId) {
      res.status(400).json({ error: 'Please enter a valid complaint tracking ID.' });
      return;
    }
    const found = await db.select().from(complaints).where(eq(complaints.trackingId, rawId)).limit(1);
    if (found.length === 0) {
      res.status(404).json({ error: `No complaint found matching tracking ID ${rawId}.` });
      return;
    }
    const complaint = found[0];
    const [deptRow, catRow, history] = await Promise.all([
      db.select().from(departments).where(eq(departments.id, complaint.departmentId)).limit(1),
      db.select().from(complaintCategories).where(eq(complaintCategories.id, complaint.categoryId)).limit(1),
      db
        .select()
        .from(complaintStatusHistory)
        .where(eq(complaintStatusHistory.complaintId, complaint.id))
        .orderBy(complaintStatusHistory.createdAt),
    ]);

    res.json({
      complaint: {
        id: complaint.id,
        trackingId: complaint.trackingId,
        title: complaint.title,
        description: complaint.description,
        priority: complaint.priority,
        status: complaint.status,
        ward: complaint.ward,
        address: complaint.address,
        lat: complaint.lat,
        lng: complaint.lng,
        departmentName: deptRow[0]?.name ?? 'Municipal Desk',
        categoryName: catRow[0]?.name ?? 'General',
        assignedOfficer: complaint.assignedOfficer,
        resolutionNotes: complaint.resolutionNotes,
        escalated: complaint.escalated,
        citizenRating: complaint.citizenRating,
        citizenFeedback: complaint.citizenFeedback,
        createdAt: complaint.createdAt,
        updatedAt: complaint.updatedAt,
        resolvedAt: complaint.resolvedAt,
      },
      history,
    });
  } catch (err) {
    handleError(res, err, 'Failed to track complaint');
  }
});

app.get('/api/public/map-points', async (_req: Request, res: Response) => {
  try {
    const [deptRows, complaintRows, lightRows, emergencyRows, projectRows, wasteRows] = await Promise.all([
      db.select().from(departments),
      db.select().from(complaints).orderBy(desc(complaints.createdAt)),
      db.select().from(streetlights),
      db.select().from(emergencyRequests).orderBy(desc(emergencyRequests.createdAt)).limit(20),
      db.select().from(infrastructureProjects),
      db.select().from(wasteRoutes),
    ]);

    const deptMap = Object.fromEntries(deptRows.map((d) => [d.id, d.name]));

    // Deterministic ward anchor coords for project & waste route GIS layer markers
    const WARD_COORDS: Record<string, { lat: number; lng: number }> = {
      'Ward 1 - Central': { lat: 12.9766, lng: 77.5946 },
      'Ward 2 - Riverfront': { lat: 12.9818, lng: 77.5842 },
      'Ward 3 - Civic Plaza': { lat: 12.9722, lng: 77.6038 },
      'Ward 4 - Northgate': { lat: 12.9866, lng: 77.5978 },
      'Ward 5 - Industrial Park': { lat: 12.9608, lng: 77.5865 },
      'Ward 6 - Greenbelt': { lat: 12.9565, lng: 77.6118 },
      'Ward 7 - Westend': { lat: 12.9652, lng: 77.5762 },
      'Ward 8 - Harbor District': { lat: 12.9685, lng: 77.6178 },
    };

    const roadProjects = projectRows.map((p, idx) => {
      const anchor = WARD_COORDS[p.ward] ?? { lat: 12.9716, lng: 77.5946 };
      const offset = ((idx % 4) - 1.5) * 0.0022;
      return {
        id: p.id,
        projectCode: p.projectCode,
        title: p.title,
        category: p.category,
        ward: p.ward,
        contractor: p.contractor,
        progressPercent: p.progressPercent,
        status: p.status,
        lat: Number((anchor.lat + offset).toFixed(6)),
        lng: Number((anchor.lng - offset).toFixed(6)),
      };
    });

    const wasteHubs = wasteRows.map((w, idx) => {
      const anchor = WARD_COORDS[w.ward] ?? { lat: 12.9716, lng: 77.5946 };
      const offset = ((idx % 3) - 1) * 0.0028;
      return {
        id: w.id,
        routeCode: w.routeCode,
        zoneName: w.zoneName,
        ward: w.ward,
        vehicleNumber: w.vehicleNumber,
        driverName: w.driverName,
        pickupWindow: w.pickupWindow,
        segregationCompliance: w.segregationCompliance,
        status: w.status,
        lat: Number((anchor.lat - offset).toFixed(6)),
        lng: Number((anchor.lng + offset).toFixed(6)),
      };
    });

    const emergencyHubs = [
      { id: 1, code: 'SIM-FIR-01', name: 'Central Fire & Rescue Station (Simulated)', serviceType: 'fire', ward: 'Ward 1 - Central', phone: 'Dial 101 / 112 / 911', lat: 12.9754, lng: 77.5968 },
      { id: 2, code: 'SIM-MED-02', name: 'Riverfront Emergency Trauma Hub (Simulated)', serviceType: 'medical', ward: 'Ward 2 - Riverfront', phone: 'Dial 108 / 112 / 911', lat: 12.9832, lng: 77.5815 },
      { id: 3, code: 'SIM-POL-03', name: 'Civic Plaza Safety Command Post (Simulated)', serviceType: 'safety', ward: 'Ward 3 - Civic Plaza', phone: 'Dial 100 / 112 / 911', lat: 12.9704, lng: 77.6012 },
      { id: 4, code: 'SIM-FLO-04', name: 'Harbor Flood Relief Center (Simulated)', serviceType: 'disaster', ward: 'Ward 8 - Harbor District', phone: 'Dial 112 / 911', lat: 12.9668, lng: 77.6195 },
    ];

    res.json({
      departments: deptRows.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        category: d.category,
        address: d.officeAddress,
        phone: d.contactPhone,
        lat: d.lat,
        lng: d.lng,
      })),
      complaints: complaintRows.map((c) => ({
        id: c.id,
        trackingId: c.trackingId,
        title: c.title,
        departmentName: deptMap[c.departmentId] ?? 'Municipal',
        status: c.status,
        priority: c.priority,
        ward: c.ward,
        address: c.address,
        lat: c.lat,
        lng: c.lng,
      })),
      streetlights: lightRows,
      roadProjects,
      wasteHubs,
      emergencyHubs,
      emergencyCount: emergencyRows.length,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load city map markers');
  }
});

app.post('/api/public/contact', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(120),
      email: z.string().email(),
      subject: z.string().min(3).max(160),
      ward: z.string().optional(),
      message: z.string().min(10).max(2000),
    });
    const parsed = schema.parse(req.body);
    const [created] = await db
      .insert(contactMessages)
      .values({
        fullName: parsed.fullName,
        email: parsed.email,
        subject: parsed.subject,
        ward: parsed.ward || 'Ward 1 - Central',
        message: parsed.message,
      })
      .returning();
    await createNotification('super_admin', 'New Public Inquiry', `${parsed.fullName}: ${parsed.subject}`, 'info');
    res.status(201).json({ contact: created });
  } catch (err) {
    handleError(res, err, 'Failed to submit contact inquiry');
  }
});

// ========================
// AUTH & ROLE PROFILE
// ========================
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.dbUser!;
    const [profile] = await db.select().from(citizenProfiles).where(eq(citizenProfiles.userId, u.id)).limit(1);
    res.json({
      user: u,
      citizenProfile: profile ?? null,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load user profile');
  }
});

app.post('/api/auth/switch-role', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const validIds = USER_ROLES.map((r) => r.id);
    const schema = z.object({ role: z.string() });
    const { role } = schema.parse(req.body);
    if (!validIds.includes(role as (typeof validIds)[number])) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    await logAudit(
      req.dbUser!.email,
      role,
      'SWITCH_ROLE_PREVIEW',
      'Auth',
      String(updated.id),
      `Switched active workspace preview role from ${req.dbUser!.role} to ${role}.`,
    );

    res.json({ user: updated });
  } catch (err) {
    handleError(res, err, 'Failed to switch role');
  }
});

app.patch('/api/citizen/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(120),
      phone: z.string().max(40).optional(),
      ward: z.string().min(2).max(100),
      address: z.string().max(300).optional(),
      nationalIdRef: z.string().max(80).optional(),
      pincode: z.string().max(20).optional(),
      familyMembers: z.number().int().min(1).max(30).optional(),
      documentSummary: z.string().max(500).optional(),
    });
    const data = schema.parse(req.body);

    const [updatedUser] = await db
      .update(users)
      .set({
        fullName: data.fullName,
        phone: data.phone ?? '',
        ward: data.ward,
        address: data.address ?? '',
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    const [profile] = await db
      .insert(citizenProfiles)
      .values({
        userId: req.dbUser!.id,
        nationalIdRef: data.nationalIdRef ?? '',
        ward: data.ward,
        pincode: data.pincode ?? '',
        address: data.address ?? '',
        familyMembers: data.familyMembers ?? 1,
        documentSummary: data.documentSummary ?? '',
        verificationStatus: data.nationalIdRef ? 'under_review' : 'pending',
      })
      .onConflictDoUpdate({
        target: citizenProfiles.userId,
        set: {
          nationalIdRef: data.nationalIdRef ?? '',
          ward: data.ward,
          pincode: data.pincode ?? '',
          address: data.address ?? '',
          familyMembers: data.familyMembers ?? 1,
          documentSummary: data.documentSummary ?? '',
          verificationStatus: data.nationalIdRef ? 'under_review' : 'pending',
          updatedAt: new Date(),
        },
      })
      .returning();

    await logAudit(req.dbUser!.email, req.dbUser!.role, 'UPDATE_PROFILE', 'Citizens', String(req.dbUser!.id), 'Updated citizen profile and address record.');
    res.json({ user: updatedUser, citizenProfile: profile });
  } catch (err) {
    handleError(res, err, 'Failed to update citizen profile');
  }
});

// ========================
// COMPLAINTS WORKFLOW
// ========================
app.get('/api/complaints', async (req: Request, res: Response) => {
  try {
    const status = String(req.query.status || '').trim();
    const departmentId = Number(req.query.departmentId || 0);
    const search = String(req.query.search || '').trim();

    const conditions = [];
    if (status && status !== 'all') {
      conditions.push(eq(complaints.status, status));
    }
    if (departmentId > 0) {
      conditions.push(eq(complaints.departmentId, departmentId));
    }
    if (search) {
      conditions.push(
        or(
          ilike(complaints.trackingId, `%${search}%`),
          ilike(complaints.title, `%${search}%`),
          ilike(complaints.ward, `%${search}%`),
          ilike(complaints.address, `%${search}%`),
        ),
      );
    }

    const rows =
      conditions.length > 0
        ? await db.select().from(complaints).where(and(...conditions)).orderBy(desc(complaints.createdAt))
        : await db.select().from(complaints).orderBy(desc(complaints.createdAt));

    const [depts, cats, emps] = await Promise.all([
      db.select().from(departments),
      db.select().from(complaintCategories),
      db.select().from(departmentEmployees),
    ]);
    const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
    const catMap = Object.fromEntries(cats.map((c) => [c.id, c.name]));
    const empMap = Object.fromEntries(emps.map((e) => [e.id, e.fullName]));

    res.json({
      complaints: rows.map((c) => ({
        ...c,
        departmentName: deptMap[c.departmentId] ?? 'Municipal',
        categoryName: catMap[c.categoryId] ?? 'General',
        assignedWorkerName: c.assignedWorkerId ? (empMap[c.assignedWorkerId] ?? null) : null,
      })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to fetch complaints');
  }
});

app.get('/api/complaints/:id/history', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid complaint ID' });
      return;
    }
    const history = await db
      .select()
      .from(complaintStatusHistory)
      .where(eq(complaintStatusHistory.complaintId, id))
      .orderBy(complaintStatusHistory.createdAt);
    res.json({ history });
  } catch (err) {
    handleError(res, err, 'Failed to load complaint history');
  }
});

app.post('/api/complaints', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      title: z.string().min(4).max(160),
      description: z.string().min(10).max(2000),
      categoryId: z.number().int().positive(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
      ward: z.string().min(2).max(100),
      address: z.string().min(4).max(300),
      lat: z.number().min(-90).max(90).default(12.9716),
      lng: z.number().min(-180).max(180).default(77.5946),
      reporterName: z.string().min(2).max(120),
      reporterEmail: z.string().email(),
      reporterPhone: z.string().max(40).optional(),
      attachmentName: z.string().max(180).optional(),
      attachmentDataUrl: z.string().max(3_500_000).optional(),
      beforePhotoDataUrl: z.string().max(3_500_000).optional(),
      qrSourceCode: z.string().max(64).optional(),
      aiCategorySuggestion: z.string().optional(),
      aiPrioritySuggestion: z.string().optional(),
      aiSummary: z.string().optional(),
    });
    const data = schema.parse(req.body);

    const catRows = await db.select().from(complaintCategories).where(eq(complaintCategories.id, data.categoryId)).limit(1);
    if (catRows.length === 0) {
      res.status(400).json({ error: 'Selected complaint category does not exist.' });
      return;
    }
    const category = catRows[0];
    const deptRows = await db.select().from(departments).where(eq(departments.id, category.departmentId)).limit(1);
    const department = deptRows[0];

    const trackingNum = Math.floor(1000 + Math.random() * 9000);
    const trackingId = `SC360-2026-${trackingNum}${Date.now().toString().slice(-2)}`;
    const slaHours = category.slaHours ?? department?.slaHours ?? 48;
    const slaDueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000);
    const cleanQrCode = data.qrSourceCode?.trim().toUpperCase() || null;

    const [created] = await db
      .insert(complaints)
      .values({
        trackingId,
        title: data.title,
        description: data.description,
        categoryId: category.id,
        departmentId: category.departmentId,
        citizenId: req.dbUser?.id ?? null,
        reporterName: data.reporterName,
        reporterEmail: data.reporterEmail,
        reporterPhone: data.reporterPhone ?? '',
        priority: data.priority,
        status: 'submitted',
        ward: data.ward,
        address: data.address,
        lat: data.lat,
        lng: data.lng,
        attachmentName: data.attachmentName ?? null,
        attachmentDataUrl: data.attachmentDataUrl ?? null,
        beforePhotoDataUrl: data.beforePhotoDataUrl ?? data.attachmentDataUrl ?? null,
        qrSourceCode: cleanQrCode,
        slaDueAt,
        assignedOfficer: department?.headOfficer ?? null,
        aiCategorySuggestion: data.aiCategorySuggestion ?? null,
        aiPrioritySuggestion: data.aiPrioritySuggestion ?? null,
        aiSummary: data.aiSummary ?? null,
      })
      .returning();

    if (cleanQrCode) {
      await db
        .update(qrCheckpoints)
        .set({ complaintsCount: sql`${qrCheckpoints.complaintsCount} + 1` })
        .where(eq(qrCheckpoints.code, cleanQrCode));
    }

    // Award civic engagement points
    try {
      await db.insert(citizenRewards).values({
        userId: req.dbUser?.id ?? null,
        citizenEmail: data.reporterEmail,
        citizenName: data.reporterName,
        points: cleanQrCode ? 60 : 50,
        actionType: cleanQrCode ? 'qr_complaint_filed' : 'complaint_filed',
        description: cleanQrCode
          ? `Filed civic complaint via QR checkpoint ${cleanQrCode}`
          : `Filed verified complaint ${trackingId}`,
        referenceId: trackingId,
      });
    } catch (rewardErr) {
      console.error('Reward point insert skipped:', rewardErr);
    }

    await db.insert(complaintStatusHistory).values({
      complaintId: created.id,
      fromStatus: null,
      toStatus: 'submitted',
      changedByName: data.reporterName,
      changedByRole: req.dbUser?.role ?? 'citizen',
      note: cleanQrCode
        ? `Complaint registered via QR checkpoint ${cleanQrCode} (SLA: ${slaHours}h).`
        : `Complaint registered in SmartCity360 (SLA: ${slaHours}h).`,
    });

    await createNotification(
      'dept_officer',
      `New ${data.priority.toUpperCase()} Complaint ${trackingId}`,
      `${data.title} (${data.ward}) routed to ${department?.name ?? 'Department'}.`,
      data.priority === 'critical' ? 'critical' : 'info',
    );
    await logAudit(
      req.dbUser?.email ?? data.reporterEmail,
      req.dbUser?.role ?? 'citizen',
      'SUBMIT_COMPLAINT',
      'Complaints',
      trackingId,
      `Filed complaint "${data.title}" in ${data.ward}${cleanQrCode ? ` via QR ${cleanQrCode}` : ''}.`,
    );

    res.status(201).json({
      complaint: {
        ...created,
        departmentName: department?.name ?? 'Municipal',
        categoryName: category.name,
      },
    });
  } catch (err) {
    handleError(res, err, 'Failed to submit complaint');
  }
});

app.patch('/api/complaints/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['submitted', 'verified', 'assigned', 'in_progress', 'resolved', 'citizen_feedback', 'closed']),
      note: z.string().max(1000).optional(),
      assignedWorkerId: z.number().int().positive().nullable().optional(),
      resolutionNotes: z.string().max(1500).optional(),
      escalated: z.boolean().optional(),
      escalationReason: z.string().max(500).optional(),
      beforePhotoDataUrl: z.string().max(3_500_000).optional(),
      afterPhotoDataUrl: z.string().max(3_500_000).optional(),
    });
    const data = schema.parse(req.body);
    const existing = await db.select().from(complaints).where(eq(complaints.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const prev = existing[0];

    const [updated] = await db
      .update(complaints)
      .set({
        status: data.status,
        assignedWorkerId: data.assignedWorkerId !== undefined ? data.assignedWorkerId : prev.assignedWorkerId,
        resolutionNotes: data.resolutionNotes !== undefined ? data.resolutionNotes : prev.resolutionNotes,
        escalated: data.escalated !== undefined ? data.escalated : prev.escalated,
        escalationReason: data.escalationReason !== undefined ? data.escalationReason : prev.escalationReason,
        beforePhotoDataUrl: data.beforePhotoDataUrl !== undefined ? data.beforePhotoDataUrl : prev.beforePhotoDataUrl,
        afterPhotoDataUrl: data.afterPhotoDataUrl !== undefined ? data.afterPhotoDataUrl : prev.afterPhotoDataUrl,
        updatedAt: new Date(),
        resolvedAt: data.status === 'resolved' || data.status === 'closed' ? (prev.resolvedAt ?? new Date()) : prev.resolvedAt,
      })
      .where(eq(complaints.id, id))
      .returning();

    await db.insert(complaintStatusHistory).values({
      complaintId: id,
      fromStatus: prev.status,
      toStatus: data.status,
      changedByName: req.dbUser!.fullName,
      changedByRole: req.dbUser!.role,
      note: data.note ?? `Status moved from ${prev.status} to ${data.status}.`,
    });

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'UPDATE_COMPLAINT_STATUS',
      'Complaints',
      prev.trackingId,
      `Transitioned ${prev.trackingId}: ${prev.status} → ${data.status}`,
    );

    res.json({ complaint: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update complaint status');
  }
});

app.post('/api/complaints/:id/feedback', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().min(3).max(1000),
      citizenName: z.string().min(2).max(120).optional(),
    });
    const data = schema.parse(req.body);
    const existing = await db.select().from(complaints).where(eq(complaints.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const c = existing[0];
    const [updated] = await db
      .update(complaints)
      .set({
        citizenRating: data.rating,
        citizenFeedback: data.comment,
        status: 'closed',
        updatedAt: new Date(),
      })
      .where(eq(complaints.id, id))
      .returning();

    await db.insert(citizenFeedbacks).values({
      departmentId: c.departmentId,
      complaintId: c.id,
      citizenName: req.dbUser?.fullName ?? data.citizenName ?? c.reporterName,
      rating: data.rating,
      category: 'Complaint Resolution',
      comment: data.comment,
    });

    await db.insert(complaintStatusHistory).values({
      complaintId: id,
      fromStatus: c.status,
      toStatus: 'closed',
      changedByName: data.citizenName ?? c.reporterName,
      changedByRole: 'citizen',
      note: `Rated ${data.rating}/5: ${data.comment}`,
    });

    try {
      await db.insert(citizenRewards).values({
        userId: req.dbUser?.id ?? null,
        citizenEmail: req.dbUser?.email ?? c.reporterEmail,
        citizenName: req.dbUser?.fullName ?? data.citizenName ?? c.reporterName,
        points: 30,
        actionType: 'feedback_submitted',
        description: `Submitted verified resolution feedback for ${c.trackingId}`,
        referenceId: c.trackingId,
      });
    } catch (rewardErr) {
      console.error('Feedback reward insert skipped:', rewardErr);
    }

    res.json({ complaint: updated });
  } catch (err) {
    handleError(res, err, 'Failed to submit feedback');
  }
});

// ========================
// WORKSPACE DATA BUNDLES
// ========================
app.get('/api/departments', async (_req: Request, res: Response) => {
  try {
    const [deptRows, empRows, complaintCounts] = await Promise.all([
      db.select().from(departments).orderBy(departments.name),
      db.select().from(departmentEmployees).orderBy(departmentEmployees.fullName),
      db
        .select({
          departmentId: complaints.departmentId,
          status: complaints.status,
          total: count(),
        })
        .from(complaints)
        .groupBy(complaints.departmentId, complaints.status),
    ]);

    const deptMetrics: Record<number, { total: number; resolved: number }> = {};
    for (const row of complaintCounts) {
      const m = deptMetrics[row.departmentId] ?? { total: 0, resolved: 0 };
      const n = Number(row.total);
      m.total += n;
      if (row.status === 'resolved' || row.status === 'closed' || row.status === 'citizen_feedback') {
        m.resolved += n;
      }
      deptMetrics[row.departmentId] = m;
    }

    res.json({
      departments: deptRows.map((d) => ({
        ...d,
        employeeCount: empRows.filter((e) => e.departmentId === d.id).length,
        totalComplaints: deptMetrics[d.id]?.total ?? 0,
        resolvedComplaints: deptMetrics[d.id]?.resolved ?? 0,
      })),
      employees: empRows,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load departments');
  }
});

app.post('/api/departments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      code: z.string().min(2).max(10).toUpperCase(),
      name: z.string().min(3).max(100),
      category: z.string().min(2).max(60),
      headOfficer: z.string().min(2).max(100),
      contactEmail: z.string().email(),
      contactPhone: z.string().min(6).max(40),
      officeAddress: z.string().min(4).max(200),
      slaHours: z.number().int().min(1).max(720).default(48),
      description: z.string().min(10).max(600),
    });
    const data = schema.parse(req.body);
    const [created] = await db
      .insert(departments)
      .values({
        ...data,
        lat: 12.9716 + (Math.random() - 0.5) * 0.03,
        lng: 77.5946 + (Math.random() - 0.5) * 0.03,
      })
      .returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_DEPARTMENT', 'Departments', created.code, `Created department ${created.name}.`);
    res.status(201).json({ department: created });
  } catch (err) {
    handleError(res, err, 'Failed to create department');
  }
});

// ========================
// SERVICE MODULES (CRUD)
// ========================
app.get('/api/operations/waste', async (_req, res) => {
  try {
    const rows = await db.select().from(wasteRoutes).orderBy(wasteRoutes.routeCode);
    res.json({ routes: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load waste routes');
  }
});

app.post('/api/operations/waste', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      routeCode: z.string().min(2).max(20),
      ward: z.string().min(2),
      zoneName: z.string().min(2),
      scheduleDays: z.string().min(2),
      pickupWindow: z.string().min(2),
      vehicleNumber: z.string().min(2),
      driverName: z.string().min(2),
      segregationCompliance: z.number().int().min(0).max(100).default(85),
      recycledTonsMonthly: z.number().min(0).default(15),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(wasteRoutes).values({ ...data, status: 'active' }).returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_WASTE_ROUTE', 'Waste', created.routeCode, `Added waste route ${created.routeCode}.`);
    res.status(201).json({ route: created });
  } catch (err) {
    handleError(res, err, 'Failed to add waste route');
  }
});

app.patch('/api/operations/waste/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['active', 'delayed', 'completed', 'maintenance']),
      segregationCompliance: z.number().int().min(0).max(100).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(wasteRoutes)
      .set({ ...data, lastPickupAt: data.status === 'completed' ? 'Just now' : undefined })
      .where(eq(wasteRoutes.id, id))
      .returning();
    res.json({ route: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update waste route');
  }
});

app.get('/api/operations/water', async (_req, res) => {
  try {
    const rows = await db.select().from(waterSchedules).orderBy(waterSchedules.ward);
    res.json({ schedules: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load water schedules');
  }
});

app.patch('/api/operations/water/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      pressureStatus: z.enum(['nominal', 'low_pressure', 'outage']).optional(),
      qualityPh: z.number().min(0).max(14).optional(),
      tdsPpm: z.number().int().min(0).max(2000).optional(),
      outageNotice: z.string().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(waterSchedules)
      .set({ ...data, lastTestedAt: 'Updated just now' })
      .where(eq(waterSchedules.id, id))
      .returning();
    res.json({ schedule: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update water schedule');
  }
});

app.get('/api/operations/infrastructure', async (_req, res) => {
  try {
    const [projects, depts] = await Promise.all([
      db.select().from(infrastructureProjects).orderBy(infrastructureProjects.projectCode),
      db.select().from(departments),
    ]);
    const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
    res.json({
      projects: projects.map((p) => ({ ...p, departmentName: deptMap[p.departmentId] ?? 'Municipal' })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load infrastructure projects');
  }
});

app.post('/api/operations/infrastructure', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      projectCode: z.string().min(3).max(24),
      title: z.string().min(4).max(160),
      category: z.enum(['road', 'drainage', 'bridge', 'streetlight', 'public_building']),
      departmentId: z.number().int().positive(),
      ward: z.string().min(2),
      contractor: z.string().min(2),
      budgetAllocated: z.number().positive(),
      startDate: z.string().min(4),
      targetDate: z.string().min(4),
      notes: z.string().optional(),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(infrastructureProjects).values({ ...data, status: 'planned', progressPercent: 0, budgetSpent: 0 }).returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_PROJECT', 'Infrastructure', created.projectCode, `Created project ${created.title}.`);
    res.status(201).json({ project: created });
  } catch (err) {
    handleError(res, err, 'Failed to create project');
  }
});

app.patch('/api/operations/infrastructure/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      progressPercent: z.number().int().min(0).max(100),
      budgetSpent: z.number().min(0).optional(),
      status: z.enum(['planned', 'in_progress', 'delayed', 'completed']),
    });
    const data = schema.parse(req.body);
    const [updated] = await db.update(infrastructureProjects).set(data).where(eq(infrastructureProjects.id, id)).returning();
    res.json({ project: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update project');
  }
});

app.get('/api/operations/electricity', async (_req, res) => {
  try {
    const rows = await db.select().from(streetlights).orderBy(streetlights.poleCode);
    res.json({ streetlights: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load streetlights');
  }
});

app.patch('/api/operations/electricity/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({ status: z.enum(['operational', 'faulty', 'maintenance']) });
    const { status } = schema.parse(req.body);
    const [updated] = await db
      .update(streetlights)
      .set({ status, lastInspectedAt: new Date().toISOString().slice(0, 10) })
      .where(eq(streetlights.id, id))
      .returning();
    res.json({ streetlight: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update streetlight status');
  }
});

app.get('/api/operations/health', async (_req, res) => {
  try {
    const rows = await db.select().from(healthRecords).orderBy(desc(healthRecords.scheduledDate));
    res.json({ records: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load health records');
  }
});

app.post('/api/operations/health', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      recordType: z.enum(['inspection', 'sanitation', 'mosquito_control', 'health_camp']),
      title: z.string().min(4).max(160),
      ward: z.string().min(2),
      location: z.string().min(2),
      scheduledDate: z.string().min(4),
      officerName: z.string().min(2),
      summary: z.string().min(5).max(800),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(healthRecords).values({ ...data, status: 'scheduled' }).returning();
    res.status(201).json({ record: created });
  } catch (err) {
    handleError(res, err, 'Failed to create health record');
  }
});

app.get('/api/operations/traffic', async (_req, res) => {
  try {
    const rows = await db.select().from(trafficIncidents).orderBy(desc(trafficIncidents.reportedAt));
    res.json({ incidents: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load traffic incidents');
  }
});

app.post('/api/operations/traffic', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().min(4).max(160),
      incidentType: z.enum(['blockage', 'congestion', 'signal_fault', 'parking', 'transit_delay']),
      ward: z.string().min(2),
      location: z.string().min(2),
      severity: z.enum(['low', 'medium', 'high']).default('medium'),
    });
    const data = schema.parse(req.body);
    const incidentCode = `TRF-2026-${Math.floor(100 + Math.random() * 899)}`;
    const [created] = await db.insert(trafficIncidents).values({ ...data, incidentCode, status: 'reported' }).returning();
    res.status(201).json({ incident: created });
  } catch (err) {
    handleError(res, err, 'Failed to report traffic incident');
  }
});

app.patch('/api/operations/traffic/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({ status: z.enum(['reported', 'managing', 'cleared']) });
    const { status } = schema.parse(req.body);
    const [updated] = await db.update(trafficIncidents).set({ status }).where(eq(trafficIncidents.id, id)).returning();
    res.json({ incident: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update traffic incident');
  }
});

// ========================
// EMERGENCY REQUEST LOGS
// ========================
app.get('/api/emergency', async (_req, res) => {
  try {
    const rows = await db.select().from(emergencyRequests).orderBy(desc(emergencyRequests.createdAt));
    res.json({ requests: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load emergency request logs');
  }
});

app.post('/api/emergency', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      emergencyType: z.enum(['fire', 'ambulance', 'hazard', 'rescue', 'flood']),
      severity: z.enum(['high', 'critical']).default('high'),
      title: z.string().min(4).max(160),
      description: z.string().min(8).max(1000),
      location: z.string().min(3).max(200),
      ward: z.string().min(2),
      reporterName: z.string().min(2),
      reporterPhone: z.string().min(6),
    });
    const data = schema.parse(req.body);
    const requestCode = `EMG-SIM-${Math.floor(400 + Math.random() * 599)}`;
    const [created] = await db
      .insert(emergencyRequests)
      .values({ ...data, requestCode, status: 'logged', assignedUnit: 'Pending Officer Review (Demo)' })
      .returning();

    await createNotification('emergency_officer', `Logged Request ${requestCode}`, `${data.title} (${data.ward})`, 'critical');
    await logAudit(req.dbUser?.email ?? data.reporterName, req.dbUser?.role ?? 'citizen', 'LOG_EMERGENCY_REQUEST', 'Emergency', requestCode, `Logged simulated emergency request: ${data.title}`);
    res.status(201).json({ request: created });
  } catch (err) {
    handleError(res, err, 'Failed to log emergency request');
  }
});

app.patch('/api/emergency/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['logged', 'acknowledged', 'dispatched_sim', 'resolved']),
      assignedUnit: z.string().max(120).optional(),
      responseNote: z.string().max(800).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(emergencyRequests)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(emergencyRequests.id, id))
      .returning();
    res.json({ request: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update emergency record');
  }
});

// ========================
// FIELD WORKERS & TASKS
// ========================
app.get('/api/field-workers', async (_req, res) => {
  try {
    const [emps, tasks, attendance, depts] = await Promise.all([
      db.select().from(departmentEmployees).orderBy(departmentEmployees.fullName),
      db.select().from(fieldWorkerTasks).orderBy(desc(fieldWorkerTasks.createdAt)),
      db.select().from(fieldWorkerAttendance).orderBy(desc(fieldWorkerAttendance.attendanceDate)).limit(50),
      db.select().from(departments),
    ]);
    const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
    const empMap = Object.fromEntries(emps.map((e) => [e.id, e.fullName]));

    res.json({
      employees: emps.map((e) => ({ ...e, departmentName: deptMap[e.departmentId] ?? 'Municipal' })),
      tasks: tasks.map((t) => ({
        ...t,
        departmentName: deptMap[t.departmentId] ?? 'Municipal',
        employeeName: empMap[t.employeeId] ?? 'Unassigned',
      })),
      attendance: attendance.map((a) => ({ ...a, employeeName: empMap[a.employeeId] ?? 'Staff' })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load field worker data');
  }
});

app.post('/api/field-workers/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      employeeId: z.number().int().positive(),
      departmentId: z.number().int().positive(),
      complaintId: z.number().int().positive().nullable().optional(),
      title: z.string().min(4).max(200),
      location: z.string().min(3).max(200),
      scheduledDate: z.string().min(4),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(fieldWorkerTasks).values({ ...data, status: 'pending' }).returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'ASSIGN_TASK', 'Field Workers', String(created.id), `Assigned task "${data.title}".`);
    res.status(201).json({ task: created });
  } catch (err) {
    handleError(res, err, 'Failed to assign task');
  }
});

app.patch('/api/field-workers/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['pending', 'in_progress', 'completed', 'blocked']),
      completionNotes: z.string().max(1000).optional(),
      evidenceDataUrl: z.string().max(3_500_000).optional(),
      beforePhotoDataUrl: z.string().max(3_500_000).optional(),
      afterPhotoDataUrl: z.string().max(3_500_000).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(fieldWorkerTasks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(fieldWorkerTasks.id, id))
      .returning();

    if (data.status === 'completed' && updated) {
      await db
        .update(departmentEmployees)
        .set({ tasksCompleted: sql`${departmentEmployees.tasksCompleted} + 1` })
        .where(eq(departmentEmployees.id, updated.employeeId));
      // Sync before/after verification photos back to linked complaint if present
      if (updated.complaintId && (data.beforePhotoDataUrl || data.afterPhotoDataUrl)) {
        await db
          .update(complaints)
          .set({
            ...(data.beforePhotoDataUrl ? { beforePhotoDataUrl: data.beforePhotoDataUrl } : {}),
            ...(data.afterPhotoDataUrl ? { afterPhotoDataUrl: data.afterPhotoDataUrl } : {}),
            updatedAt: new Date(),
          })
          .where(eq(complaints.id, updated.complaintId));
      }
    }
    res.json({ task: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update task');
  }
});

app.post('/api/field-workers/tasks/:id/checkin', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      note: z.string().max(300).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(fieldWorkerTasks)
      .set({
        checkInLat: data.lat,
        checkInLng: data.lng,
        checkInAt: new Date(),
        status: 'in_progress',
        completionNotes: data.note ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(fieldWorkerTasks.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'FIELD_GPS_CHECKIN',
      'Field Workers',
      String(id),
      `Checked in at GPS (${data.lat.toFixed(5)}, ${data.lng.toFixed(5)}) for "${updated.title}".`,
    );
    res.json({ task: updated });
  } catch (err) {
    handleError(res, err, 'Failed to record GPS check-in');
  }
});

app.patch('/api/field-workers/tasks/:id/supervisor-review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      supervisorStatus: z.enum(['pending_review', 'approved', 'revision_requested']),
      supervisorNote: z.string().max(500).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(fieldWorkerTasks)
      .set({
        supervisorStatus: data.supervisorStatus,
        supervisorNote: data.supervisorNote ?? '',
        supervisorReviewedAt: new Date(),
        ...(data.supervisorStatus === 'revision_requested' ? { status: 'in_progress' } : {}),
        updatedAt: new Date(),
      })
      .where(eq(fieldWorkerTasks.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'SUPERVISOR_TASK_REVIEW',
      'Field Workers',
      String(id),
      `Supervisor marked task "${updated.title}" as ${data.supervisorStatus}.`,
    );
    res.json({ task: updated });
  } catch (err) {
    handleError(res, err, 'Failed to record supervisor review');
  }
});

app.post('/api/field-workers/attendance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      employeeId: z.number().int().positive(),
      status: z.enum(['present', 'absent', 'late', 'field_duty']),
      notes: z.string().max(300).optional(),
    });
    const data = schema.parse(req.body);
    const now = new Date();
    const [created] = await db
      .insert(fieldWorkerAttendance)
      .values({
        employeeId: data.employeeId,
        attendanceDate: now.toISOString().slice(0, 10),
        status: data.status,
        checkInTime: now.toTimeString().slice(0, 5),
        notes: data.notes ?? '',
      })
      .returning();
    res.status(201).json({ attendance: created });
  } catch (err) {
    handleError(res, err, 'Failed to record attendance');
  }
});

// ========================
// SCHEMES & APPLICATIONS
// ========================
app.get('/api/schemes', async (_req, res) => {
  try {
    const [schemes, apps, depts] = await Promise.all([
      db.select().from(governmentSchemes).orderBy(governmentSchemes.title),
      db.select().from(schemeApplications).orderBy(desc(schemeApplications.createdAt)),
      db.select().from(departments),
    ]);
    const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
    const schemeMap = Object.fromEntries(schemes.map((s) => [s.id, s.title]));
    res.json({
      schemes: schemes.map((s) => ({ ...s, departmentName: deptMap[s.departmentId] ?? 'Municipal' })),
      applications: apps.map((a) => ({ ...a, schemeTitle: schemeMap[a.schemeId] ?? 'Scheme' })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load government schemes');
  }
});

app.post('/api/schemes/:id/apply', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schemeId = Number(req.params.id);
    const schema = z.object({
      applicantName: z.string().min(2).max(120),
      applicantEmail: z.string().email(),
      ward: z.string().min(2),
      documentSummary: z.string().min(5).max(800),
    });
    const data = schema.parse(req.body);
    const applicationCode = `APP-2026-${Math.floor(500 + Math.random() * 499)}`;
    const [created] = await db
      .insert(schemeApplications)
      .values({
        applicationCode,
        schemeId,
        userId: req.dbUser?.id ?? null,
        ...data,
        status: 'submitted',
      })
      .returning();
    await logAudit(req.dbUser?.email ?? data.applicantEmail, req.dbUser?.role ?? 'citizen', 'APPLY_SCHEME', 'Schemes', applicationCode, `Submitted application for scheme #${schemeId}.`);
    res.status(201).json({ application: created });
  } catch (err) {
    handleError(res, err, 'Failed to submit scheme application');
  }
});

app.patch('/api/schemes/applications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['submitted', 'under_review', 'approved', 'rejected']),
      reviewerNote: z.string().max(600).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(schemeApplications)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schemeApplications.id, id))
      .returning();
    res.json({ application: updated });
  } catch (err) {
    handleError(res, err, 'Failed to review application');
  }
});

// ========================
// ANNOUNCEMENTS & NOTIFS
// ========================
app.get('/api/announcements', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(announcements)
      .orderBy(desc(announcements.isPinned), desc(announcements.createdAt));
    res.json({ announcements: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load announcements');
  }
});

app.post('/api/announcements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().min(4).max(160),
      category: z.enum(['city_notice', 'emergency_alert', 'department', 'event', 'scheme']),
      severity: z.enum(['info', 'warning', 'critical']).default('info'),
      targetWard: z.string().default('All Wards'),
      body: z.string().min(10).max(2000),
      isPinned: z.boolean().default(false),
    });
    const data = schema.parse(req.body);
    const [created] = await db
      .insert(announcements)
      .values({ ...data, publishedBy: req.dbUser!.fullName })
      .returning();
    await createNotification('all', data.title, data.body.slice(0, 120), data.severity);
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'PUBLISH_ANNOUNCEMENT', 'Announcements', String(created.id), `Published "${data.title}".`);
    res.status(201).json({ announcement: created });
  } catch (err) {
    handleError(res, err, 'Failed to publish announcement');
  }
});

app.delete('/api/announcements/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    await db.delete(announcements).where(eq(announcements.id, id));
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete announcement');
  }
});

app.get('/api/notifications', async (_req, res) => {
  try {
    const rows = await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(30);
    res.json({ notifications: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load notifications');
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
    res.json({ updated: true });
  } catch (err) {
    handleError(res, err, 'Failed to mark notification read');
  }
});

// ========================
// FINANCE & BUDGETS
// ========================
app.get('/api/finance', async (_req, res) => {
  try {
    const [budgets, expenses, depts, projects] = await Promise.all([
      db.select().from(departmentBudgets),
      db.select().from(projectExpenses).orderBy(desc(projectExpenses.createdAt)),
      db.select().from(departments),
      db.select().from(infrastructureProjects),
    ]);
    const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
    const projMap = Object.fromEntries(projects.map((p) => [p.id, p.title]));
    res.json({
      budgets: budgets.map((b) => ({ ...b, departmentName: deptMap[b.departmentId] ?? 'Municipal' })),
      expenses: expenses.map((e) => ({
        ...e,
        departmentName: deptMap[e.departmentId] ?? 'Municipal',
        projectTitle: e.projectId ? (projMap[e.projectId] ?? null) : null,
      })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load finance data');
  }
});

app.post('/api/finance/expenses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      departmentId: z.number().int().positive(),
      projectId: z.number().int().positive().nullable().optional(),
      description: z.string().min(4).max(240),
      vendor: z.string().min(2).max(120),
      amount: z.number().positive(),
      expenseDate: z.string().min(4),
    });
    const data = schema.parse(req.body);
    const [created] = await db
      .insert(projectExpenses)
      .values({ ...data, requestedBy: req.dbUser!.fullName, status: 'pending' })
      .returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'SUBMIT_EXPENSE', 'Finance', String(created.id), `Submitted $${data.amount} expense to ${data.vendor}.`);
    res.status(201).json({ expense: created });
  } catch (err) {
    handleError(res, err, 'Failed to submit expense');
  }
});

app.patch('/api/finance/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({ status: z.enum(['approved', 'rejected']) });
    const { status } = schema.parse(req.body);
    const existing = await db.select().from(projectExpenses).where(eq(projectExpenses.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }
    const exp = existing[0];
    const [updated] = await db.update(projectExpenses).set({ status }).where(eq(projectExpenses.id, id)).returning();
    if (status === 'approved' && exp.status !== 'approved') {
      await db
        .update(departmentBudgets)
        .set({ utilizedAmount: sql`${departmentBudgets.utilizedAmount} + ${exp.amount}`, updatedAt: new Date() })
        .where(eq(departmentBudgets.departmentId, exp.departmentId));
    }
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'REVIEW_EXPENSE', 'Finance', String(id), `${status.toUpperCase()} expense $${exp.amount}.`);
    res.json({ expense: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update expense');
  }
});

// ========================
// FEEDBACK & ADMIN
// ========================
app.get('/api/feedback', async (_req, res) => {
  try {
    const [rows, depts] = await Promise.all([
      db.select().from(citizenFeedbacks).orderBy(desc(citizenFeedbacks.createdAt)),
      db.select().from(departments),
    ]);
    const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
    res.json({
      feedbacks: rows.map((f) => ({
        ...f,
        departmentName: f.departmentId ? (deptMap[f.departmentId] ?? 'General') : 'General',
      })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load feedback');
  }
});

app.post('/api/feedback', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      departmentId: z.number().int().positive().nullable().optional(),
      citizenName: z.string().min(2).max(120),
      rating: z.number().int().min(1).max(5),
      category: z.string().min(2).max(80),
      comment: z.string().min(5).max(1000),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(citizenFeedbacks).values(data).returning();
    res.status(201).json({ feedback: created });
  } catch (err) {
    handleError(res, err, 'Failed to save feedback');
  }
});

app.get('/api/admin/overview', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const [userRows, logRows, contactRows, profileRows] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80),
      db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(30),
      db.select().from(citizenProfiles),
    ]);
    res.json({
      users: userRows,
      auditLogs: logRows,
      contactMessages: contactRows,
      citizenProfiles: profileRows,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load admin overview');
  }
});

app.patch('/api/admin/users/:id/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({ idVerified: z.boolean() });
    const { idVerified } = schema.parse(req.body);
    const [updated] = await db.update(users).set({ idVerified, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    await db
      .update(citizenProfiles)
      .set({ verificationStatus: idVerified ? 'verified' : 'pending' })
      .where(eq(citizenProfiles.userId, id));
    res.json({ user: updated });
  } catch (err) {
    handleError(res, err, 'Failed to verify user');
  }
});

// ========================
// ANALYTICS
// ========================
app.get('/api/analytics', async (_req, res) => {
  try {
    const [complaintRows, deptRows, budgetRows, empRows, feedbackRows, wasteRows] = await Promise.all([
      db.select().from(complaints),
      db.select().from(departments),
      db.select().from(departmentBudgets),
      db.select().from(departmentEmployees),
      db.select().from(citizenFeedbacks),
      db.select().from(wasteRoutes),
    ]);

    const deptMap = Object.fromEntries(deptRows.map((d) => [d.id, d.name]));

    const byStatus: Record<string, number> = {};
    const byDepartment: Record<string, { total: number; resolved: number; critical: number }> = {};
    const byWard: Record<string, number> = {};
    const byPriority: Record<string, number> = {};

    for (const d of deptRows) {
      byDepartment[d.name] = { total: 0, resolved: 0, critical: 0 };
    }

    for (const c of complaintRows) {
      byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;
      byWard[c.ward] = (byWard[c.ward] ?? 0) + 1;
      byPriority[c.priority] = (byPriority[c.priority] ?? 0) + 1;
      const dName = deptMap[c.departmentId] ?? 'Other';
      if (!byDepartment[dName]) byDepartment[dName] = { total: 0, resolved: 0, critical: 0 };
      byDepartment[dName].total += 1;
      if (c.status === 'resolved' || c.status === 'closed' || c.status === 'citizen_feedback') {
        byDepartment[dName].resolved += 1;
      }
      if (c.priority === 'critical' || c.priority === 'high') {
        byDepartment[dName].critical += 1;
      }
    }

    res.json({
      byStatus,
      byDepartment,
      byWard,
      byPriority,
      budgets: budgetRows.map((b) => ({
        department: deptMap[b.departmentId] ?? 'Municipal',
        allocated: b.allocatedAmount,
        utilized: b.utilizedAmount,
        committed: b.committedAmount,
      })),
      workers: empRows.map((e) => ({
        name: e.fullName,
        department: deptMap[e.departmentId] ?? 'Municipal',
        attendanceRate: e.attendanceRate,
        tasksCompleted: e.tasksCompleted,
      })),
      wasteSummary: wasteRows.map((w) => ({
        routeCode: w.routeCode,
        ward: w.ward,
        compliance: w.segregationCompliance,
        recycledTons: w.recycledTonsMonthly,
      })),
      avgRating:
        feedbackRows.length > 0
          ? Number((feedbackRows.reduce((s, f) => s + f.rating, 0) / feedbackRows.length).toFixed(2))
          : 0,
      totalFeedbacks: feedbackRows.length,
    });
  } catch (err) {
    handleError(res, err, 'Failed to compute analytics');
  }
});

// ========================
// GEMINI AI ASSISTANT
// ========================
app.post('/api/ai/triage-complaint', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(200),
      description: z.string().min(5).max(2000),
      ward: z.string().default('Ward 1 - Central'),
    });
    const data = schema.parse(req.body);
    const [catRows, deptRows, recent] = await Promise.all([
      db.select().from(complaintCategories),
      db.select().from(departments),
      db.select().from(complaints).orderBy(desc(complaints.createdAt)).limit(20),
    ]);

    const result = await analyzeComplaintWithGemini({
      title: data.title,
      description: data.description,
      ward: data.ward,
      categories: catRows.map((c) => c.name),
      departments: deptRows.map((d) => d.name),
      existingTitles: recent.map((c) => ({ trackingId: c.trackingId, title: c.title, ward: c.ward })),
    });
    res.json({ triage: result });
  } catch (err) {
    handleError(res, err, 'AI complaint analysis failed');
  }
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      message: z.string().min(1).max(2000),
      language: z.enum(['en', 'hi', 'gu']).default('en'),
      history: z
        .array(
          z.object({
            role: z.enum(['user', 'assistant']),
            text: z.string(),
          }),
        )
        .default([]),
    });
    const data = schema.parse(req.body);

    const [depts, schemes, anns, complaintCounts, envRows, parkingRows, facilityRows] = await Promise.all([
      db.select().from(departments),
      db.select().from(governmentSchemes),
      db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(5),
      db.select({ status: complaints.status, total: count() }).from(complaints).groupBy(complaints.status),
      db.select().from(environmentalReadings).orderBy(desc(environmentalReadings.recordedAt)).limit(8),
      db.select().from(parkingZones),
      db.select().from(publicFacilities).limit(10),
    ]);

    const avgAqi =
      envRows.length > 0 ? Math.round(envRows.reduce((s, r) => s + r.aqi, 0) / envRows.length) : 0;
    const openParkingSlots = parkingRows.reduce((s, p) => s + Math.max(0, p.totalSlots - p.occupiedSlots), 0);

    const cityContext = [
      `Departments (${depts.length}): ${depts.map((d) => `${d.name} (SLA ${d.slaHours}h, Head: ${d.headOfficer})`).join('; ')}`,
      `Active schemes: ${schemes.map((s) => `${s.title} — ${s.benefitSummary} (Deadline: ${s.deadlineDate})`).join('; ')}`,
      `Recent announcements: ${anns.map((a) => `${a.title} [${a.targetWard}]`).join('; ')}`,
      `Complaint counts by status: ${complaintCounts.map((c) => `${c.status}: ${c.total}`).join(', ')}`,
      `Environment summary: Average AQI ${avgAqi} across ${envRows.length} recent ward readings.`,
      `Smart Parking summary: ${openParkingSlots} open spaces available across ${parkingRows.length} hubs.`,
      `Public Facilities sample: ${facilityRows.map((f) => `${f.name} (${f.facilityType}, ${f.ward})`).join('; ')}`,
    ].join('\n');

    const reply = await chatWithCityAssistant({
      message: data.message,
      history: data.history,
      cityContext,
      language: data.language,
    });
    res.json({ reply });
  } catch (err) {
    handleError(res, err, 'AI assistant request failed');
  }
});

app.post('/api/ai/management-report', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      focusArea: z.string().min(3).max(200).default('City-wide SLA, complaints, and budget utilization'),
    });
    const { focusArea } = schema.parse(req.body);

    const [complaintRows, deptRows, budgetRows, projRows] = await Promise.all([
      db.select().from(complaints),
      db.select().from(departments),
      db.select().from(departmentBudgets),
      db.select().from(infrastructureProjects),
    ]);

    const totalBudget = budgetRows.reduce((s, b) => s + b.allocatedAmount, 0);
    const totalUtilized = budgetRows.reduce((s, b) => s + b.utilizedAmount, 0);
    const resolved = complaintRows.filter((c) => c.status === 'resolved' || c.status === 'closed').length;
    const critical = complaintRows.filter((c) => c.priority === 'critical' || c.escalated).length;

    const metricsSummary = [
      `Departments: ${deptRows.length}`,
      `Total complaints: ${complaintRows.length}, Resolved/Closed: ${resolved}, Pending: ${complaintRows.length - resolved}, Critical/Escalated: ${critical}`,
      `Total budget allocated: $${totalBudget.toLocaleString()}, Utilized: $${totalUtilized.toLocaleString()} (${totalBudget ? Math.round((totalUtilized / totalBudget) * 100) : 0}%)`,
      `Infrastructure projects (${projRows.length}): ${projRows.map((p) => `${p.title} (${p.progressPercent}%, ${p.status})`).join('; ')}`,
    ].join('\n');

    const report = await generateManagementReport({
      role: req.dbUser!.role,
      focusArea,
      metricsSummary,
    });

    await logAudit(req.dbUser!.email, req.dbUser!.role, 'GENERATE_AI_REPORT', 'AI Assistant', focusArea, 'Generated executive municipal briefing via Gemini.');
    res.json({ report });
  } catch (err) {
    handleError(res, err, 'Failed to generate AI management report');
  }
});

// ========================
// V2: COMMAND CENTER & SLA AUTOMATION
// ========================
function computeAqiStatus(aqi: number): string {
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'moderate';
  if (aqi <= 150) return 'sensitive';
  return 'unhealthy';
}

app.get('/api/command-center', async (_req: Request, res: Response) => {
  try {
    const [
      complaintRows,
      deptRows,
      catRows,
      envRows,
      parkingRows,
      emergencyRows,
      taskRows,
      serviceRows,
      auditRows,
      contractorRows,
      projectRows,
    ] = await Promise.all([
      db.select().from(complaints).orderBy(desc(complaints.createdAt)),
      db.select().from(departments),
      db.select().from(complaintCategories),
      db.select().from(environmentalReadings).orderBy(desc(environmentalReadings.recordedAt)),
      db.select().from(parkingZones).orderBy(parkingZones.zoneCode),
      db.select().from(emergencyRequests).orderBy(desc(emergencyRequests.createdAt)).limit(10),
      db.select().from(fieldWorkerTasks),
      db.select().from(digitalServiceRequests),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10),
      db.select().from(contractors),
      db.select().from(infrastructureProjects),
    ]);

    const deptMap = Object.fromEntries(deptRows.map((d) => [d.id, d]));
    const catMap = Object.fromEntries(catRows.map((c) => [c.id, c]));
    const now = Date.now();

    const activeComplaints = complaintRows.filter((c) => !['resolved', 'closed'].includes(c.status));
    const slaBreached = activeComplaints.filter((c) => {
      const catSla = catMap[c.categoryId]?.slaHours ?? deptMap[c.departmentId]?.slaHours ?? 48;
      const dueMs = c.slaDueAt ? new Date(c.slaDueAt).getTime() : new Date(c.createdAt).getTime() + catSla * 3600 * 1000;
      return dueMs < now;
    });
    const slaAtRisk = activeComplaints.filter((c) => {
      const catSla = catMap[c.categoryId]?.slaHours ?? deptMap[c.departmentId]?.slaHours ?? 48;
      const dueMs = c.slaDueAt ? new Date(c.slaDueAt).getTime() : new Date(c.createdAt).getTime() + catSla * 3600 * 1000;
      const remainingHrs = (dueMs - now) / (3600 * 1000);
      return remainingHrs >= 0 && remainingHrs <= 12;
    });

    const wardLoad: Record<string, { total: number; active: number; critical: number }> = {};
    for (const c of complaintRows) {
      const row = wardLoad[c.ward] ?? { total: 0, active: 0, critical: 0 };
      row.total += 1;
      if (!['resolved', 'closed'].includes(c.status)) row.active += 1;
      if (c.priority === 'critical' || c.priority === 'high') row.critical += 1;
      wardLoad[c.ward] = row;
    }

    const avgAqi = envRows.length > 0 ? Math.round(envRows.reduce((s, r) => s + r.aqi, 0) / envRows.length) : 0;
    const worstEnv = envRows.length > 0 ? [...envRows].sort((a, b) => b.aqi - a.aqi)[0] : null;
    const totalParkingSlots = parkingRows.reduce((s, p) => s + p.totalSlots, 0);
    const occupiedParkingSlots = parkingRows.reduce((s, p) => s + p.occupiedSlots, 0);
    const checkedInTasks = taskRows.filter((t) => Boolean(t.checkInAt)).length;
    const openEmergencySims = emergencyRows.filter((e) => e.status !== 'resolved').length;
    const pendingServices = serviceRows.filter((s) => s.status === 'submitted' || s.status === 'under_review').length;

    res.json({
      kpis: {
        totalComplaints: complaintRows.length,
        activeComplaints: activeComplaints.length,
        resolvedComplaints: complaintRows.length - activeComplaints.length,
        escalatedComplaints: complaintRows.filter((c) => c.escalated).length,
        slaBreachedCount: slaBreached.length,
        slaAtRiskCount: slaAtRisk.length,
        avgAqi,
        airStatus: computeAqiStatus(avgAqi),
        worstWard: worstEnv?.ward ?? 'N/A',
        worstAqi: worstEnv?.aqi ?? 0,
        parkingOccupancyPct: totalParkingSlots > 0 ? Math.round((occupiedParkingSlots / totalParkingSlots) * 100) : 0,
        openParkingSlots: Math.max(0, totalParkingSlots - occupiedParkingSlots),
        fieldTasksActive: taskRows.filter((t) => t.status !== 'completed').length,
        checkedInTasks,
        openEmergencySims,
        pendingServices,
        activeContractors: contractorRows.filter((c) => c.status === 'active').length,
      },
      wardHotspots: Object.entries(wardLoad)
        .map(([ward, stats]) => ({ ward, ...stats }))
        .sort((a, b) => b.active - a.active || b.total - a.total),
      slaWatchlist: slaBreached.slice(0, 8).map((c) => ({
        id: c.id,
        trackingId: c.trackingId,
        title: c.title,
        ward: c.ward,
        priority: c.priority,
        status: c.status,
        escalated: c.escalated,
        departmentName: deptMap[c.departmentId]?.name ?? 'Municipal',
      })),
      departmentPerformance: deptRows.map((d) => {
        const dComplaints = complaintRows.filter((c) => c.departmentId === d.id);
        const resolved = dComplaints.filter((c) => ['resolved', 'closed'].includes(c.status)).length;
        const breached = slaBreached.filter((c) => c.departmentId === d.id).length;
        return {
          id: d.id,
          code: d.code,
          name: d.name,
          slaHours: d.slaHours,
          total: dComplaints.length,
          resolved,
          breached,
          efficiencyPct: dComplaints.length > 0 ? Math.round((resolved / dComplaints.length) * 100) : 100,
        };
      }),
      infrastructureSummary: {
        totalProjects: projectRows.length,
        avgProgressPct:
          projectRows.length > 0
            ? Math.round(projectRows.reduce((s, p) => s + p.progressPercent, 0) / projectRows.length)
            : 0,
        projects: projectRows.slice(0, 5).map((p) => ({
          id: p.id,
          projectCode: p.projectCode,
          title: p.title,
          ward: p.ward,
          progressPercent: p.progressPercent,
          status: p.status,
        })),
      },
      recentAudit: auditRows,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load command center overview');
  }
});

app.post('/api/complaints/run-sla-escalation', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [complaintRows, deptRows, catRows] = await Promise.all([
      db.select().from(complaints),
      db.select().from(departments),
      db.select().from(complaintCategories),
    ]);
    const deptMap = Object.fromEntries(deptRows.map((d) => [d.id, d]));
    const catMap = Object.fromEntries(catRows.map((c) => [c.id, c]));
    const now = Date.now();

    const escalatedList: { id: number; trackingId: string; title: string; ward: string; hoursOverdue: number }[] = [];

    for (const c of complaintRows) {
      if (['resolved', 'closed'].includes(c.status) || c.escalated) continue;
      const catSla = catMap[c.categoryId]?.slaHours ?? deptMap[c.departmentId]?.slaHours ?? 48;
      const dueMs = c.slaDueAt ? new Date(c.slaDueAt).getTime() : new Date(c.createdAt).getTime() + catSla * 3600 * 1000;
      if (dueMs < now) {
        const hoursOverdue = Math.max(1, Math.round((now - dueMs) / (3600 * 1000)));
        const reason = `Auto-escalated by SLA monitor (${hoursOverdue}h past ${catSla}h SLA threshold).`;
        await db
          .update(complaints)
          .set({ escalated: true, escalationReason: reason, updatedAt: new Date() })
          .where(eq(complaints.id, c.id));
        await db.insert(complaintStatusHistory).values({
          complaintId: c.id,
          fromStatus: c.status,
          toStatus: c.status,
          changedByName: req.dbUser!.fullName,
          changedByRole: req.dbUser!.role,
          note: reason,
        });
        await createNotification(
          'commissioner',
          `SLA Escalation: ${c.trackingId}`,
          `${c.title} in ${c.ward} exceeded ${catSla}h SLA by ${hoursOverdue}h.`,
          'warning',
        );
        escalatedList.push({ id: c.id, trackingId: c.trackingId, title: c.title, ward: c.ward, hoursOverdue });
      }
    }

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'RUN_SLA_ESCALATION',
      'Command Center',
      `${escalatedList.length} escalated`,
      `Automated SLA sweep checked ${complaintRows.length} complaints; escalated ${escalatedList.length}.`,
    );

    res.json({
      checkedCount: complaintRows.length,
      escalatedCount: escalatedList.length,
      escalated: escalatedList,
    });
  } catch (err) {
    handleError(res, err, 'Failed to run SLA escalation check');
  }
});

app.post('/api/ai/predictive-analytics', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      horizonDays: z.number().int().min(7).max(90).default(30),
      language: z.enum(['en', 'hi', 'gu']).optional().default('en'),
    });
    const { horizonDays, language } = schema.parse(req.body ?? {});

    const [complaintRows, deptRows, envRows, parkingRows] = await Promise.all([
      db.select().from(complaints),
      db.select().from(departments),
      db.select().from(environmentalReadings).orderBy(desc(environmentalReadings.recordedAt)).limit(16),
      db.select().from(parkingZones),
    ]);
    const deptMap = Object.fromEntries(deptRows.map((d) => [d.id, d.name]));

    const wardCounts: Record<string, { total: number; open: number; critical: number }> = {};
    const deptCounts: Record<string, { total: number; open: number; escalated: number }> = {};

    for (const c of complaintRows) {
      const w = wardCounts[c.ward] ?? { total: 0, open: 0, critical: 0 };
      w.total += 1;
      if (!['resolved', 'closed'].includes(c.status)) w.open += 1;
      if (c.priority === 'high' || c.priority === 'critical') w.critical += 1;
      wardCounts[c.ward] = w;

      const dName = deptMap[c.departmentId] ?? 'Other';
      const d = deptCounts[dName] ?? { total: 0, open: 0, escalated: 0 };
      d.total += 1;
      if (!['resolved', 'closed'].includes(c.status)) d.open += 1;
      if (c.escalated) d.escalated += 1;
      deptCounts[dName] = d;
    }

    const metricsSummary = [
      `Total complaints: ${complaintRows.length}`,
      `By ward: ${Object.entries(wardCounts).map(([w, s]) => `${w} (total=${s.total}, open=${s.open}, high/crit=${s.critical})`).join('; ')}`,
      `By department: ${Object.entries(deptCounts).map(([d, s]) => `${d} (total=${s.total}, open=${s.open}, escalated=${s.escalated})`).join('; ')}`,
      `Environmental AQI snapshot: ${envRows.slice(0, 8).map((e) => `${e.ward}: AQI ${e.aqi} (${e.airStatus}), PM2.5 ${e.pm25}`).join('; ')}`,
      `Parking load: ${parkingRows.map((p) => `${p.name}: ${p.occupiedSlots}/${p.totalSlots}`).join('; ')}`,
    ].join('\n');

    const forecast = await generatePredictiveAnalytics({ metricsSummary, horizonDays, language });
    res.json({ forecast });
  } catch (err) {
    handleError(res, err, 'Predictive analytics generation failed');
  }
});

// ========================
// V2: SMART PARKING
// ========================
app.get('/api/operations/parking', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(parkingZones).orderBy(parkingZones.zoneCode);
    res.json({ zones: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load parking zones');
  }
});

app.patch('/api/operations/parking/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      occupiedSlots: z.number().int().min(0).optional(),
      evAvailable: z.number().int().min(0).optional(),
      status: z.enum(['open', 'full', 'maintenance']).optional(),
    });
    const data = schema.parse(req.body);
    const existing = await db.select().from(parkingZones).where(eq(parkingZones.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Parking zone not found.' });
      return;
    }
    const zone = existing[0];
    const nextOccupied =
      data.occupiedSlots !== undefined ? Math.min(zone.totalSlots, Math.max(0, data.occupiedSlots)) : zone.occupiedSlots;
    const nextEv =
      data.evAvailable !== undefined ? Math.min(zone.evSlots, Math.max(0, data.evAvailable)) : zone.evAvailable;
    const nextStatus =
      data.status ?? (nextOccupied >= zone.totalSlots ? 'full' : zone.status === 'maintenance' ? 'maintenance' : 'open');

    const [updated] = await db
      .update(parkingZones)
      .set({ occupiedSlots: nextOccupied, evAvailable: nextEv, status: nextStatus, updatedAt: new Date() })
      .where(eq(parkingZones.id, id))
      .returning();
    res.json({ zone: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update parking zone');
  }
});

// ========================
// V2: ENVIRONMENTAL MONITORING
// ========================
app.get('/api/operations/environment', async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(environmentalReadings)
      .orderBy(desc(environmentalReadings.recordedAt))
      .limit(60);
    res.json({ readings: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load environmental readings');
  }
});

app.post('/api/operations/environment', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      ward: z.string().min(2).max(100),
      stationName: z.string().min(3).max(120),
      aqi: z.number().int().min(0).max(500),
      pm25: z.number().min(0).max(1000),
      pm10: z.number().min(0).max(1000),
      noiseDb: z.number().min(0).max(160),
      temperatureC: z.number().min(-20).max(60),
      humidityPct: z.number().int().min(0).max(100),
      co2Ppm: z.number().int().min(250).max(5000).default(420),
    });
    const data = schema.parse(req.body);
    const airStatus = computeAqiStatus(data.aqi);
    const [created] = await db
      .insert(environmentalReadings)
      .values({ ...data, airStatus })
      .returning();
    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'LOG_ENV_READING',
      'Environment',
      data.stationName,
      `Logged AQI ${data.aqi} (${airStatus}) in ${data.ward}.`,
    );
    res.status(201).json({ reading: created });
  } catch (err) {
    handleError(res, err, 'Failed to log environmental reading');
  }
});

// ========================
// V2: PUBLIC FACILITY FINDER
// ========================
app.get('/api/facilities', async (req: Request, res: Response) => {
  try {
    const typeFilter = String(req.query.type || '').trim();
    const wardFilter = String(req.query.ward || '').trim();
    const search = String(req.query.search || '').trim();

    const conditions = [];
    if (typeFilter && typeFilter !== 'all') conditions.push(eq(publicFacilities.facilityType, typeFilter));
    if (wardFilter && wardFilter !== 'all') conditions.push(eq(publicFacilities.ward, wardFilter));
    if (search) {
      conditions.push(
        or(ilike(publicFacilities.name, `%${search}%`), ilike(publicFacilities.address, `%${search}%`)),
      );
    }

    const rows =
      conditions.length > 0
        ? await db.select().from(publicFacilities).where(and(...conditions)).orderBy(publicFacilities.name)
        : await db.select().from(publicFacilities).orderBy(publicFacilities.name);

    res.json({ facilities: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load public facilities');
  }
});

app.post('/api/facilities', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      facilityCode: z.string().min(2).max(24).toUpperCase(),
      name: z.string().min(3).max(160),
      facilityType: z.enum(['hospital', 'park', 'library', 'transit_hub', 'ev_station', 'citizen_center', 'recycling_point', 'water_atm']),
      ward: z.string().min(2),
      address: z.string().min(4).max(240),
      openingHours: z.string().min(2).max(100),
      contactPhone: z.string().min(4).max(40),
      accessibility: z.string().max(160).default('Wheelchair Accessible'),
      lat: z.number().min(-90).max(90).default(12.9716),
      lng: z.number().min(-180).max(180).default(77.5946),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(publicFacilities).values({ ...data, status: 'open' }).returning();
    res.status(201).json({ facility: created });
  } catch (err) {
    handleError(res, err, 'Failed to register public facility');
  }
});

// ========================
// V2: DIGITAL DOCUMENT VAULT
// ========================
app.get('/api/documents', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const isAdmin = ['super_admin', 'commissioner', 'dept_admin', 'dept_officer'].includes(req.dbUser!.role);
    const rows = isAdmin
      ? await db.select().from(citizenDocuments).orderBy(desc(citizenDocuments.createdAt))
      : await db
          .select()
          .from(citizenDocuments)
          .where(eq(citizenDocuments.ownerEmail, req.dbUser!.email))
          .orderBy(desc(citizenDocuments.createdAt));
    res.json({ documents: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load document vault');
  }
});

app.post('/api/documents', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(160),
      docType: z.enum(['identity', 'address_proof', 'property_tax', 'certificate', 'scheme_doc', 'receipt', 'other']),
      fileName: z.string().min(2).max(180),
      mimeType: z.string().min(3).max(100),
      sizeBytes: z.number().int().positive().max(2_200_000),
      dataUrl: z.string().min(10).max(3_200_000),
      notes: z.string().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const [created] = await db
      .insert(citizenDocuments)
      .values({
        userId: req.dbUser!.id,
        ownerEmail: req.dbUser!.email,
        title: data.title,
        docType: data.docType,
        fileName: data.fileName,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        dataUrl: data.dataUrl,
        notes: data.notes ?? '',
        verificationStatus: 'pending',
      })
      .returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'UPLOAD_DOCUMENT', 'Document Vault', data.fileName, `Uploaded ${data.docType}: ${data.title}`);
    res.status(201).json({ document: created });
  } catch (err) {
    handleError(res, err, 'Failed to upload document');
  }
});

app.patch('/api/documents/:id/verify', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({ verificationStatus: z.enum(['pending', 'verified', 'rejected']), notes: z.string().max(400).optional() });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(citizenDocuments)
      .set({ verificationStatus: data.verificationStatus, ...(data.notes !== undefined ? { notes: data.notes } : {}) })
      .where(eq(citizenDocuments.id, id))
      .returning();
    res.json({ document: updated });
  } catch (err) {
    handleError(res, err, 'Failed to verify document');
  }
});

app.delete('/api/documents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.select().from(citizenDocuments).where(eq(citizenDocuments.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const isAdmin = req.dbUser!.role === 'super_admin' || req.dbUser!.role === 'commissioner';
    if (!isAdmin && existing[0].ownerEmail !== req.dbUser!.email) {
      res.status(403).json({ error: 'Not authorized to remove this document.' });
      return;
    }
    await db.delete(citizenDocuments).where(eq(citizenDocuments.id, id));
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete document');
  }
});

// ========================
// V2: CITIZEN REWARDS
// ========================
app.get('/api/rewards', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(citizenRewards).orderBy(desc(citizenRewards.createdAt)).limit(100);
    const leaderboardMap: Record<string, { email: string; name: string; totalPoints: number; actions: number }> = {};
    for (const r of rows) {
      const entry = leaderboardMap[r.citizenEmail] ?? { email: r.citizenEmail, name: r.citizenName, totalPoints: 0, actions: 0 };
      entry.totalPoints += r.points;
      entry.actions += 1;
      leaderboardMap[r.citizenEmail] = entry;
    }
    const leaderboard = Object.values(leaderboardMap)
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 15)
      .map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
        tier: entry.totalPoints >= 250 ? 'Civic Champion' : entry.totalPoints >= 120 ? 'Active Neighbor' : 'Contributor',
      }));
    res.json({ leaderboard, history: rows.slice(0, 30) });
  } catch (err) {
    handleError(res, err, 'Failed to load citizen rewards');
  }
});

app.post('/api/rewards', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      citizenEmail: z.string().email(),
      citizenName: z.string().min(2).max(120),
      points: z.number().int().min(5).max(500),
      actionType: z.string().min(2).max(60),
      description: z.string().min(4).max(240),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(citizenRewards).values(data).returning();
    res.status(201).json({ reward: created });
  } catch (err) {
    handleError(res, err, 'Failed to award civic reward');
  }
});

// ========================
// V2: CONTRACTORS MANAGEMENT
// ========================
app.get('/api/contractors', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(contractors).orderBy(desc(contractors.rating));
    res.json({ contractors: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load contractors');
  }
});

app.post('/api/contractors', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      licenseCode: z.string().min(3).max(30).toUpperCase(),
      name: z.string().min(3).max(140),
      specialty: z.string().min(2).max(100),
      contactEmail: z.string().email(),
      contactPhone: z.string().min(5).max(40),
      activeProjects: z.number().int().min(0).default(0),
      onTimePercent: z.number().int().min(0).max(100).default(90),
      rating: z.number().min(1).max(5).default(4.2),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(contractors).values({ ...data, completedProjects: 0, status: 'active' }).returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_CONTRACTOR', 'Contractors', created.licenseCode, `Registered contractor ${created.name}.`);
    res.status(201).json({ contractor: created });
  } catch (err) {
    handleError(res, err, 'Failed to register contractor');
  }
});

app.patch('/api/contractors/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['active', 'watchlist', 'suspended']).optional(),
      onTimePercent: z.number().int().min(0).max(100).optional(),
      rating: z.number().min(1).max(5).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db.update(contractors).set(data).where(eq(contractors.id, id)).returning();
    res.json({ contractor: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update contractor');
  }
});

// ========================
// V2: DIGITAL CITIZEN SERVICE CENTER
// ========================
app.get('/api/service-center', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(digitalServiceRequests).orderBy(desc(digitalServiceRequests.createdAt));
    res.json({ requests: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load service center requests');
  }
});

app.post('/api/service-center', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      serviceType: z.enum([
        'birth_certificate',
        'water_connection',
        'property_tax_noc',
        'trade_license',
        'tree_pruning',
        'street_vendor_permit',
      ]),
      title: z.string().min(4).max(160),
      applicantName: z.string().min(2).max(120),
      applicantEmail: z.string().email(),
      ward: z.string().min(2),
      address: z.string().min(4).max(240),
      details: z.string().min(8).max(1000),
      feeAmount: z.number().min(0).default(0),
    });
    const data = schema.parse(req.body);
    const requestCode = `SRV-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    const [created] = await db
      .insert(digitalServiceRequests)
      .values({ ...data, requestCode, status: 'submitted', assignedOfficer: 'Citizen Service Desk' })
      .returning();
    await logAudit(
      req.dbUser?.email ?? data.applicantEmail,
      req.dbUser?.role ?? 'citizen',
      'SUBMIT_SERVICE_REQUEST',
      'Service Center',
      requestCode,
      `Submitted ${data.serviceType}: ${data.title}`,
    );
    res.status(201).json({ request: created });
  } catch (err) {
    handleError(res, err, 'Failed to submit service request');
  }
});

app.patch('/api/service-center/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['submitted', 'under_review', 'approved', 'completed', 'rejected']),
      assignedOfficer: z.string().max(120).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(digitalServiceRequests)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(digitalServiceRequests.id, id))
      .returning();
    res.json({ request: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update service request');
  }
});

// ========================
// V2: QR CHECKPOINTS
// ========================
app.get('/api/qr-checkpoints', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(qrCheckpoints).orderBy(desc(qrCheckpoints.createdAt));
    res.json({ checkpoints: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load QR checkpoints');
  }
});

app.get('/api/qr-checkpoints/:code', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const rows = await db.select().from(qrCheckpoints).where(eq(qrCheckpoints.code, code)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: `QR checkpoint ${code} not found.` });
      return;
    }
    const [updated] = await db
      .update(qrCheckpoints)
      .set({ scansCount: sql`${qrCheckpoints.scansCount} + 1` })
      .where(eq(qrCheckpoints.id, rows[0].id))
      .returning();
    res.json({ checkpoint: updated });
  } catch (err) {
    handleError(res, err, 'Failed to resolve QR checkpoint');
  }
});

app.post('/api/qr-checkpoints', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      code: z.string().min(3).max(32).toUpperCase(),
      label: z.string().min(3).max(160),
      ward: z.string().min(2),
      address: z.string().min(4).max(240),
      categoryHint: z.string().min(2).max(100),
      lat: z.number().min(-90).max(90).default(12.9716),
      lng: z.number().min(-180).max(180).default(77.5946),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(qrCheckpoints).values(data).returning();
    res.status(201).json({ checkpoint: created });
  } catch (err) {
    handleError(res, err, 'Failed to create QR checkpoint');
  }
});

// ========================
// V2: WARD-WISE ANALYTICS & OPEN DATA PORTAL
// ========================
app.get('/api/analytics/wards', async (_req: Request, res: Response) => {
  try {
    const [complaintRows, envRows, parkingRows, projectRows, serviceRows] = await Promise.all([
      db.select().from(complaints),
      db.select().from(environmentalReadings).orderBy(desc(environmentalReadings.recordedAt)),
      db.select().from(parkingZones),
      db.select().from(infrastructureProjects),
      db.select().from(digitalServiceRequests),
    ]);

    const wardSet = new Set<string>();
    for (const c of complaintRows) wardSet.add(c.ward);
    for (const e of envRows) wardSet.add(e.ward);
    for (const p of parkingRows) wardSet.add(p.ward);
    for (const pr of projectRows) wardSet.add(pr.ward);
    for (const s of serviceRows) wardSet.add(s.ward);

    const wards = Array.from(wardSet)
      .sort()
      .map((ward) => {
        const wc = complaintRows.filter((c) => c.ward === ward);
        const resolved = wc.filter((c) => ['resolved', 'closed', 'citizen_feedback'].includes(c.status)).length;
        const critical = wc.filter((c) => c.priority === 'critical' || c.priority === 'high').length;
        const we = envRows.filter((e) => e.ward === ward);
        const avgAqi = we.length > 0 ? Math.round(we.reduce((s, r) => s + r.aqi, 0) / we.length) : 0;
        const wp = parkingRows.filter((p) => p.ward === ward);
        const pTotal = wp.reduce((s, p) => s + p.totalSlots, 0);
        const pOcc = wp.reduce((s, p) => s + p.occupiedSlots, 0);
        const projects = projectRows.filter((pr) => pr.ward === ward).length;
        const services = serviceRows.filter((s) => s.ward === ward).length;
        return {
          ward,
          totalComplaints: wc.length,
          resolvedComplaints: resolved,
          criticalComplaints: critical,
          resolutionRate: wc.length > 0 ? Math.round((resolved / wc.length) * 100) : 100,
          avgAqi,
          parkingOccupancyPct: pTotal > 0 ? Math.round((pOcc / pTotal) * 100) : 0,
          activeProjects: projects,
          serviceRequests: services,
        };
      });

    res.json({ wards });
  } catch (err) {
    handleError(res, err, 'Failed to compute ward analytics');
  }
});

app.get('/api/open-data/:dataset', async (req: Request, res: Response) => {
  try {
    const dataset = String(req.params.dataset || '').toLowerCase();
    const format = String(req.query.format || 'json').toLowerCase();

    let records: Record<string, unknown>[] = [];
    if (dataset === 'complaints') {
      const [rows, depts] = await Promise.all([db.select().from(complaints), db.select().from(departments)]);
      const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
      // Anonymized public record (no reporter email/phone)
      records = rows.map((c) => ({
        trackingId: c.trackingId,
        department: deptMap[c.departmentId] ?? 'Municipal',
        ward: c.ward,
        priority: c.priority,
        status: c.status,
        escalated: c.escalated,
        createdAt: c.createdAt,
        resolvedAt: c.resolvedAt,
      }));
    } else if (dataset === 'departments') {
      const rows = await db.select().from(departments).orderBy(departments.name);
      records = rows.map((d) => ({
        code: d.code,
        name: d.name,
        category: d.category,
        slaHours: d.slaHours,
        officeAddress: d.officeAddress,
        contactPhone: d.contactPhone,
      }));
    } else if (dataset === 'environment') {
      const rows = await db.select().from(environmentalReadings).orderBy(desc(environmentalReadings.recordedAt));
      records = rows.map((r) => ({
        ward: r.ward,
        stationName: r.stationName,
        aqi: r.aqi,
        airStatus: r.airStatus,
        pm25: r.pm25,
        pm10: r.pm10,
        noiseDb: r.noiseDb,
        temperatureC: r.temperatureC,
        humidityPct: r.humidityPct,
        co2Ppm: r.co2Ppm,
        recordedAt: r.recordedAt,
      }));
    } else if (dataset === 'budgets') {
      const [budgets, depts] = await Promise.all([db.select().from(departmentBudgets), db.select().from(departments)]);
      const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
      records = budgets.map((b) => ({
        department: deptMap[b.departmentId] ?? 'Municipal',
        fiscalYear: b.fiscalYear,
        allocatedAmount: b.allocatedAmount,
        utilizedAmount: b.utilizedAmount,
        committedAmount: b.committedAmount,
      }));
    } else if (dataset === 'facilities') {
      const rows = await db.select().from(publicFacilities).orderBy(publicFacilities.name);
      records = rows.map((f) => ({
        facilityCode: f.facilityCode,
        name: f.name,
        type: f.facilityType,
        ward: f.ward,
        address: f.address,
        openingHours: f.openingHours,
        accessibility: f.accessibility,
        status: f.status,
      }));
    } else {
      res.status(400).json({ error: 'Unknown dataset. Available: complaints, departments, environment, budgets, facilities.' });
      return;
    }

    if (format === 'csv') {
      const headers = records.length > 0 ? Object.keys(records[0]) : [];
      const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const csv = [
        headers.join(','),
        ...records.map((row) => headers.map((h) => escape(row[h])).join(',')),
      ].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="smartcity360-${dataset}.csv"`);
      res.send(csv);
      return;
    }

    res.json({ dataset, count: records.length, generatedAt: new Date().toISOString(), records });
  } catch (err) {
    handleError(res, err, 'Failed to export open dataset');
  }
});

// ========================
// V3 AI IMAGE ANALYSIS & SMART RECOMMENDATIONS
// ========================
app.post('/api/ai/analyze-image-complaint', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      imageDataUrl: z.string().min(50).max(4_500_000),
      note: z.string().max(600).optional(),
      ward: z.string().min(2).max(100).default('Ward 1 - Central'),
    });
    const data = schema.parse(req.body);
    const [catRows, deptRows, recentCmps] = await Promise.all([
      db.select().from(complaintCategories),
      db.select().from(departments),
      db.select({ trackingId: complaints.trackingId, title: complaints.title, ward: complaints.ward }).from(complaints).orderBy(desc(complaints.createdAt)).limit(20),
    ]);
    const analysis = await analyzeImageComplaintWithGemini({
      imageDataUrl: data.imageDataUrl,
      note: data.note,
      ward: data.ward,
      categories: catRows.map((c) => c.name),
      departments: deptRows.map((d) => d.name),
      existingTitles: recentCmps,
    });
    res.json({ analysis });
  } catch (err) {
    handleError(res, err, 'Image complaint analysis failed');
  }
});

app.post('/api/ai/recommendations', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      ward: z.string().min(2).max(100).default('Ward 1 - Central'),
      citizenGoal: z.string().min(3).max(400),
      language: z.enum(['en', 'hi', 'gu']).optional().default('en'),
    });
    const data = schema.parse(req.body);
    const [schemeRows, facRows, envRows, parkingRows] = await Promise.all([
      db.select().from(governmentSchemes),
      db.select().from(publicFacilities),
      db.select().from(environmentalReadings),
      db.select().from(parkingZones),
    ]);
    const wardEnv = envRows.find((e) => e.ward === data.ward);
    const wardFacs = facRows.filter((f) => f.ward === data.ward).map((f) => `${f.name} (${f.facilityType})`);
    const wardPark = parkingRows.filter((p) => p.ward === data.ward).map((p) => `${p.name}: ${p.totalSlots - p.occupiedSlots} open slots`);
    const contextSummary = [
      `Active Schemes: ${schemeRows.map((s) => s.title).join('; ')}`,
      `Facilities in ${data.ward}: ${wardFacs.join(', ') || 'See Facility Finder across city'}`,
      `Ward AQI: ${wardEnv ? `${wardEnv.aqi} (${wardEnv.airStatus})` : 'City-wide monitoring active'}`,
      `Parking in ${data.ward}: ${wardPark.join(', ') || 'City-wide hubs available'}`,
    ].join('\n');

    const result = await getSmartServiceRecommendations({
      ward: data.ward,
      citizenGoal: data.citizenGoal,
      language: data.language,
      contextSummary,
    });
    res.json({ result });
  } catch (err) {
    handleError(res, err, 'Failed to generate service recommendations');
  }
});

// ========================
// V3 CITIZEN ENGAGEMENT (SUGGESTIONS, POLLS, ECO PLEDGES)
// ========================
app.get('/api/engagement/suggestions', async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(communitySuggestions)
      .orderBy(desc(communitySuggestions.upvotes), desc(communitySuggestions.createdAt));
    res.json({ suggestions: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load community suggestions');
  }
});

app.post('/api/engagement/suggestions', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      title: z.string().min(5).max(160),
      description: z.string().min(10).max(1200),
      category: z.string().min(2).max(80),
      ward: z.string().min(2).max(80),
      authorName: z.string().min(2).max(100),
      authorEmail: z.string().email().optional().or(z.literal('')),
    });
    const data = schema.parse(req.body);
    const email = data.authorEmail || req.dbUser?.email || '';
    const [created] = await db
      .insert(communitySuggestions)
      .values({
        title: data.title,
        description: data.description,
        category: data.category,
        ward: data.ward,
        authorName: data.authorName,
        authorEmail: email,
        upvotes: 1,
        status: 'under_review',
      })
      .returning();
    if (email) {
      await db.insert(citizenRewards).values({
        userId: req.dbUser?.id,
        citizenEmail: email,
        citizenName: data.authorName,
        points: 25,
        actionType: 'community_suggestion',
        description: `Submitted community idea: ${data.title}`,
        referenceId: `SUG-${created.id}`,
      });
    }
    res.status(201).json({ suggestion: created });
  } catch (err) {
    handleError(res, err, 'Failed to submit suggestion');
  }
});

app.post('/api/engagement/suggestions/:id/upvote', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(communitySuggestions)
      .set({ upvotes: sql`${communitySuggestions.upvotes} + 1` })
      .where(eq(communitySuggestions.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Suggestion not found.' });
      return;
    }
    res.json({ suggestion: updated });
  } catch (err) {
    handleError(res, err, 'Failed to upvote suggestion');
  }
});

app.patch('/api/engagement/suggestions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['under_review', 'planned', 'approved', 'completed', 'declined']),
      officialResponse: z.string().max(600).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(communitySuggestions)
      .set({ status: data.status, officialResponse: data.officialResponse ?? '' })
      .where(eq(communitySuggestions.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Suggestion not found.' });
      return;
    }
    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'REVIEW_SUGGESTION',
      'Engagement',
      `SUG-${id}`,
      `Updated suggestion "${updated.title}" to ${data.status}.`,
    );
    res.json({ suggestion: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update suggestion');
  }
});

app.get('/api/engagement/polls', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(civicPolls).orderBy(desc(civicPolls.createdAt));
    res.json({
      polls: rows.map((p) => ({
        ...p,
        options: JSON.parse(p.optionsJson) as string[],
        votes: JSON.parse(p.votesJson) as number[],
      })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load civic polls');
  }
});

app.post('/api/engagement/polls', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      question: z.string().min(8).max(200),
      description: z.string().max(500).optional(),
      ward: z.string().min(2).max(80).default('All Wards'),
      category: z.string().min(2).max(80).default('Urban Planning'),
      options: z.array(z.string().min(1).max(120)).min(2).max(6),
      closesDate: z.string().min(4).max(30),
    });
    const data = schema.parse(req.body);
    const [created] = await db
      .insert(civicPolls)
      .values({
        question: data.question,
        description: data.description ?? '',
        ward: data.ward,
        category: data.category,
        optionsJson: JSON.stringify(data.options),
        votesJson: JSON.stringify(data.options.map(() => 0)),
        status: 'open',
        closesDate: data.closesDate,
        createdBy: req.dbUser?.fullName || req.dbUser?.email || 'Official',
      })
      .returning();
    res.status(201).json({
      poll: {
        ...created,
        options: data.options,
        votes: data.options.map(() => 0),
      },
    });
  } catch (err) {
    handleError(res, err, 'Failed to create poll');
  }
});

app.post('/api/engagement/polls/:id/vote', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const pollId = Number(req.params.id);
    const schema = z.object({
      optionIndex: z.number().int().min(0).max(10),
      voterKey: z.string().min(3).max(160).optional(),
    });
    const data = schema.parse(req.body);
    const voterKey = (req.dbUser?.email || data.voterKey || 'anon-' + Date.now()).toLowerCase();

    const [poll] = await db.select().from(civicPolls).where(eq(civicPolls.id, pollId)).limit(1);
    if (!poll) {
      res.status(404).json({ error: 'Poll not found.' });
      return;
    }
    const options = JSON.parse(poll.optionsJson) as string[];
    const votes = JSON.parse(poll.votesJson) as number[];
    if (data.optionIndex >= options.length) {
      res.status(400).json({ error: 'Invalid poll option.' });
      return;
    }

    const existingVote = await db
      .select()
      .from(pollVotes)
      .where(and(eq(pollVotes.pollId, pollId), eq(pollVotes.voterKey, voterKey)))
      .limit(1);
    if (existingVote.length > 0 && !voterKey.startsWith('anon-')) {
      res.status(409).json({ error: 'You have already voted in this poll.' });
      return;
    }

    await db.insert(pollVotes).values({ pollId, voterKey, optionIndex: data.optionIndex });
    votes[data.optionIndex] = (votes[data.optionIndex] ?? 0) + 1;
    const [updated] = await db
      .update(civicPolls)
      .set({ votesJson: JSON.stringify(votes) })
      .where(eq(civicPolls.id, pollId))
      .returning();

    res.json({
      poll: {
        ...updated,
        options,
        votes,
      },
    });
  } catch (err) {
    handleError(res, err, 'Failed to cast vote');
  }
});

app.get('/api/engagement/eco', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(ecoParticipation).orderBy(desc(ecoParticipation.createdAt));
    res.json({ pledges: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load environmental participation log');
  }
});

app.post('/api/engagement/eco', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      participantName: z.string().min(2).max(100),
      participantEmail: z.string().email().optional().or(z.literal('')),
      ward: z.string().min(2).max(80),
      actionType: z.enum(['tree_plantation', 'waste_segregation', 'water_conservation', 'ev_commute', 'solar_adoption', 'cleanup_drive']),
      description: z.string().min(8).max(800),
      impactMetric: z.string().max(120).optional(),
    });
    const data = schema.parse(req.body);
    const email = data.participantEmail || req.dbUser?.email || '';
    const points = 40;
    const [created] = await db
      .insert(ecoParticipation)
      .values({
        participantName: data.participantName,
        participantEmail: email,
        ward: data.ward,
        actionType: data.actionType,
        description: data.description,
        impactMetric: data.impactMetric ?? '',
        pointsAwarded: points,
      })
      .returning();

    if (email) {
      await db.insert(citizenRewards).values({
        userId: req.dbUser?.id,
        citizenEmail: email,
        citizenName: data.participantName,
        points,
        actionType: 'green_initiative',
        description: `Environmental pledge (${data.actionType.replace(/_/g, ' ')}): ${data.impactMetric || data.ward}`,
        referenceId: `ECO-${created.id}`,
      });
    }
    res.status(201).json({ pledge: created, pointsAwarded: email ? points : 0 });
  } catch (err) {
    handleError(res, err, 'Failed to record eco participation pledge');
  }
});

// ========================
// V4 ENTERPRISE: HEALTH, OPENAPI, MULTI-CITY, WARD RANKING, SLA ENGINE,
// CONTRACTOR WORK ORDERS, DIGITAL TWIN, TRANSIT, DISASTER, BACKUPS & LOGS
// ========================
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await db.select({ total: count() }).from(departments);
    res.json({
      status: 'ok',
      version: '4.0.0',
      database: 'connected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    handleError(res, err, 'Health check failed');
  }
});

app.get('/api/docs/openapi.json', (_req: Request, res: Response) => {
  res.json(OPENAPI_SPEC);
});

// --- Multi-City Management ---
app.get('/api/cities', async (_req: Request, res: Response) => {
  try {
    const [cityRows, zoneRows] = await Promise.all([
      db.select().from(cities).orderBy(desc(cities.isPrimary), cities.name),
      db.select().from(cityZones).orderBy(cityZones.zoneCode),
    ]);
    const zonesByCity = new Map<number, typeof zoneRows>();
    for (const zRow of zoneRows) {
      const list = zonesByCity.get(zRow.cityId) ?? [];
      list.push(zRow);
      zonesByCity.set(zRow.cityId, list);
    }
    res.json({
      cities: cityRows.map((c) => ({
        ...c,
        zoneCount: (zonesByCity.get(c.id) ?? []).length,
        zones: zonesByCity.get(c.id) ?? [],
      })),
      zones: zoneRows,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load cities');
  }
});

app.post('/api/cities', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      code: z.string().min(3).max(20),
      name: z.string().min(3).max(120),
      stateRegion: z.string().min(2).max(80),
      country: z.string().min(2).max(80).default('India'),
      adminName: z.string().min(2).max(100),
      adminEmail: z.string().email(),
      population: z.number().int().min(1000).max(50000000),
      areaSqKm: z.number().min(1).max(20000),
      annualBudget: z.number().min(10000).max(100000000000),
      slaTargetPercent: z.number().int().min(50).max(100).default(90),
      cleanlinessIndex: z.number().int().min(0).max(100).default(80),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(cities).values({ ...data, code: data.code.toUpperCase() }).returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_CITY', 'Multi-City', created.code, `Registered city ${created.name}.`);
    res.status(201).json({ city: created });
  } catch (err) {
    handleError(res, err, 'Failed to register city');
  }
});

app.post('/api/cities/zones', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      cityId: z.number().int().positive(),
      zoneCode: z.string().min(3).max(24),
      name: z.string().min(3).max(120),
      wardLabel: z.string().min(2).max(80),
      zoneAdminName: z.string().min(2).max(100),
      zoneAdminEmail: z.string().email(),
      population: z.number().int().min(500).max(10000000),
      areaSqKm: z.number().min(0.5).max(5000),
    });
    const data = schema.parse(req.body);
    const [created] = await db.insert(cityZones).values({ ...data, zoneCode: data.zoneCode.toUpperCase() }).returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_ZONE', 'Multi-City', created.zoneCode, `Added zone ${created.name}.`);
    res.status(201).json({ zone: created });
  } catch (err) {
    handleError(res, err, 'Failed to add city zone');
  }
});

// --- Smart Ward Ranking ---
app.get('/api/ward-rankings', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(wardRankings).orderBy(wardRankings.rankPosition);
    res.json({ rankings: rows, monthPeriod: rows[0]?.monthPeriod ?? new Date().toISOString().slice(0, 7) });
  } catch (err) {
    handleError(res, err, 'Failed to load ward rankings');
  }
});

app.post('/api/ward-rankings/recalculate', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [cmpRows, envRows, projRows, wasteRows, fbRows] = await Promise.all([
      db.select().from(complaints),
      db.select().from(environmentalReadings),
      db.select().from(infrastructureProjects),
      db.select().from(wasteRoutes),
      db.select().from(citizenFeedbacks),
    ]);
    const period = new Date().toISOString().slice(0, 7);
    const avgCityFb = fbRows.length > 0 ? fbRows.reduce((a, b) => a + b.rating, 0) / fbRows.length : 4.1;

    const computed = WARDS.map((ward) => {
      const wCmps = cmpRows.filter((c) => c.ward === ward);
      const wResolved = wCmps.filter((c) => c.status === 'resolved' || c.status === 'closed').length;
      const resolutionScore = wCmps.length > 0 ? Math.min(100, Math.round(58 + (wResolved / wCmps.length) * 42)) : 82;

      const wEnv = envRows.find((e) => e.ward === ward);
      const wWaste = wasteRows.find((r) => r.ward === ward);
      const aqiPart = wEnv ? Math.max(40, Math.min(100, 118 - Math.round(wEnv.aqi * 0.45))) : 78;
      const segPart = wWaste ? wWaste.segregationCompliance : 84;
      const cleanlinessScore = Math.round(aqiPart * 0.55 + segPart * 0.45);

      const wProjs = projRows.filter((p) => p.ward === ward);
      const infrastructureScore =
        wProjs.length > 0
          ? Math.round(wProjs.reduce((s, p) => s + p.progressPercent, 0) / wProjs.length * 0.5 + 48)
          : 81;

      const ratedCmps = wCmps.filter((c) => c.citizenRating !== null);
      const avgRating = ratedCmps.length > 0 ? ratedCmps.reduce((s, c) => s + (c.citizenRating ?? 4), 0) / ratedCmps.length : avgCityFb;
      const satisfactionScore = Math.min(100, Math.round((avgRating / 5) * 100));

      const publicServiceScore = Math.round(resolutionScore * 0.4 + cleanlinessScore * 0.3 + satisfactionScore * 0.3);
      const overallScore = Number(
        (cleanlinessScore * 0.22 + resolutionScore * 0.24 + infrastructureScore * 0.18 + publicServiceScore * 0.18 + satisfactionScore * 0.18).toFixed(1),
      );
      return {
        ward,
        monthPeriod: period,
        cleanlinessScore,
        resolutionScore,
        infrastructureScore,
        publicServiceScore,
        satisfactionScore,
        overallScore,
        notes: `${wCmps.length} logged complaint(s), AQI ${wEnv?.aqi ?? 'N/A'}, ${wProjs.length} active project(s).`,
      };
    }).sort((a, b) => b.overallScore - a.overallScore);

    await db.delete(wardRankings).where(eq(wardRankings.monthPeriod, period));
    const inserted = await db
      .insert(wardRankings)
      .values(computed.map((row, idx) => ({ ...row, rankPosition: idx + 1 })))
      .returning();

    await logAudit(req.dbUser!.email, req.dbUser!.role, 'RECALCULATE_WARD_RANKINGS', 'Ward Ranking', period, `Recalculated ${inserted.length} ward rankings.`);
    res.json({ rankings: inserted, monthPeriod: period });
  } catch (err) {
    handleError(res, err, 'Failed to recalculate ward rankings');
  }
});

// --- Smart SLA Engine ---
app.get('/api/sla/rules', async (_req: Request, res: Response) => {
  try {
    const [rules, depts] = await Promise.all([
      db.select().from(slaRules).orderBy(slaRules.id),
      db.select().from(departments),
    ]);
    const deptMap = new Map(depts.map((d) => [d.id, d.name]));
    res.json({
      rules: rules.map((r) => ({ ...r, departmentName: deptMap.get(r.departmentId) ?? 'Department' })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load SLA rules');
  }
});

app.post('/api/sla/rules', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      id: z.number().int().positive().optional(),
      departmentId: z.number().int().positive(),
      priority: z.enum(['low', 'medium', 'high', 'critical']),
      targetHours: z.number().int().min(1).max(720),
      warningThresholdHours: z.number().int().min(1).max(240),
      escalateToRole: z.string().min(2).max(50),
      reminderIntervalHours: z.number().int().min(1).max(72),
      autoEscalate: z.boolean().default(true),
      isActive: z.boolean().default(true),
    });
    const data = schema.parse(req.body);
    let saved;
    if (data.id) {
      [saved] = await db
        .update(slaRules)
        .set({
          priority: data.priority,
          targetHours: data.targetHours,
          warningThresholdHours: data.warningThresholdHours,
          escalateToRole: data.escalateToRole,
          reminderIntervalHours: data.reminderIntervalHours,
          autoEscalate: data.autoEscalate,
          isActive: data.isActive,
          updatedAt: new Date(),
        })
        .where(eq(slaRules.id, data.id))
        .returning();
    } else {
      [saved] = await db
        .insert(slaRules)
        .values({
          departmentId: data.departmentId,
          priority: data.priority,
          targetHours: data.targetHours,
          warningThresholdHours: data.warningThresholdHours,
          escalateToRole: data.escalateToRole,
          reminderIntervalHours: data.reminderIntervalHours,
          autoEscalate: data.autoEscalate,
          isActive: data.isActive,
        })
        .returning();
    }
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'SAVE_SLA_RULE', 'SLA Engine', `DEPT-${data.departmentId}`, `Set target ${data.targetHours}h (${data.priority}).`);
    res.json({ rule: saved });
  } catch (err) {
    handleError(res, err, 'Failed to save SLA rule');
  }
});

app.get('/api/sla/alerts', async (_req: Request, res: Response) => {
  try {
    const [cmpRows, deptRows] = await Promise.all([
      db.select().from(complaints).orderBy(desc(complaints.createdAt)),
      db.select().from(departments),
    ]);
    const deptMap = new Map(deptRows.map((d) => [d.id, d]));
    const now = Date.now();
    const open = cmpRows.filter((c) => c.status !== 'resolved' && c.status !== 'closed');
    const overdue: typeof open & any[] = [];
    const atRisk: typeof open & any[] = [];
    const onTrack: typeof open & any[] = [];

    for (const c of open) {
      const dept = deptMap.get(c.departmentId);
      const slaHours = dept?.slaHours ?? 24;
      const dueMs = c.slaDueAt ? new Date(c.slaDueAt).getTime() : new Date(c.createdAt).getTime() + slaHours * 3600000;
      const hoursLeft = Number(((dueMs - now) / 3600000).toFixed(1));
      const enriched = {
        id: c.id,
        trackingId: c.trackingId,
        title: c.title,
        ward: c.ward,
        priority: c.priority,
        status: c.status,
        escalated: c.escalated,
        departmentName: dept?.name ?? 'Department',
        slaHours,
        dueAt: new Date(dueMs).toISOString(),
        hoursLeft,
      };
      if (hoursLeft < 0) overdue.push(enriched);
      else if (hoursLeft <= 8) atRisk.push(enriched);
      else onTrack.push(enriched);
    }

    const totalResolved = cmpRows.filter((c) => c.status === 'resolved' || c.status === 'closed').length;
    const complianceRate = cmpRows.length > 0 ? Math.round(((cmpRows.length - overdue.length) / cmpRows.length) * 100) : 100;

    res.json({
      summary: {
        totalOpen: open.length,
        overdueCount: overdue.length,
        atRiskCount: atRisk.length,
        onTrackCount: onTrack.length,
        totalResolved,
        complianceRate,
      },
      overdue,
      atRisk,
      onTrack: onTrack.slice(0, 10),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load SLA alerts');
  }
});

app.post('/api/sla/send-reminders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const cmpRows = await db.select().from(complaints);
    const deptRows = await db.select().from(departments);
    const deptMap = new Map(deptRows.map((d) => [d.id, d]));
    const now = Date.now();
    const flagged = cmpRows.filter((c) => {
      if (c.status === 'resolved' || c.status === 'closed') return false;
      const dueMs = c.slaDueAt
        ? new Date(c.slaDueAt).getTime()
        : new Date(c.createdAt).getTime() + (deptMap.get(c.departmentId)?.slaHours ?? 24) * 3600000;
      return dueMs - now <= 8 * 3600000;
    });

    for (const c of flagged.slice(0, 12)) {
      await createNotification(
        'dept_officer',
        `SLA Reminder: ${c.trackingId}`,
        `Complaint "${c.title}" (${c.ward}) requires immediate attention under department SLA.`,
        'warning',
      );
    }
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'SLA_REMINDERS_SENT', 'SLA Engine', 'BATCH', `Sent ${Math.min(12, flagged.length)} reminder notification(s).`);
    res.json({ remindersSent: Math.min(12, flagged.length), flaggedCount: flagged.length });
  } catch (err) {
    handleError(res, err, 'Failed to send SLA reminders');
  }
});

// --- Contractor Work Orders ---
app.get('/api/contractors/work-orders', async (_req: Request, res: Response) => {
  try {
    const [orders, ctrRows] = await Promise.all([
      db.select().from(contractorWorkOrders).orderBy(desc(contractorWorkOrders.createdAt)),
      db.select().from(contractors),
    ]);
    const ctrMap = new Map(ctrRows.map((c) => [c.id, c.name]));
    res.json({
      workOrders: orders.map((o) => ({
        ...o,
        contractorName: ctrMap.get(o.contractorId) ?? 'Contractor',
      })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load contractor work orders');
  }
});

app.post('/api/contractors/work-orders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      contractorId: z.number().int().positive(),
      projectId: z.number().int().positive().nullable().optional(),
      title: z.string().min(4).max(160),
      ward: z.string().min(2).max(80),
      budgetAllocated: z.number().min(0).max(100000000),
      dueDate: z.string().min(4).max(30),
    });
    const data = schema.parse(req.body);
    const orderCode = `WO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const [created] = await db
      .insert(contractorWorkOrders)
      .values({
        orderCode,
        contractorId: data.contractorId,
        projectId: data.projectId ?? null,
        title: data.title,
        ward: data.ward,
        budgetAllocated: data.budgetAllocated,
        dueDate: data.dueDate,
      })
      .returning();
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_WORK_ORDER', 'Contractors', orderCode, `Issued work order "${data.title}".`);
    res.status(201).json({ workOrder: created });
  } catch (err) {
    handleError(res, err, 'Failed to create work order');
  }
});

app.patch('/api/contractors/work-orders/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      progressPercent: z.number().int().min(0).max(100).optional(),
      progressPhotoDataUrl: z.string().max(2_600_000).optional(),
      inspectionStatus: z.enum(['pending', 'passed', 'failed']).optional(),
      qualityScore: z.number().int().min(0).max(100).optional(),
      contractorRating: z.number().min(1).max(5).optional(),
      paymentStatus: z.enum(['pending', 'partial', 'paid', 'held']).optional(),
      status: z.enum(['assigned', 'in_progress', 'completed', 'delayed']).optional(),
      inspectorNote: z.string().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(contractorWorkOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(contractorWorkOrders.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Work order not found.' });
      return;
    }
    await logAudit(req.dbUser!.email, req.dbUser!.role, 'UPDATE_WORK_ORDER', 'Contractors', updated.orderCode, `Updated work order (${updated.progressPercent}%, ${updated.inspectionStatus}, ${updated.paymentStatus}).`);
    res.json({ workOrder: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update work order');
  }
});

// --- Public Transport & Road Closures ---
app.get('/api/transit/bus-routes', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(busRoutes).orderBy(busRoutes.routeCode);
    res.json({
      routes: rows.map((r) => ({ ...r, stops: JSON.parse(r.stopsJson) as string[] })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load bus routes');
  }
});

app.post('/api/transit/bus-routes', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      routeCode: z.string().min(2).max(20),
      name: z.string().min(3).max(120),
      origin: z.string().min(2).max(100),
      destination: z.string().min(2).max(100),
      frequencyMinutes: z.number().int().min(3).max(120),
      stops: z.array(z.string().min(2).max(100)).min(2).max(20),
      electricBuses: z.number().int().min(0).max(100).default(4),
      operatingHours: z.string().min(4).max(40).default('05:30 – 22:30'),
      fareRange: z.string().min(2).max(40).default('$0.50 – $2.00'),
    });
    const data = schema.parse(req.body);
    const [created] = await db
      .insert(busRoutes)
      .values({
        routeCode: data.routeCode.toUpperCase(),
        name: data.name,
        origin: data.origin,
        destination: data.destination,
        frequencyMinutes: data.frequencyMinutes,
        stopsJson: JSON.stringify(data.stops),
        electricBuses: data.electricBuses,
        operatingHours: data.operatingHours,
        fareRange: data.fareRange,
      })
      .returning();
    res.status(201).json({ route: { ...created, stops: data.stops } });
  } catch (err) {
    handleError(res, err, 'Failed to add bus route');
  }
});

app.get('/api/transit/road-closures', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(roadClosures).orderBy(desc(roadClosures.createdAt));
    res.json({ closures: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load road closures');
  }
});

app.post('/api/transit/road-closures', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      roadName: z.string().min(3).max(140),
      ward: z.string().min(2).max(80),
      reason: z.string().min(4).max(240),
      diversionNote: z.string().min(4).max(240),
      severity: z.enum(['low', 'medium', 'high']).default('medium'),
      startDate: z.string().min(4).max(30),
      endDate: z.string().min(4).max(30),
    });
    const data = schema.parse(req.body);
    const closureCode = `RC-${new Date().getFullYear()}-${Math.floor(10 + Math.random() * 90)}`;
    const [created] = await db.insert(roadClosures).values({ ...data, closureCode }).returning();
    res.status(201).json({ closure: created });
  } catch (err) {
    handleError(res, err, 'Failed to publish road closure');
  }
});

// --- Disaster Management (Simulated Readiness) ---
app.get('/api/disaster/incidents', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(disasterIncidents).orderBy(desc(disasterIncidents.createdAt));
    res.json({ incidents: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load disaster incidents');
  }
});

app.post('/api/disaster/incidents', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      incidentType: z.enum(['flood', 'fire', 'cyclone', 'heatwave', 'structural']),
      title: z.string().min(4).max(160),
      description: z.string().min(8).max(800),
      severity: z.enum(['low', 'medium', 'high', 'severe']).default('high'),
      riskZone: z.string().min(3).max(120),
      ward: z.string().min(2).max(80),
      advisoryMessage: z.string().max(400).optional(),
      reporterName: z.string().min(2).max(100),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
    });
    const data = schema.parse(req.body);
    const incidentCode = `DIS-SIM-${Math.floor(100 + Math.random() * 900)}`;
    const [created] = await db
      .insert(disasterIncidents)
      .values({
        incidentCode,
        incidentType: data.incidentType,
        title: data.title,
        description: data.description,
        severity: data.severity,
        riskZone: data.riskZone,
        ward: data.ward,
        advisoryMessage: data.advisoryMessage ?? '',
        reporterName: data.reporterName,
        lat: data.lat ?? 12.9716,
        lng: data.lng ?? 77.5946,
        isSimulated: true,
      })
      .returning();
    await createNotification('emergency_officer', `Disaster Log (Sim): ${incidentCode}`, `${data.title} in ${data.ward}`, 'critical');
    res.status(201).json({ incident: created });
  } catch (err) {
    handleError(res, err, 'Failed to log disaster incident');
  }
});

app.patch('/api/disaster/incidents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['active', 'monitoring', 'contained', 'resolved']),
      advisoryMessage: z.string().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const [updated] = await db
      .update(disasterIncidents)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(disasterIncidents.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }
    res.json({ incident: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update disaster incident');
  }
});

app.get('/api/disaster/resources', async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(emergencyResources).orderBy(emergencyResources.resourceType);
    res.json({ resources: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load emergency resources');
  }
});

app.post('/api/disaster/resources', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().min(3).max(120),
      resourceType: z.enum(['shelter', 'medical_camp', 'water_tanker', 'rescue_boat', 'generator']),
      ward: z.string().min(2).max(80),
      address: z.string().min(4).max(160),
      capacity: z.number().int().min(1).max(50000),
      contactPhone: z.string().min(5).max(40),
    });
    const data = schema.parse(req.body);
    const resourceCode = `RES-${Math.floor(100 + Math.random() * 900)}`;
    const [created] = await db.insert(emergencyResources).values({ ...data, resourceCode }).returning();
    res.status(201).json({ resource: created });
  } catch (err) {
    handleError(res, err, 'Failed to register emergency resource');
  }
});

// --- Digital Twin Aggregated Snapshot ---
app.get('/api/digital-twin/state', async (_req: Request, res: Response) => {
  try {
    const [cmpRows, projRows, facRows, parkRows, envRows, disRows, busRows] = await Promise.all([
      db.select({ id: complaints.id, trackingId: complaints.trackingId, title: complaints.title, ward: complaints.ward, status: complaints.status, priority: complaints.priority, lat: complaints.lat, lng: complaints.lng }).from(complaints),
      db.select().from(infrastructureProjects),
      db.select().from(publicFacilities),
      db.select().from(parkingZones),
      db.select().from(environmentalReadings),
      db.select().from(disasterIncidents),
      db.select().from(busRoutes),
    ]);
    res.json({
      mode: 'demonstration_hybrid',
      disclaimer: 'Roads, complaints, facilities, projects, and disaster layers reflect database records; live IoT sensors, GPS fleets, and real-time traffic feeds are simulated for demonstration.',
      complaints: cmpRows,
      projects: projRows,
      facilities: facRows,
      parking: parkRows,
      environment: envRows,
      disasters: disRows,
      busCorridors: busRows.map((r) => ({ ...r, stops: JSON.parse(r.stopsJson) as string[] })),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load digital twin state');
  }
});

// --- Enterprise Security, Error Logs, Backups & Background Jobs ---
app.get('/api/admin/error-logs', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(errorLogs).orderBy(desc(errorLogs.createdAt)).limit(50);
    res.json({ logs: rows });
  } catch (err) {
    handleError(res, err, 'Failed to fetch error logs');
  }
});

app.get('/api/admin/jobs', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    res.json({
      jobs: [
        {
          id: 'sla-overdue-monitor',
          name: 'SLA Overdue & Risk Scanner',
          interval: `Every ${slaJobState.intervalMinutes} min`,
          lastRunAt: slaJobState.lastRunAt,
          runsCompleted: slaJobState.runsCompleted,
          lastOverdueCount: slaJobState.lastOverdueCount,
          status: slaJobState.status,
        },
        {
          id: 'db-connection-probe',
          name: 'PostgreSQL Pool Readiness Check',
          interval: 'On demand (/api/health)',
          lastRunAt: new Date().toISOString(),
          runsCompleted: 1,
          lastOverdueCount: 0,
          status: 'healthy',
        },
      ],
    });
  } catch (err) {
    handleError(res, err, 'Failed to inspect background jobs');
  }
});

app.get('/api/admin/backups', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: databaseBackups.id,
        backupCode: databaseBackups.backupCode,
        createdBy: databaseBackups.createdBy,
        tableCount: databaseBackups.tableCount,
        rowCount: databaseBackups.rowCount,
        sizeBytes: databaseBackups.sizeBytes,
        status: databaseBackups.status,
        createdAt: databaseBackups.createdAt,
      })
      .from(databaseBackups)
      .orderBy(desc(databaseBackups.createdAt))
      .limit(20);
    res.json({ backups: rows });
  } catch (err) {
    handleError(res, err, 'Failed to load backups');
  }
});

app.post('/api/admin/backups', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [depts, cmps, projs, ctrs, cits, ranks, rules, dis] = await Promise.all([
      db.select().from(departments),
      db.select({ id: complaints.id, trackingId: complaints.trackingId, title: complaints.title, status: complaints.status, priority: complaints.priority, ward: complaints.ward, createdAt: complaints.createdAt }).from(complaints),
      db.select().from(infrastructureProjects),
      db.select().from(contractors),
      db.select().from(cities),
      db.select().from(wardRankings),
      db.select().from(slaRules),
      db.select().from(disasterIncidents),
    ]);
    const snapshot = {
      exportedAt: new Date().toISOString(),
      schemaVersion: '4.0.0',
      note: 'Logical application JSON snapshot (excluding binary attachments & secrets).',
      tables: { departments: depts, complaints: cmps, infrastructureProjects: projs, contractors: ctrs, cities: cits, wardRankings: ranks, slaRules: rules, disasterIncidents: dis },
    };
    const jsonStr = JSON.stringify(snapshot);
    const tableCount = Object.keys(snapshot.tables).length;
    const rowCount = Object.values(snapshot.tables).reduce((acc, arr) => acc + arr.length, 0);
    const backupCode = `BKP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    const [created] = await db
      .insert(databaseBackups)
      .values({
        backupCode,
        createdBy: req.dbUser!.email,
        tableCount,
        rowCount,
        sizeBytes: Buffer.byteLength(jsonStr, 'utf8'),
        snapshotJson: jsonStr,
        status: 'completed',
      })
      .returning({
        id: databaseBackups.id,
        backupCode: databaseBackups.backupCode,
        createdBy: databaseBackups.createdBy,
        tableCount: databaseBackups.tableCount,
        rowCount: databaseBackups.rowCount,
        sizeBytes: databaseBackups.sizeBytes,
        status: databaseBackups.status,
        createdAt: databaseBackups.createdAt,
      });

    await logAudit(req.dbUser!.email, req.dbUser!.role, 'CREATE_BACKUP', 'Enterprise Ops', backupCode, `Created logical snapshot (${tableCount} tables, ${rowCount} rows).`);
    res.status(201).json({ backup: created });
  } catch (err) {
    handleError(res, err, 'Failed to create database backup');
  }
});

app.get('/api/admin/backups/:id/download', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const [bkp] = await db.select().from(databaseBackups).where(eq(databaseBackups.id, id)).limit(1);
    if (!bkp) {
      res.status(404).json({ error: 'Backup not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${bkp.backupCode}.json"`);
    res.send(bkp.snapshotJson);
  } catch (err) {
    handleError(res, err, 'Failed to download backup');
  }
});

// Lightweight background SLA monitor (runs safely in-process)
async function runBackgroundSlaCheck() {
  try {
    const rows = await db
      .select({ status: complaints.status, slaDueAt: complaints.slaDueAt })
      .from(complaints);
    const now = Date.now();
    const overdue = rows.filter(
      (r) => r.status !== 'resolved' && r.status !== 'closed' && r.slaDueAt && new Date(r.slaDueAt).getTime() < now,
    ).length;
    slaJobState.lastRunAt = new Date().toISOString();
    slaJobState.runsCompleted += 1;
    slaJobState.lastOverdueCount = overdue;
    slaJobState.status = 'healthy';
  } catch {
    slaJobState.status = 'degraded';
  }
}
setTimeout(runBackgroundSlaCheck, 4000);
setInterval(runBackgroundSlaCheck, 15 * 60 * 1000);

// ========================
// VITE / STATIC SERVING
// ========================
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SmartCity360 server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SmartCity360 server:', err);
  process.exit(1);
});
