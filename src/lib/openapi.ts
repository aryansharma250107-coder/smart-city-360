export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'SmartCity360 Enterprise Governance API',
    version: '4.0.0',
    description:
      'REST API powering SmartCity360 multi-city governance, complaint workflows, SLA engine, GIS digital twin, Gemini AI vision & triage, contractor work orders, public transport, disaster readiness (simulation), citizen engagement, backups, and audit logs.',
  },
  servers: [{ url: '/api', description: 'Active Runtime API Base' }],
  components: {
    securitySchemes: {
      FirebaseBearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Firebase ID token verified server-side via firebase-admin.',
      },
    },
  },
  tags: [
    { name: 'Public', description: 'Unauthenticated civic directory & tracking endpoints' },
    { name: 'Complaints & SLA', description: '7-stage workflow, SLA rules, overdue alerts & reminders' },
    { name: 'Multi-City & Ranking', description: 'Cities, zones/wards, city admins & monthly ward scores' },
    { name: 'AI Intelligence', description: 'Gemini multilingual assistant, image recognition & forecasting' },
    { name: 'Operations', description: 'Waste, water, lighting, parking, environment, transit & disasters' },
    { name: 'Contractors', description: 'Contractor registry, work orders, inspections & payments' },
    { name: 'Engagement', description: 'Community suggestions, civic polls & eco pledges' },
    { name: 'Enterprise Ops', description: 'Backups, error logs, background jobs & OpenAPI spec' },
  ],
  paths: {
    '/health': { get: { tags: ['Enterprise Ops'], summary: 'Service & database health probe', responses: { '200': { description: 'OK' } } } },
    '/public/overview': { get: { tags: ['Public'], summary: 'Live civic overview metrics, departments, schemes, announcements', responses: { '200': { description: 'Overview payload' } } } },
    '/public/track/{trackingId}': { get: { tags: ['Public'], summary: 'Track complaint workflow history by ID', parameters: [{ name: 'trackingId', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Complaint + history' } } } },
    '/public/map-points': { get: { tags: ['Public'], summary: 'GIS markers for complaints, offices, facilities, roads, waste & emergency hubs', responses: { '200': { description: 'Map layers JSON' } } } },
    '/cities': {
      get: { tags: ['Multi-City & Ranking'], summary: 'List managed cities with zone counts & comparison stats', responses: { '200': { description: 'Cities & zones' } } },
      post: { tags: ['Multi-City & Ranking'], summary: 'Register a new municipality (auth required)', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'City created' } } },
    },
    '/cities/zones': {
      post: { tags: ['Multi-City & Ranking'], summary: 'Add a zone/ward under a city (auth required)', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'Zone created' } } },
    },
    '/ward-rankings': {
      get: { tags: ['Multi-City & Ranking'], summary: 'Fetch monthly ward ranking scores across 5 civic pillars', responses: { '200': { description: 'Rankings array' } } },
    },
    '/ward-rankings/recalculate': {
      post: { tags: ['Multi-City & Ranking'], summary: 'Recalculate monthly ward rankings from live DB metrics', security: [{ FirebaseBearerAuth: [] }], responses: { '200': { description: 'Recalculated rankings' } } },
    },
    '/sla/rules': {
      get: { tags: ['Complaints & SLA'], summary: 'List department SLA rules and thresholds', responses: { '200': { description: 'SLA rules' } } },
      post: { tags: ['Complaints & SLA'], summary: 'Create or update a department SLA rule', security: [{ FirebaseBearerAuth: [] }], responses: { '200': { description: 'Saved SLA rule' } } },
    },
    '/sla/alerts': {
      get: { tags: ['Complaints & SLA'], summary: 'Real-time overdue and approaching SLA deadline alerts', responses: { '200': { description: 'Alert lists + performance summary' } } },
    },
    '/sla/send-reminders': {
      post: { tags: ['Complaints & SLA'], summary: 'Trigger notification reminders for delayed/at-risk complaints', security: [{ FirebaseBearerAuth: [] }], responses: { '200': { description: 'Reminders dispatched' } } },
    },
    '/complaints': {
      get: { tags: ['Complaints & SLA'], summary: 'List & filter municipal complaints', responses: { '200': { description: 'Complaints array' } } },
      post: { tags: ['Complaints & SLA'], summary: 'Submit a new complaint with GPS, QR & optional image', responses: { '201': { description: 'Created complaint' } } },
    },
    '/contractors/work-orders': {
      get: { tags: ['Contractors'], summary: 'List contractor work orders with budgets, inspections & payments', responses: { '200': { description: 'Work orders list' } } },
      post: { tags: ['Contractors'], summary: 'Assign a new contractor work order', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'Work order created' } } },
    },
    '/contractors/work-orders/{id}': {
      patch: { tags: ['Contractors'], summary: 'Update progress photo, inspection score, rating or payment status', security: [{ FirebaseBearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'Updated work order' } } },
    },
    '/transit/bus-routes': {
      get: { tags: ['Operations'], summary: 'List public transit bus routes and stops', responses: { '200': { description: 'Bus routes' } } },
      post: { tags: ['Operations'], summary: 'Add a public bus route', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'Route created' } } },
    },
    '/transit/road-closures': {
      get: { tags: ['Operations'], summary: 'List active and scheduled road closures', responses: { '200': { description: 'Closures list' } } },
      post: { tags: ['Operations'], summary: 'Publish a road closure & diversion notice', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'Closure created' } } },
    },
    '/disaster/incidents': {
      get: { tags: ['Operations'], summary: 'List flood/fire/disaster incidents (simulation-flagged)', responses: { '200': { description: 'Disaster incidents' } } },
      post: { tags: ['Operations'], summary: 'Log a flood, fire, or hazard disaster record (simulated)', responses: { '201': { description: 'Incident logged' } } },
    },
    '/disaster/resources': {
      get: { tags: ['Operations'], summary: 'Emergency shelters, medical camps, water tankers & boats', responses: { '200': { description: 'Resources list' } } },
      post: { tags: ['Operations'], summary: 'Register an emergency resource', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'Resource created' } } },
    },
    '/digital-twin/state': {
      get: { tags: ['Operations'], summary: 'Aggregated spatial twin nodes (demonstration/telemetry flags included)', responses: { '200': { description: 'Digital twin snapshot' } } },
    },
    '/ai/chat': { post: { tags: ['AI Intelligence'], summary: 'Multilingual Gemini assistant (EN/HI/GU)', responses: { '200': { description: 'AI reply' } } } },
    '/ai/triage-complaint': { post: { tags: ['AI Intelligence'], summary: 'Complaint categorization, priority & duplicate warnings', responses: { '200': { description: 'Triage suggestion' } } } },
    '/ai/analyze-image-complaint': { post: { tags: ['AI Intelligence'], summary: 'Multimodal image recognition (pothole/garbage/drainage/road damage)', responses: { '200': { description: 'Advisory vision analysis' } } } },
    '/ai/recommendations': { post: { tags: ['AI Intelligence'], summary: 'Smart municipal service recommendations', responses: { '200': { description: 'Recommendations JSON' } } } },
    '/engagement/suggestions': { get: { tags: ['Engagement'], summary: 'List community suggestions', responses: { '200': { description: 'Suggestions' } } } },
    '/engagement/polls': { get: { tags: ['Engagement'], summary: 'List public polls', responses: { '200': { description: 'Polls' } } } },
    '/engagement/eco': { get: { tags: ['Engagement'], summary: 'List eco participation pledges', responses: { '200': { description: 'Eco pledges' } } } },
    '/admin/error-logs': { get: { tags: ['Enterprise Ops'], summary: 'Inspect recent server error logs', security: [{ FirebaseBearerAuth: [] }], responses: { '200': { description: 'Error logs' } } } },
    '/admin/backups': {
      get: { tags: ['Enterprise Ops'], summary: 'List logical JSON database backup snapshots', security: [{ FirebaseBearerAuth: [] }], responses: { '200': { description: 'Backup metadata list' } } },
      post: { tags: ['Enterprise Ops'], summary: 'Create a logical JSON database backup snapshot', security: [{ FirebaseBearerAuth: [] }], responses: { '201': { description: 'Backup created' } } },
    },
    '/admin/jobs': { get: { tags: ['Enterprise Ops'], summary: 'Background SLA monitor job telemetry', security: [{ FirebaseBearerAuth: [] }], responses: { '200': { description: 'Job status' } } } },
    '/docs/openapi.json': { get: { tags: ['Enterprise Ops'], summary: 'Download this OpenAPI 3.0 specification JSON', responses: { '200': { description: 'OpenAPI JSON' } } } },
  },
};
