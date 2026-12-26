import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  announcements,
  auditLogs,
  busRoutes,
  cities,
  citizenFeedbacks,
  citizenRewards,
  cityZones,
  civicPolls,
  communitySuggestions,
  complaintCategories,
  complaints,
  complaintStatusHistory,
  contractors,
  contractorWorkOrders,
  disasterIncidents,
  ecoParticipation,
  departmentBudgets,
  departmentEmployees,
  departments,
  digitalServiceRequests,
  emergencyRequests,
  emergencyResources,
  environmentalReadings,
  fieldWorkerAttendance,
  fieldWorkerTasks,
  governmentSchemes,
  healthRecords,
  infrastructureProjects,
  notifications,
  parkingZones,
  projectExpenses,
  publicFacilities,
  qrCheckpoints,
  roadClosures,
  schemeApplications,
  slaRules,
  streetlights,
  trafficIncidents,
  wardRankings,
  wasteRoutes,
  waterSchedules,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Seed error:', err);
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingDepts = await db.select({ total: count() }).from(departments);
  if (Number(existingDepts[0]?.total ?? 0) === 0) {
    await runV1Seed();
  }
  await runV2Seed();
  await runV3Seed();
  await runV4Seed();
}

async function runV2Seed(): Promise<void> {
  const [parkingCnt, envCnt, facCnt, ctrCnt, srvCnt, qrCnt, rwdCnt] = await Promise.all([
    db.select({ total: count() }).from(parkingZones),
    db.select({ total: count() }).from(environmentalReadings),
    db.select({ total: count() }).from(publicFacilities),
    db.select({ total: count() }).from(contractors),
    db.select({ total: count() }).from(digitalServiceRequests),
    db.select({ total: count() }).from(qrCheckpoints),
    db.select({ total: count() }).from(citizenRewards),
  ]);

  if (Number(parkingCnt[0]?.total ?? 0) === 0) {
    await db.insert(parkingZones).values([
      { zoneCode: 'PK-C01', name: 'Central Market Multi-Level Hub', ward: 'Ward 1 - Central', address: '18 Central Market Rd', totalSlots: 240, occupiedSlots: 196, evSlots: 24, evAvailable: 7, hourlyRate: 2.0, status: 'filling', lat: 12.9768, lng: 77.5931 },
      { zoneCode: 'PK-R02', name: 'Riverfront Promenade Lot', ward: 'Ward 2 - Riverfront', address: 'Riverfront East Gate', totalSlots: 160, occupiedSlots: 84, evSlots: 16, evAvailable: 11, hourlyRate: 1.5, status: 'open', lat: 12.9808, lng: 77.5855 },
      { zoneCode: 'PK-P03', name: 'Civic Plaza Metro Park & Ride', ward: 'Ward 3 - Civic Plaza', address: 'Civic Blvd Station Exit', totalSlots: 320, occupiedSlots: 298, evSlots: 36, evAvailable: 2, hourlyRate: 1.25, status: 'nearly_full', lat: 12.9729, lng: 77.6024 },
      { zoneCode: 'PK-H04', name: 'Harbor District Commercial Deck', ward: 'Ward 8 - Harbor District', address: '45 Harbor Main Ave', totalSlots: 190, occupiedSlots: 110, evSlots: 18, evAvailable: 10, hourlyRate: 2.5, status: 'open', lat: 12.9681, lng: 77.6175 },
    ]);
  }

  if (Number(envCnt[0]?.total ?? 0) === 0) {
    await db.insert(environmentalReadings).values([
      { ward: 'Ward 1 - Central', stationName: 'Central Market AQMS-1', aqi: 92, pm25: 31.4, pm10: 68.2, noiseDb: 68.5, temperatureC: 27.4, humidityPct: 58, co2Ppm: 465, airStatus: 'moderate' },
      { ward: 'Ward 2 - Riverfront', stationName: 'Riverfront Park AQMS-2', aqi: 48, pm25: 14.2, pm10: 32.0, noiseDb: 52.1, temperatureC: 25.8, humidityPct: 64, co2Ppm: 412, airStatus: 'good' },
      { ward: 'Ward 3 - Civic Plaza', stationName: 'Transit Plaza AQMS-3', aqi: 84, pm25: 28.1, pm10: 61.5, noiseDb: 71.3, temperatureC: 28.0, humidityPct: 55, co2Ppm: 458, airStatus: 'moderate' },
      { ward: 'Ward 4 - Northgate', stationName: 'Northgate Residential AQMS-4', aqi: 54, pm25: 17.6, pm10: 38.4, noiseDb: 54.0, temperatureC: 26.2, humidityPct: 61, co2Ppm: 420, airStatus: 'good' },
      { ward: 'Ward 5 - Industrial Park', stationName: 'Eco Recovery Belt AQMS-5', aqi: 138, pm25: 56.2, pm10: 118.5, noiseDb: 74.8, temperatureC: 29.1, humidityPct: 51, co2Ppm: 528, airStatus: 'unhealthy_sensitive' },
      { ward: 'Ward 6 - Greenbelt', stationName: 'Botanical Canopy AQMS-6', aqi: 36, pm25: 10.5, pm10: 22.8, noiseDb: 46.2, temperatureC: 24.9, humidityPct: 69, co2Ppm: 398, airStatus: 'good' },
      { ward: 'Ward 7 - Westend', stationName: 'Westend School AQMS-7', aqi: 62, pm25: 19.8, pm10: 44.1, noiseDb: 59.4, temperatureC: 26.5, humidityPct: 60, co2Ppm: 432, airStatus: 'moderate' },
      { ward: 'Ward 8 - Harbor District', stationName: 'Harbor Pier AQMS-8', aqi: 71, pm25: 23.4, pm10: 51.0, noiseDb: 63.7, temperatureC: 26.9, humidityPct: 66, co2Ppm: 442, airStatus: 'moderate' },
    ]);
  }

  if (Number(facCnt[0]?.total ?? 0) === 0) {
    await db.insert(publicFacilities).values([
      { facilityCode: 'FAC-HSP-01', name: 'Metro General Civic Hospital', facilityType: 'hospital', ward: 'Ward 2 - Riverfront', address: '12 Wellness Avenue', openingHours: '24 Hours', contactPhone: '+1 (555) 400-1001', accessibility: 'Wheelchair + Ramp + Braille', status: 'open', lat: 12.9822, lng: 77.5795 },
      { facilityCode: 'FAC-LIB-02', name: 'SmartCity Central Digital Library', facilityType: 'library', ward: 'Ward 3 - Civic Plaza', address: '9 Knowledge Square', openingHours: '08:00 – 20:00', contactPhone: '+1 (555) 400-1002', accessibility: 'Wheelchair + Audio Reader', status: 'open', lat: 12.9748, lng: 77.5991 },
      { facilityCode: 'FAC-PRK-03', name: 'Greenbelt Botanical Park', facilityType: 'park', ward: 'Ward 6 - Greenbelt', address: 'East Trail Entrance', openingHours: '05:30 – 21:00', contactPhone: '+1 (555) 400-1003', accessibility: 'Step-free walking trail', status: 'open', lat: 12.9562, lng: 77.6122 },
      { facilityCode: 'FAC-EV-04', name: 'Civic Plaza Fast EV Hub', facilityType: 'ev_charging', ward: 'Ward 3 - Civic Plaza', address: 'Metro Exit Bay 4', openingHours: '24 Hours', contactPhone: '+1 (555) 400-1004', accessibility: 'Accessible bay width', status: 'open', lat: 12.9711, lng: 77.6042 },
      { facilityCode: 'FAC-WTR-05', name: 'Central Market Drinking Water ATM', facilityType: 'water_atm', ward: 'Ward 1 - Central', address: 'Market Gate 1', openingHours: '24 Hours', contactPhone: '+1 (555) 400-1005', accessibility: 'Low-height dispensing tap', status: 'open', lat: 12.9752, lng: 77.5928 },
      { facilityCode: 'FAC-REC-06', name: 'Eco Ward 5 Recycling Drop-Off', facilityType: 'recycling_center', ward: 'Ward 5 - Industrial Park', address: '410 Eco Recovery Park', openingHours: '07:00 – 19:00', contactPhone: '+1 (555) 400-1006', accessibility: 'Drive-up bay', status: 'open', lat: 12.9602, lng: 77.5835 },
      { facilityCode: 'FAC-CSC-07', name: 'Northgate Citizen Service Kiosk', facilityType: 'civic_center', ward: 'Ward 4 - Northgate', address: '60 Northgate High St', openingHours: '09:00 – 18:00', contactPhone: '+1 (555) 400-1007', accessibility: 'Wheelchair + Sign Aid', status: 'open', lat: 12.9862, lng: 77.5994 },
      { facilityCode: 'FAC-SCH-08', name: 'Westend Municipal Model School', facilityType: 'school', ward: 'Ward 7 - Westend', address: '108 Westend Avenue', openingHours: '07:30 – 15:30', contactPhone: '+1 (555) 400-1008', accessibility: 'Elevator + Ramp', status: 'open', lat: 12.9647, lng: 77.5752 },
    ]);
  }

  if (Number(ctrCnt[0]?.total ?? 0) === 0) {
    await db.insert(contractors).values([
      { licenseCode: 'LIC-CIV-101', name: 'MetroCivil Engineering Ltd.', specialty: 'Roads & Asphalt', contactEmail: 'bids@metrocivil.example.com', contactPhone: '+1 (555) 600-0101', activeProjects: 2, completedProjects: 14, onTimePercent: 92, rating: 4.6, status: 'active' },
      { licenseCode: 'LIC-HYD-204', name: 'HydroCore Civic Contractors', specialty: 'Drainage & Culverts', contactEmail: 'ops@hydrocore.example.com', contactPhone: '+1 (555) 600-0204', activeProjects: 1, completedProjects: 9, onTimePercent: 86, rating: 4.2, status: 'active' },
      { licenseCode: 'LIC-LUM-308', name: 'LumenGrid Systems', specialty: 'Smart LED Lighting', contactEmail: 'support@lumengrid.example.com', contactPhone: '+1 (555) 600-0308', activeProjects: 1, completedProjects: 18, onTimePercent: 97, rating: 4.8, status: 'active' },
      { licenseCode: 'LIC-APX-412', name: 'Apex Span Infra', specialty: 'Bridges & Overbridges', contactEmail: 'projects@apexspan.example.com', contactPhone: '+1 (555) 600-0412', activeProjects: 1, completedProjects: 5, onTimePercent: 74, rating: 3.7, status: 'under_review' },
    ]);
  }

  if (Number(srvCnt[0]?.total ?? 0) === 0) {
    await db.insert(digitalServiceRequests).values([
      { requestCode: 'SRV-2026-201', serviceType: 'property_tax_cert', title: 'Property Tax Clearance Certificate', applicantName: 'Neha Kapoor', applicantEmail: 'neha.k@example.com', ward: 'Ward 1 - Central', address: '42 Central Market Rd', details: 'Required for rooftop solar subsidy documentation.', feeAmount: 0, status: 'approved', assignedOfficer: 'Citizen Service Desk' },
      { requestCode: 'SRV-2026-202', serviceType: 'water_connection', title: 'New Domestic Meter Connection', applicantName: 'David Park', applicantEmail: 'david.p@example.com', ward: 'Ward 3 - Civic Plaza', address: '15 Civic Blvd Terrace', details: 'Newly constructed 2-floor residential plot.', feeAmount: 45, status: 'in_review', assignedOfficer: 'Water Supply Desk' },
      { requestCode: 'SRV-2026-203', serviceType: 'tree_pruning', title: 'Overhanging Branch Safety Pruning', applicantName: 'Claire Bennett', applicantEmail: 'claire.b@example.com', ward: 'Ward 4 - Northgate', address: '72 Northgate Sector 4', details: 'Branch near streetlamp pole EL-204 before rain season.', feeAmount: 0, status: 'submitted', assignedOfficer: 'Environmental Management' },
    ]);
  }

  if (Number(qrCnt[0]?.total ?? 0) === 0) {
    await db.insert(qrCheckpoints).values([
      { code: 'QR-W1-MKT', label: 'Central Market Gate 2', ward: 'Ward 1 - Central', address: '42 Central Market Rd', categoryHint: 'Water Leakage', lat: 12.9761, lng: 77.5934, scansCount: 148, complaintsCount: 19 },
      { code: 'QR-W3-MET', label: 'Civic Plaza Metro Exit', ward: 'Ward 3 - Civic Plaza', address: 'Civic Blvd Pedestrian Crossing', categoryHint: 'Streetlight Outage', lat: 12.9722, lng: 77.6031, scansCount: 214, complaintsCount: 27 },
      { code: 'QR-W5-OAK', label: 'Oak Lane Waste Station', ward: 'Ward 5 - Industrial Park', address: '19 Oak Lane Block B', categoryHint: 'Missed Garbage Pickup', lat: 12.9612, lng: 77.5892, scansCount: 92, complaintsCount: 14 },
      { code: 'QR-W6-PRK', label: 'Greenbelt Park East Trail', ward: 'Ward 6 - Greenbelt', address: 'Greenbelt Park East Gate', categoryHint: 'Public Sanitation / Mosquito Control', lat: 12.9574, lng: 77.6112, scansCount: 76, complaintsCount: 8 },
    ]);
  }

  if (Number(rwdCnt[0]?.total ?? 0) === 0) {
    await db.insert(citizenRewards).values([
      { citizenEmail: 'omar.f@example.com', citizenName: 'Omar Farooq', points: 150, actionType: 'resolved_feedback', description: 'Submitted detailed resolution rating for Waste pickup', referenceId: 'SC360-2026-1004' },
      { citizenEmail: 'neha.k@example.com', citizenName: 'Neha Kapoor', points: 200, actionType: 'civic_report', description: 'Verified critical water main leak report', referenceId: 'SC360-2026-1001' },
      { citizenEmail: 'vikram.p@example.com', citizenName: 'Vikram Patel', points: 120, actionType: 'green_initiative', description: 'Participated in Ward 6 sanitation feedback drive', referenceId: 'SC360-2026-1006' },
      { citizenEmail: 'claire.b@example.com', citizenName: 'Claire Bennett', points: 90, actionType: 'service_rating', description: 'Rated Northgate civic kiosk accessibility', referenceId: 'FB-04' },
    ]);
  }
}

async function runV3Seed(): Promise<void> {
  const [sugCnt, pollCnt, ecoCnt] = await Promise.all([
    db.select({ total: count() }).from(communitySuggestions),
    db.select({ total: count() }).from(civicPolls),
    db.select({ total: count() }).from(ecoParticipation),
  ]);

  if (Number(sugCnt[0]?.total ?? 0) === 0) {
    await db.insert(communitySuggestions).values([
      {
        title: 'Protected Cycling Lane Along Riverfront Promenade',
        description: 'Add painted bollards and solar-lit dividers along the 2.4 km Riverfront connector to encourage zero-emission commuting.',
        category: 'Mobility & Transit',
        ward: 'Ward 2 - Riverfront',
        authorName: 'Ananya Sharma',
        authorEmail: 'ananya.s@example.com',
        upvotes: 42,
        status: 'planned',
        officialResponse: 'Included in FY 2027-28 Active Mobility feasibility assessment.',
      },
      {
        title: 'QR Composting Bins in Ward 4 Residential Parks',
        description: 'Place labeled wet-waste composting pits with QR instructions to divert organic waste from municipal landfills.',
        category: 'Waste & Environment',
        ward: 'Ward 4 - Northgate',
        authorName: 'Rohan Joshi',
        authorEmail: 'rohan.j@example.com',
        upvotes: 28,
        status: 'under_review',
        officialResponse: '',
      },
      {
        title: 'Tactile Paving & Audio Signals Near Central Market',
        description: 'Upgrade crosswalks around Central Market Gate 1 and 2 with wheelchair-grade ramps and audible pedestrian timers.',
        category: 'Accessibility',
        ward: 'Ward 1 - Central',
        authorName: 'Claire Bennett',
        authorEmail: 'claire.b@example.com',
        upvotes: 57,
        status: 'approved',
        officialResponse: 'Scheduled under Accessibility Enhancement Grant Q2.',
      },
    ]);
  }

  if (Number(pollCnt[0]?.total ?? 0) === 0) {
    await db.insert(civicPolls).values([
      {
        question: 'Which ward amenity should receive priority funding in Q2 2027?',
        description: 'Municipal Commissioner citizen budgeting consultation (indicative advisory poll).',
        ward: 'All Wards',
        category: 'Participatory Budget',
        optionsJson: JSON.stringify([
          'Solar Streetlight Expansion',
          'Smart Drinking Water ATMs',
          'EV Charging Hubs & Bike Lanes',
          'Public Park Accessibility Upgrades',
        ]),
        votesJson: JSON.stringify([142, 98, 126, 84]),
        status: 'open',
        closesDate: '2027-02-28',
      },
      {
        question: 'Preferred weekend hours for Central Digital Library & Civic Kiosk?',
        description: 'Help us tune staffing hours for working citizens and students.',
        ward: 'Ward 3 - Civic Plaza',
        category: 'Citizen Services',
        optionsJson: JSON.stringify([
          '08:00 AM – 04:00 PM',
          '10:00 AM – 07:00 PM',
          '12:00 PM – 09:00 PM',
        ]),
        votesJson: JSON.stringify([45, 118, 63]),
        status: 'open',
        closesDate: '2027-01-31',
      },
    ]);
  }

  if (Number(ecoCnt[0]?.total ?? 0) === 0) {
    await db.insert(ecoParticipation).values([
      {
        participantName: 'Vikram Patel',
        participantEmail: 'vikram.p@example.com',
        ward: 'Ward 6 - Greenbelt',
        actionType: 'tree_plantation',
        description: 'Planted 12 native neem and rain-tree saplings along Greenbelt East trail.',
        impactMetric: '12 saplings',
        pointsAwarded: 40,
      },
      {
        participantName: 'Neha Kapoor',
        participantEmail: 'neha.k@example.com',
        ward: 'Ward 1 - Central',
        actionType: 'waste_segregation',
        description: 'Committed apartment block (24 flats) to daily 3-bin source segregation.',
        impactMetric: '24 households',
        pointsAwarded: 40,
      },
      {
        participantName: 'Omar Farooq',
        participantEmail: 'omar.f@example.com',
        ward: 'Ward 5 - Industrial Park',
        actionType: 'water_conservation',
        description: 'Installed rainwater harvesting recharge pit for community block.',
        impactMetric: '18,000 L/yr est.',
        pointsAwarded: 40,
      },
    ]);
  }
}

async function runV4Seed(): Promise<void> {
  const [cityCnt, zoneCnt, rankCnt, slaCnt, woCnt, busCnt, clsCnt, disCnt, resCnt] = await Promise.all([
    db.select({ total: count() }).from(cities),
    db.select({ total: count() }).from(cityZones),
    db.select({ total: count() }).from(wardRankings),
    db.select({ total: count() }).from(slaRules),
    db.select({ total: count() }).from(contractorWorkOrders),
    db.select({ total: count() }).from(busRoutes),
    db.select({ total: count() }).from(roadClosures),
    db.select({ total: count() }).from(disasterIncidents),
    db.select({ total: count() }).from(emergencyResources),
  ]);

  if (Number(cityCnt[0]?.total ?? 0) === 0) {
    const insertedCities = await db
      .insert(cities)
      .values([
        {
          code: 'CTY-MTR',
          name: 'MetroCore Smart City',
          stateRegion: 'Karnataka',
          country: 'India',
          adminName: 'Dr. Aarav Mehta',
          adminEmail: 'commissioner.metro@smartcity360.gov',
          population: 1450000,
          areaSqKm: 245,
          annualBudget: 84000000,
          slaTargetPercent: 92,
          cleanlinessIndex: 86,
          satisfactionScore: 4.4,
          lat: 12.9716,
          lng: 77.5946,
          isPrimary: true,
          status: 'active',
        },
        {
          code: 'CTY-GHB',
          name: 'GreenHarbor Municipal Corp',
          stateRegion: 'Gujarat',
          country: 'India',
          adminName: 'Meera Desai',
          adminEmail: 'admin.greenharbor@smartcity360.gov',
          population: 920000,
          areaSqKm: 180,
          annualBudget: 52000000,
          slaTargetPercent: 90,
          cleanlinessIndex: 91,
          satisfactionScore: 4.6,
          lat: 23.0225,
          lng: 72.5714,
          isPrimary: false,
          status: 'active',
        },
        {
          code: 'CTY-SVL',
          name: 'SunVale Civic District',
          stateRegion: 'Maharashtra',
          country: 'India',
          adminName: 'Vikramaditya Kulkarni',
          adminEmail: 'admin.sunvale@smartcity360.gov',
          population: 680000,
          areaSqKm: 138,
          annualBudget: 38500000,
          slaTargetPercent: 88,
          cleanlinessIndex: 79,
          satisfactionScore: 4.1,
          lat: 18.5204,
          lng: 73.8567,
          isPrimary: false,
          status: 'active',
        },
      ])
      .returning();

    if (Number(zoneCnt[0]?.total ?? 0) === 0 && insertedCities.length > 0) {
      await db.insert(cityZones).values([
        { cityId: insertedCities[0].id, zoneCode: 'ZN-MTR-C1', name: 'Central Core Zone', wardLabel: 'Ward 1 - Central', zoneAdminName: 'R. Nair', zoneAdminEmail: 'rnair@smartcity360.gov', population: 192000, areaSqKm: 28, status: 'active' },
        { cityId: insertedCities[0].id, zoneCode: 'ZN-MTR-R2', name: 'Riverfront & Transit Zone', wardLabel: 'Ward 2 - Riverfront', zoneAdminName: 'P. Menon', zoneAdminEmail: 'pmenon@smartcity360.gov', population: 168000, areaSqKm: 31, status: 'active' },
        { cityId: insertedCities[0].id, zoneCode: 'ZN-MTR-G6', name: 'Greenbelt Eco Zone', wardLabel: 'Ward 6 - Greenbelt', zoneAdminName: 'S. Almeida', zoneAdminEmail: 'salmeida@smartcity360.gov', population: 114000, areaSqKm: 42, status: 'active' },
        { cityId: insertedCities[1].id, zoneCode: 'ZN-GHB-W1', name: 'Sabarmati West Zone', wardLabel: 'GH-Ward 1', zoneAdminName: 'K. Shah', zoneAdminEmail: 'kshah@smartcity360.gov', population: 210000, areaSqKm: 36, status: 'active' },
        { cityId: insertedCities[1].id, zoneCode: 'ZN-GHB-E2', name: 'Solar Tech Park Zone', wardLabel: 'GH-Ward 2', zoneAdminName: 'H. Patel', zoneAdminEmail: 'hpatel@smartcity360.gov', population: 175000, areaSqKm: 29, status: 'active' },
        { cityId: insertedCities[2].id, zoneCode: 'ZN-SVL-N1', name: 'North Knowledge Corridor', wardLabel: 'SV-Ward 1', zoneAdminName: 'N. Joshi', zoneAdminEmail: 'njoshi@smartcity360.gov', population: 148000, areaSqKm: 25, status: 'active' },
      ]);
    }
  }

  if (Number(rankCnt[0]?.total ?? 0) === 0) {
    const period = new Date().toISOString().slice(0, 7);
    await db.insert(wardRankings).values([
      { ward: 'Ward 6 - Greenbelt', monthPeriod: period, cleanlinessScore: 95, resolutionScore: 94, infrastructureScore: 88, publicServiceScore: 92, satisfactionScore: 91, overallScore: 92.0, rankPosition: 1, notes: 'Top AQI & recycling compliance across city.' },
      { ward: 'Ward 2 - Riverfront', monthPeriod: period, cleanlinessScore: 91, resolutionScore: 86, infrastructureScore: 89, publicServiceScore: 90, satisfactionScore: 88, overallScore: 88.8, rankPosition: 2, notes: 'Strong promenade maintenance & water quality.' },
      { ward: 'Ward 3 - Civic Plaza', monthPeriod: period, cleanlinessScore: 85, resolutionScore: 84, infrastructureScore: 92, publicServiceScore: 89, satisfactionScore: 84, overallScore: 86.8, rankPosition: 3, notes: 'High LED retrofit completion; peak transit congestion.' },
      { ward: 'Ward 4 - Northgate', monthPeriod: period, cleanlinessScore: 86, resolutionScore: 82, infrastructureScore: 81, publicServiceScore: 84, satisfactionScore: 82, overallScore: 83.0, rankPosition: 4, notes: 'Stable sanitation; booster pump calibration ongoing.' },
      { ward: 'Ward 1 - Central', monthPeriod: period, cleanlinessScore: 82, resolutionScore: 76, infrastructureScore: 84, publicServiceScore: 86, satisfactionScore: 79, overallScore: 81.4, rankPosition: 5, notes: 'High complaint density due to Central Market core.' },
      { ward: 'Ward 8 - Harbor District', monthPeriod: period, cleanlinessScore: 79, resolutionScore: 80, infrastructureScore: 73, publicServiceScore: 81, satisfactionScore: 77, overallScore: 78.0, rankPosition: 6, notes: 'Bridge upgrade delay weighed down infrastructure score.' },
      { ward: 'Ward 7 - Westend', monthPeriod: period, cleanlinessScore: 77, resolutionScore: 75, infrastructureScore: 72, publicServiceScore: 78, satisfactionScore: 74, overallScore: 75.2, rankPosition: 7, notes: 'Stormwater culvert upgrade actively progressing.' },
      { ward: 'Ward 5 - Industrial Park', monthPeriod: period, cleanlinessScore: 72, resolutionScore: 78, infrastructureScore: 70, publicServiceScore: 74, satisfactionScore: 71, overallScore: 73.0, rankPosition: 8, notes: 'AQI mitigation and waste segregation drive prioritized.' },
    ]);
  }

  if (Number(slaCnt[0]?.total ?? 0) === 0) {
    const deptRows = await db.select().from(departments);
    if (deptRows.length > 0) {
      await db.insert(slaRules).values(
        deptRows.map((d) => ({
          departmentId: d.id,
          priority: d.slaHours <= 12 ? 'critical' : d.slaHours <= 24 ? 'high' : 'medium',
          targetHours: d.slaHours,
          warningThresholdHours: Math.max(2, Math.floor(d.slaHours * 0.25)),
          escalateToRole: d.slaHours <= 12 ? 'emergency_officer' : 'commissioner',
          reminderIntervalHours: d.slaHours <= 12 ? 2 : 6,
          autoEscalate: true,
          isActive: true,
        })),
      );
    }
  }

  if (Number(woCnt[0]?.total ?? 0) === 0) {
    const [ctrRows, projRows] = await Promise.all([
      db.select().from(contractors),
      db.select().from(infrastructureProjects),
    ]);
    if (ctrRows.length >= 3) {
      await db.insert(contractorWorkOrders).values([
        {
          orderCode: 'WO-2026-401',
          contractorId: ctrRows[0].id,
          projectId: projRows[0]?.id ?? null,
          title: 'Riverfront Connector Asphalt Milling Batch A',
          ward: 'Ward 2 - Riverfront',
          budgetAllocated: 480000,
          progressPercent: 75,
          inspectionStatus: 'passed',
          qualityScore: 91,
          contractorRating: 4.7,
          paymentStatus: 'partial',
          status: 'in_progress',
          dueDate: '2027-01-30',
          inspectorNote: 'Compaction and curb alignment verified on-site.',
        },
        {
          orderCode: 'WO-2026-402',
          contractorId: ctrRows[1].id,
          projectId: projRows[1]?.id ?? null,
          title: 'Westend Precast Box Drain Installation',
          ward: 'Ward 7 - Westend',
          budgetAllocated: 320000,
          progressPercent: 45,
          inspectionStatus: 'pending',
          qualityScore: 0,
          contractorRating: 4.2,
          paymentStatus: 'pending',
          status: 'in_progress',
          dueDate: '2027-03-15',
          inspectorNote: 'Awaiting joint waterproofing check.',
        },
        {
          orderCode: 'WO-2026-403',
          contractorId: ctrRows[2].id,
          projectId: projRows[2]?.id ?? null,
          title: 'Civic Plaza Smart Dimmer LED Feeder Calibration',
          ward: 'Ward 3 - Civic Plaza',
          budgetAllocated: 145000,
          progressPercent: 100,
          inspectionStatus: 'passed',
          qualityScore: 96,
          contractorRating: 4.9,
          paymentStatus: 'paid',
          status: 'completed',
          dueDate: '2026-12-20',
          inspectorNote: 'Lux meter readings exceed municipal standard.',
        },
      ]);
    }
  }

  if (Number(busCnt[0]?.total ?? 0) === 0) {
    await db.insert(busRoutes).values([
      {
        routeCode: 'EV-101',
        name: 'Central Loop Express',
        origin: 'Central Market',
        destination: 'Harbor Main Terminal',
        frequencyMinutes: 10,
        stopsJson: JSON.stringify(['Central Market Gate 1', 'Civic Plaza Metro', 'Knowledge Square', 'Transit Plaza', 'Harbor Main Terminal']),
        electricBuses: 8,
        operatingHours: '05:30 – 23:00',
        fareRange: '$0.50 – $1.50',
        status: 'operational',
      },
      {
        routeCode: 'EV-204',
        name: 'Riverfront Eco Connector',
        origin: 'Northgate High St',
        destination: 'Greenbelt Botanical Park',
        frequencyMinutes: 15,
        stopsJson: JSON.stringify(['Northgate High St', 'Civic Watch House', 'Riverfront Promenade', 'Metro General Hospital', 'Greenbelt East Gate']),
        electricBuses: 6,
        operatingHours: '06:00 – 22:00',
        fareRange: '$0.50 – $1.75',
        status: 'operational',
      },
      {
        routeCode: 'BRT-308',
        name: 'Industrial & Campus Rapid Line',
        origin: 'Westend Model School',
        destination: 'Eco Recovery Park',
        frequencyMinutes: 12,
        stopsJson: JSON.stringify(['Westend Model School', 'Stormwater Canal Way', 'Central Market', 'Oak Lane Block B', 'Eco Recovery Park']),
        electricBuses: 5,
        operatingHours: '05:45 – 22:30',
        fareRange: '$0.75 – $2.00',
        status: 'delayed',
      },
    ]);
  }

  if (Number(clsCnt[0]?.total ?? 0) === 0) {
    await db.insert(roadClosures).values([
      {
        closureCode: 'RC-2026-14',
        roadName: 'Westend Avenue (School Gate Stretch)',
        ward: 'Ward 7 - Westend',
        reason: 'Precast stormwater box culvert installation',
        diversionNote: 'Use Westend Bypass Link via Canal Service Rd.',
        severity: 'medium',
        startDate: '2026-12-18',
        endDate: '2027-01-12',
        status: 'active',
      },
      {
        closureCode: 'RC-2026-15',
        roadName: 'Bridge Pier 3 Westbound Lane',
        ward: 'Ward 2 - Riverfront',
        reason: 'Asphalt milling and pothole structural resurfacing',
        diversionNote: 'Single-lane alternating flow controlled during peak hours.',
        severity: 'low',
        startDate: '2026-12-22',
        endDate: '2027-01-05',
        status: 'active',
      },
    ]);
  }

  if (Number(disCnt[0]?.total ?? 0) === 0) {
    await db.insert(disasterIncidents).values([
      {
        incidentCode: 'DIS-SIM-01',
        incidentType: 'flood',
        title: 'Waterlogging Advisory — Westend Canal Low-Lying Belt',
        description: 'Simulated heavy rainfall exercise: temporary water accumulation modeled near culvert grating.',
        severity: 'high',
        riskZone: 'Zone F-7 Floodplain (Simulated)',
        ward: 'Ward 7 - Westend',
        advisoryMessage: 'Avoid underpass route during simulated alert; follow diversion signage.',
        coordinatingUnit: 'Civic Resilience Cell (Simulated)',
        reporterName: 'Disaster Readiness Officer',
        lat: 12.9636,
        lng: 77.5742,
        status: 'monitoring',
        isSimulated: true,
      },
      {
        incidentCode: 'DIS-SIM-02',
        incidentType: 'fire',
        title: 'Industrial Park Dry-Brush Readiness Drill',
        description: 'Demonstration record verifying hydrant pressure coordination workflow. Not a live emergency.',
        severity: 'medium',
        riskZone: 'Zone I-5 Buffer Belt (Simulated)',
        ward: 'Ward 5 - Industrial Park',
        advisoryMessage: 'Routine tabletop exercise — no citizen evacuation required.',
        coordinatingUnit: 'Fire & Safety Coordination (Simulated)',
        reporterName: 'Chief Arjun Nair',
        lat: 12.9598,
        lng: 77.5844,
        status: 'active',
        isSimulated: true,
      },
    ]);
  }

  if (Number(resCnt[0]?.total ?? 0) === 0) {
    await db.insert(emergencyResources).values([
      { resourceCode: 'RES-SHL-01', name: 'Riverfront Community Relief Shelter', resourceType: 'shelter', ward: 'Ward 2 - Riverfront', address: 'Riverfront Community Hall, Wellness Sq', capacity: 450, contactPhone: '+1 (555) 700-1001', status: 'ready', lat: 12.9814, lng: 77.5803 },
      { resourceCode: 'RES-MED-02', name: 'Mobile Trauma & Medical Camp Unit', resourceType: 'medical_camp', ward: 'Ward 1 - Central', address: 'Central Market Open Grounds', capacity: 120, contactPhone: '+1 (555) 700-1002', status: 'ready', lat: 12.9759, lng: 77.5931 },
      { resourceCode: 'RES-WTR-03', name: 'Municipal Potable Water Tanker Fleet (6)', resourceType: 'water_tanker', ward: 'Ward 4 - Northgate', address: 'Northgate Reservoir Yard', capacity: 60000, contactPhone: '+1 (555) 700-1003', status: 'ready', lat: 12.9862, lng: 77.5994 },
      { resourceCode: 'RES-BOT-04', name: 'Urban Flood Rescue Boat Depot', resourceType: 'rescue_boat', ward: 'Ward 7 - Westend', address: 'Stormwater Canal Station 2', capacity: 18, contactPhone: '+1 (555) 700-1004', status: 'standby', lat: 12.9632, lng: 77.5731 },
    ]);
  }
}

async function runV1Seed(): Promise<void> {
  const existingDepts = await db.select({ total: count() }).from(departments);
  if (Number(existingDepts[0]?.total ?? 0) > 0) {
    return;
  }

  const insertedDepts = await db
    .insert(departments)
    .values([
      {
        code: 'WTR',
        name: 'Water Supply',
        category: 'Utilities',
        headOfficer: 'Dr. Kavita Rao',
        contactEmail: 'water@smartcity360.gov',
        contactPhone: '+1 (555) 201-1001',
        officeAddress: '140 Civic Reservoir Rd, Ward 1',
        lat: 12.9782,
        lng: 77.5912,
        slaHours: 24,
        description: 'Potable water distribution, pipeline maintenance, leakage response, and lab water quality testing across all wards.',
        imageUrl: '/src/assets/images/civic_water_facility_1798276745782.jpg',
      },
      {
        code: 'ELC',
        name: 'Electricity',
        category: 'Utilities',
        headOfficer: 'Eng. Marcus Vance',
        contactEmail: 'power@smartcity360.gov',
        contactPhone: '+1 (555) 201-1002',
        officeAddress: '88 Grid Substation Blvd, Ward 5',
        lat: 12.9665,
        lng: 77.6089,
        slaHours: 18,
        description: 'Smart LED streetlight maintenance, municipal transformer safety, outage restoration, and grid reliability.',
        imageUrl: '/src/assets/images/civic_transit_corridor_1798276747240.jpg',
      },
      {
        code: 'RDS',
        name: 'Road and Transportation',
        category: 'Mobility',
        headOfficer: 'Priya Menon',
        contactEmail: 'roads@smartcity360.gov',
        contactPhone: '+1 (555) 201-1003',
        officeAddress: '215 Transit Plaza, Ward 3',
        lat: 12.9739,
        lng: 77.6015,
        slaHours: 48,
        description: 'Road resurfacing, pothole repairs, public transit coordination, traffic incidents, and corridor management.',
        imageUrl: '/src/assets/images/civic_transit_corridor_1798276747240.jpg',
      },
      {
        code: 'WST',
        name: 'Waste Management',
        category: 'Sanitation',
        headOfficer: 'Daniel Okafor',
        contactEmail: 'waste@smartcity360.gov',
        contactPhone: '+1 (555) 201-1004',
        officeAddress: '410 Eco Recovery Park, Ward 5',
        lat: 12.9598,
        lng: 77.5844,
        slaHours: 24,
        description: 'Daily door-to-door garbage collection, recycling stations, source segregation audits, and fleet routing.',
        imageUrl: '/src/assets/images/civic_waste_recycling_1798276746192.jpg',
      },
      {
        code: 'HLT',
        name: 'Public Health',
        category: 'Civic Welfare',
        headOfficer: 'Dr. Helena Lind',
        contactEmail: 'health@smartcity360.gov',
        contactPhone: '+1 (555) 201-1005',
        officeAddress: '52 Wellness Square, Ward 2',
        lat: 12.9814,
        lng: 77.5803,
        slaHours: 36,
        description: 'Sanitation inspections, mosquito control drives, community health camps, and public hygiene advisories.',
        imageUrl: '/src/assets/images/civic_water_facility_1798276745782.jpg',
      },
      {
        code: 'FIR',
        name: 'Fire and Emergency',
        category: 'Safety',
        headOfficer: 'Chief Arjun Nair',
        contactEmail: 'emergency@smartcity360.gov',
        contactPhone: '+1 (555) 201-1006',
        officeAddress: '10 Command Center Ave, Ward 3',
        lat: 12.9698,
        lng: 77.5955,
        slaHours: 4,
        description: 'Civic fire safety coordination, emergency readiness records, rescue advisories, and public safety drills.',
        imageUrl: '/src/assets/images/civic_emergency_hub_1798276748393.jpg',
      },
      {
        code: 'DRN',
        name: 'Drainage',
        category: 'Infrastructure',
        headOfficer: 'Samuel Torres',
        contactEmail: 'drainage@smartcity360.gov',
        contactPhone: '+1 (555) 201-1007',
        officeAddress: '77 Stormwater Canal Way, Ward 7',
        lat: 12.9632,
        lng: 77.5731,
        slaHours: 24,
        description: 'Stormwater desilting, culvert repair, waterlogging prevention, and underground sewer maintenance.',
        imageUrl: '/src/assets/images/civic_water_facility_1798276745782.jpg',
      },
      {
        code: 'SAF',
        name: 'Public Safety',
        category: 'Safety',
        headOfficer: 'Maya Takahashi',
        contactEmail: 'safety@smartcity360.gov',
        contactPhone: '+1 (555) 201-1008',
        officeAddress: '19 Civic Watch House, Ward 4',
        lat: 12.9871,
        lng: 77.6032,
        slaHours: 12,
        description: 'Pedestrian safety zones, civic lighting audits, public market oversight, and neighborhood liaison teams.',
        imageUrl: '/src/assets/images/civic_emergency_hub_1798276748393.jpg',
      },
      {
        code: 'ENV',
        name: 'Environmental Management',
        category: 'Sustainability',
        headOfficer: 'Dr. Sofia Almeida',
        contactEmail: 'environment@smartcity360.gov',
        contactPhone: '+1 (555) 201-1009',
        officeAddress: '300 Greenbelt Center, Ward 6',
        lat: 12.9554,
        lng: 77.6141,
        slaHours: 72,
        description: 'Urban forestry, air quality monitoring, park maintenance, waterbody restoration, and climate resilience.',
        imageUrl: '/src/assets/images/civic_waste_recycling_1798276746192.jpg',
      },
    ])
    .returning();

  const deptByCode = Object.fromEntries(insertedDepts.map((d) => [d.code, d]));

  const insertedCats = await db
    .insert(complaintCategories)
    .values([
      {
        departmentId: deptByCode['WTR'].id,
        name: 'Water Leakage',
        defaultPriority: 'high',
        slaHours: 24,
        description: 'Mainline bursts, valve leaks, or continuous water wastage.',
      },
      {
        departmentId: deptByCode['WTR'].id,
        name: 'Water Outage / Low Pressure',
        defaultPriority: 'high',
        slaHours: 18,
        description: 'Missing supply slot or inadequate pressure during scheduled hours.',
      },
      {
        departmentId: deptByCode['WST'].id,
        name: 'Missed Garbage Pickup',
        defaultPriority: 'medium',
        slaHours: 24,
        description: 'Household or commercial waste not collected on route schedule.',
      },
      {
        departmentId: deptByCode['WST'].id,
        name: 'Illegal Dumping',
        defaultPriority: 'high',
        slaHours: 24,
        description: 'Unsegregated debris or bulk dumping on public land.',
      },
      {
        departmentId: deptByCode['RDS'].id,
        name: 'Pothole / Road Damage',
        defaultPriority: 'high',
        slaHours: 48,
        description: 'Damaged carriageway, sunken manhole, or hazardous surface.',
      },
      {
        departmentId: deptByCode['ELC'].id,
        name: 'Streetlight Outage',
        defaultPriority: 'medium',
        slaHours: 18,
        description: 'Flickering, dark, or damaged public streetlighting poles.',
      },
      {
        departmentId: deptByCode['ELC'].id,
        name: 'Power Outage / Fault',
        defaultPriority: 'critical',
        slaHours: 12,
        description: 'Transformer trip, exposed cable, or neighborhood power failure.',
      },
      {
        departmentId: deptByCode['DRN'].id,
        name: 'Blocked Storm Drain',
        defaultPriority: 'high',
        slaHours: 24,
        description: 'Clogged roadside drains, sewage overflow, or standing water.',
      },
      {
        departmentId: deptByCode['HLT'].id,
        name: 'Public Sanitation / Mosquito Control',
        defaultPriority: 'medium',
        slaHours: 36,
        description: 'Fogging requests, stagnant breeding sites, or public restroom hygiene.',
      },
      {
        departmentId: deptByCode['RDS'].id,
        name: 'Traffic / Road Blockage',
        defaultPriority: 'high',
        slaHours: 8,
        description: 'Obstruction, faulty signal, or severe junction congestion.',
      },
    ])
    .returning();

  const catByName = Object.fromEntries(insertedCats.map((c) => [c.name, c]));

  const insertedEmps = await db
    .insert(departmentEmployees)
    .values([
      {
        departmentId: deptByCode['WTR'].id,
        employeeCode: 'EMP-WTR-101',
        fullName: 'Rohan Deshmukh',
        designation: 'Senior Pipeline Technician',
        email: 'rohan.d@smartcity360.gov',
        phone: '+1 (555) 310-0101',
        ward: 'Ward 1 - Central',
        shift: 'Morning (08:00–16:00)',
        status: 'active',
        attendanceRate: 97,
        tasksCompleted: 42,
      },
      {
        departmentId: deptByCode['ELC'].id,
        employeeCode: 'EMP-ELC-204',
        fullName: 'Liam Gallagher',
        designation: 'Electrical Field Engineer',
        email: 'liam.g@smartcity360.gov',
        phone: '+1 (555) 310-0204',
        ward: 'Ward 3 - Civic Plaza',
        shift: 'Evening (14:00–22:00)',
        status: 'active',
        attendanceRate: 95,
        tasksCompleted: 38,
      },
      {
        departmentId: deptByCode['RDS'].id,
        employeeCode: 'EMP-RDS-309',
        fullName: 'Ananya Verma',
        designation: 'Civil Works Inspector',
        email: 'ananya.v@smartcity360.gov',
        phone: '+1 (555) 310-0309',
        ward: 'Ward 2 - Riverfront',
        shift: 'Morning (08:00–16:00)',
        status: 'active',
        attendanceRate: 98,
        tasksCompleted: 51,
      },
      {
        departmentId: deptByCode['WST'].id,
        employeeCode: 'EMP-WST-412',
        fullName: 'Carlos Mendez',
        designation: 'Route Supervisor',
        email: 'carlos.m@smartcity360.gov',
        phone: '+1 (555) 310-0412',
        ward: 'Ward 5 - Industrial Park',
        shift: 'Early (06:00–14:00)',
        status: 'active',
        attendanceRate: 96,
        tasksCompleted: 64,
      },
      {
        departmentId: deptByCode['DRN'].id,
        employeeCode: 'EMP-DRN-508',
        fullName: 'Fatima Hassan',
        designation: 'Hydrology Field Lead',
        email: 'fatima.h@smartcity360.gov',
        phone: '+1 (555) 310-0508',
        ward: 'Ward 7 - Westend',
        shift: 'Morning (08:00–16:00)',
        status: 'active',
        attendanceRate: 93,
        tasksCompleted: 29,
      },
      {
        departmentId: deptByCode['HLT'].id,
        employeeCode: 'EMP-HLT-611',
        fullName: 'Grace Chen',
        designation: 'Sanitation Inspector',
        email: 'grace.c@smartcity360.gov',
        phone: '+1 (555) 310-0611',
        ward: 'Ward 4 - Northgate',
        shift: 'Morning (08:00–16:00)',
        status: 'active',
        attendanceRate: 99,
        tasksCompleted: 47,
      },
    ])
    .returning();

  const insertedComplaints = await db
    .insert(complaints)
    .values([
      {
        trackingId: 'SC360-2026-1001',
        title: 'Main water pipe burst near Central Market',
        description: 'Steady water leakage from the underground valve outside Gate 2 causing road pooling and low pressure for nearby homes.',
        categoryId: catByName['Water Leakage'].id,
        departmentId: deptByCode['WTR'].id,
        reporterName: 'Neha Kapoor',
        reporterEmail: 'neha.k@example.com',
        reporterPhone: '+1 (555) 890-1001',
        priority: 'critical',
        status: 'in_progress',
        ward: 'Ward 1 - Central',
        address: '42 Central Market Rd, Gate 2',
        lat: 12.9761,
        lng: 77.5934,
        assignedOfficer: 'Dr. Kavita Rao',
        assignedWorkerId: insertedEmps[0].id,
        aiCategorySuggestion: 'Water Leakage',
        aiPrioritySuggestion: 'critical',
        aiSummary: 'Active mainline rupture at Gate 2 impacting street access and neighborhood supply pressure.',
        escalated: true,
        escalationReason: 'Water loss exceeds 1,000L/hr; escalated for rapid isolation.',
      },
      {
        trackingId: 'SC360-2026-1002',
        title: 'Six consecutive streetlights dark on Civic Blvd',
        description: 'Poles EL-112 through EL-117 have been out for three nights near the metro pedestrian crossing.',
        categoryId: catByName['Streetlight Outage'].id,
        departmentId: deptByCode['ELC'].id,
        reporterName: 'David Park',
        reporterEmail: 'david.p@example.com',
        reporterPhone: '+1 (555) 890-1002',
        priority: 'high',
        status: 'assigned',
        ward: 'Ward 3 - Civic Plaza',
        address: 'Civic Blvd & 4th Cross Pedestrian Zone',
        lat: 12.9722,
        lng: 77.6031,
        assignedOfficer: 'Eng. Marcus Vance',
        assignedWorkerId: insertedEmps[1].id,
        aiCategorySuggestion: 'Streetlight Outage',
        aiPrioritySuggestion: 'high',
        aiSummary: 'Feeder outage affecting six LED poles along a high-footfall metro crossing.',
      },
      {
        trackingId: 'SC360-2026-1003',
        title: 'Deep pothole cluster on Riverfront Connector',
        description: 'Two large potholes on the westbound lane are slowing morning buses and creating hazard for two-wheelers.',
        categoryId: catByName['Pothole / Road Damage'].id,
        departmentId: deptByCode['RDS'].id,
        reporterName: 'Sarah Jenkins',
        reporterEmail: 'sarah.j@example.com',
        reporterPhone: '+1 (555) 890-1003',
        priority: 'high',
        status: 'verified',
        ward: 'Ward 2 - Riverfront',
        address: 'Riverfront Connector, near Bridge Pier 3',
        lat: 12.9804,
        lng: 77.5861,
        assignedOfficer: 'Priya Menon',
        aiCategorySuggestion: 'Pothole / Road Damage',
        aiPrioritySuggestion: 'high',
        aiSummary: 'Surface failure on major bus corridor requiring cold-mix patch followed by asphalt milling.',
      },
      {
        trackingId: 'SC360-2026-1004',
        title: 'Missed segregated waste pickup on Oak Lane',
        description: 'Route W-04 skipped Block B wet and dry collection bins on Tuesday morning.',
        categoryId: catByName['Missed Garbage Pickup'].id,
        departmentId: deptByCode['WST'].id,
        reporterName: 'Omar Farooq',
        reporterEmail: 'omar.f@example.com',
        reporterPhone: '+1 (555) 890-1004',
        priority: 'medium',
        status: 'resolved',
        ward: 'Ward 5 - Industrial Park',
        address: '19 Oak Lane, Block B Apartments',
        lat: 12.9612,
        lng: 77.5892,
        assignedOfficer: 'Daniel Okafor',
        assignedWorkerId: insertedEmps[3].id,
        resolutionNotes: 'Backup EV compactor dispatched; all 24 bins cleared and route rescheduled.',
        citizenRating: 5,
        citizenFeedback: 'Resolved within 4 hours of filing.',
        resolvedAt: new Date(Date.now() - 86400000 * 2),
      },
      {
        trackingId: 'SC360-2026-1005',
        title: 'Stormwater drain choked with construction silt',
        description: 'Culvert grating outside Westend School is blocked ahead of forecasted rain.',
        categoryId: catByName['Blocked Storm Drain'].id,
        departmentId: deptByCode['DRN'].id,
        reporterName: 'Elena Rostova',
        reporterEmail: 'elena.r@example.com',
        reporterPhone: '+1 (555) 890-1005',
        priority: 'high',
        status: 'submitted',
        ward: 'Ward 7 - Westend',
        address: '108 Westend Avenue, Public School Front',
        lat: 12.9652,
        lng: 77.5759,
        assignedOfficer: 'Samuel Torres',
      },
      {
        trackingId: 'SC360-2026-1006',
        title: 'Mosquito fogging requested near Greenbelt Park',
        description: 'Stagnant water along walking track benches after last week watering cycle.',
        categoryId: catByName['Public Sanitation / Mosquito Control'].id,
        departmentId: deptByCode['HLT'].id,
        reporterName: 'Vikram Patel',
        reporterEmail: 'vikram.p@example.com',
        reporterPhone: '+1 (555) 890-1006',
        priority: 'medium',
        status: 'closed',
        ward: 'Ward 6 - Greenbelt',
        address: 'Greenbelt Park East Trail',
        lat: 12.9574,
        lng: 77.6112,
        assignedOfficer: 'Dr. Helena Lind',
        assignedWorkerId: insertedEmps[5].id,
        resolutionNotes: 'Standing puddles drained, larvicide applied, and fogging completed.',
        citizenRating: 4,
        citizenFeedback: 'Helpful field team, thank you.',
        resolvedAt: new Date(Date.now() - 86400000 * 5),
      },
      {
        trackingId: 'SC360-2026-1007',
        title: 'Low water pressure in Northgate Sector 4',
        description: 'Upper floors receiving minimal supply during the 06:00–09:00 morning window.',
        categoryId: catByName['Water Outage / Low Pressure'].id,
        departmentId: deptByCode['WTR'].id,
        reporterName: 'Claire Bennett',
        reporterEmail: 'claire.b@example.com',
        reporterPhone: '+1 (555) 890-1007',
        priority: 'medium',
        status: 'in_progress',
        ward: 'Ward 4 - Northgate',
        address: '72 Northgate Sector 4',
        lat: 12.9851,
        lng: 77.6001,
        assignedOfficer: 'Dr. Kavita Rao',
        assignedWorkerId: insertedEmps[0].id,
      },
      {
        trackingId: 'SC360-2026-1008',
        title: 'Faulty traffic signal timing at Harbor Junction',
        description: 'North-south green cycle lasts only 12 seconds during peak commute.',
        categoryId: catByName['Traffic / Road Blockage'].id,
        departmentId: deptByCode['RDS'].id,
        reporterName: 'Kenji Sato',
        reporterEmail: 'kenji.s@example.com',
        reporterPhone: '+1 (555) 890-1008',
        priority: 'high',
        status: 'citizen_feedback',
        ward: 'Ward 8 - Harbor District',
        address: 'Harbor Main Junction',
        lat: 12.9685,
        lng: 77.6184,
        assignedOfficer: 'Priya Menon',
        resolutionNotes: 'Controller recalibrated to 42s adaptive peak cycle.',
        resolvedAt: new Date(Date.now() - 86400000),
      },
    ])
    .returning();

  await db.insert(complaintStatusHistory).values([
    {
      complaintId: insertedComplaints[0].id,
      fromStatus: null,
      toStatus: 'submitted',
      changedByName: 'Neha Kapoor',
      changedByRole: 'citizen',
      note: 'Complaint filed via public portal.',
    },
    {
      complaintId: insertedComplaints[0].id,
      fromStatus: 'submitted',
      toStatus: 'verified',
      changedByName: 'Dr. Kavita Rao',
      changedByRole: 'dept_officer',
      note: 'Confirmed mainline valve seepage via ward sensor telemetry.',
    },
    {
      complaintId: insertedComplaints[0].id,
      fromStatus: 'verified',
      toStatus: 'in_progress',
      changedByName: 'Rohan Deshmukh',
      changedByRole: 'field_worker',
      note: 'Crew on site replacing 200mm flange gasket.',
    },
    {
      complaintId: insertedComplaints[3].id,
      fromStatus: 'in_progress',
      toStatus: 'resolved',
      changedByName: 'Carlos Mendez',
      changedByRole: 'field_worker',
      note: 'Backup EV compactor cleared all Block B bins.',
    },
  ]);

  await db.insert(fieldWorkerTasks).values([
    {
      employeeId: insertedEmps[0].id,
      complaintId: insertedComplaints[0].id,
      departmentId: deptByCode['WTR'].id,
      title: 'Isolate & repair Central Market 200mm water main flange',
      location: '42 Central Market Rd, Ward 1',
      scheduledDate: new Date().toISOString().slice(0, 10),
      status: 'in_progress',
    },
    {
      employeeId: insertedEmps[1].id,
      complaintId: insertedComplaints[1].id,
      departmentId: deptByCode['ELC'].id,
      title: 'Inspect Civic Blvd feeder box & replace relay EL-112',
      location: 'Civic Blvd & 4th Cross, Ward 3',
      scheduledDate: new Date().toISOString().slice(0, 10),
      status: 'pending',
    },
    {
      employeeId: insertedEmps[2].id,
      complaintId: insertedComplaints[2].id,
      departmentId: deptByCode['RDS'].id,
      title: 'Assess pothole depth & dispatch patch crew',
      location: 'Riverfront Connector, Ward 2',
      scheduledDate: new Date().toISOString().slice(0, 10),
      status: 'pending',
    },
    {
      employeeId: insertedEmps[3].id,
      complaintId: insertedComplaints[3].id,
      departmentId: deptByCode['WST'].id,
      title: 'Verify morning Block B bin clearance & log weight',
      location: 'Oak Lane, Ward 5',
      scheduledDate: new Date().toISOString().slice(0, 10),
      status: 'completed',
      completionNotes: '1.4 tons wet + 0.9 tons dry segregated waste collected.',
    },
  ]);

  const today = new Date().toISOString().slice(0, 10);
  await db.insert(fieldWorkerAttendance).values(
    insertedEmps.map((emp, idx) => ({
      employeeId: emp.id,
      attendanceDate: today,
      status: idx === 1 ? 'field_duty' : 'present',
      checkInTime: `08:0${idx}`,
      notes: 'Checked in via ward shift roster.',
    })),
  );

  await db.insert(wasteRoutes).values([
    {
      routeCode: 'WR-101',
      ward: 'Ward 1 - Central',
      zoneName: 'Central Market & Civic Core',
      scheduleDays: 'Daily (Mon–Sun)',
      pickupWindow: '06:00 – 09:00',
      vehicleNumber: 'EV-WM-01',
      driverName: 'Rajesh Kumar',
      segregationCompliance: 89,
      recycledTonsMonthly: 32.4,
      status: 'completed',
      lastPickupAt: 'Today, 08:22 AM',
    },
    {
      routeCode: 'WR-204',
      ward: 'Ward 2 - Riverfront',
      zoneName: 'Promenade & East Residential',
      scheduleDays: 'Mon, Wed, Fri, Sun',
      pickupWindow: '06:30 – 09:30',
      vehicleNumber: 'EV-WM-04',
      driverName: 'Mateo Silva',
      segregationCompliance: 92,
      recycledTonsMonthly: 27.1,
      status: 'active',
      lastPickupAt: 'Today, 07:40 AM',
    },
    {
      routeCode: 'WR-405',
      ward: 'Ward 5 - Industrial Park',
      zoneName: 'Oak Lane & Logistics Belt',
      scheduleDays: 'Tue, Thu, Sat',
      pickupWindow: '07:00 – 10:30',
      vehicleNumber: 'EV-WM-09',
      driverName: 'Imran Shaikh',
      segregationCompliance: 74,
      recycledTonsMonthly: 41.8,
      status: 'delayed',
      lastPickupAt: 'Yesterday, 11:05 AM',
    },
    {
      routeCode: 'WR-602',
      ward: 'Ward 6 - Greenbelt',
      zoneName: 'Botanical & Low-Density Zone',
      scheduleDays: 'Mon, Thu, Sat',
      pickupWindow: '06:15 – 08:45',
      vehicleNumber: 'EV-WM-12',
      driverName: 'Hannah Brooks',
      segregationCompliance: 95,
      recycledTonsMonthly: 19.6,
      status: 'active',
      lastPickupAt: 'Today, 08:02 AM',
    },
  ]);

  await db.insert(waterSchedules).values([
    {
      ward: 'Ward 1 - Central',
      zoneName: 'Civic Reservoir Feed A',
      morningSlot: '06:00 – 09:00',
      eveningSlot: '18:00 – 20:30',
      pressureStatus: 'low_pressure',
      qualityPh: 7.3,
      turbidityNtu: 0.35,
      tdsPpm: 195,
      chlorineMgL: 0.52,
      lastTestedAt: 'Today, 05:30 AM',
      outageNotice: 'Temporary pressure drop due to Central Market valve repair.',
    },
    {
      ward: 'Ward 2 - Riverfront',
      zoneName: 'North Intake Line B',
      morningSlot: '05:30 – 08:30',
      eveningSlot: '17:30 – 20:00',
      pressureStatus: 'nominal',
      qualityPh: 7.2,
      turbidityNtu: 0.28,
      tdsPpm: 178,
      chlorineMgL: 0.48,
      lastTestedAt: 'Today, 05:15 AM',
      outageNotice: '',
    },
    {
      ward: 'Ward 3 - Civic Plaza',
      zoneName: 'Central Overhead Tank 2',
      morningSlot: '06:30 – 09:30',
      eveningSlot: '18:30 – 21:00',
      pressureStatus: 'nominal',
      qualityPh: 7.4,
      turbidityNtu: 0.31,
      tdsPpm: 204,
      chlorineMgL: 0.51,
      lastTestedAt: 'Today, 05:45 AM',
      outageNotice: '',
    },
    {
      ward: 'Ward 4 - Northgate',
      zoneName: 'Highland Booster Zone',
      morningSlot: '06:00 – 09:00',
      eveningSlot: '18:00 – 20:00',
      pressureStatus: 'low_pressure',
      qualityPh: 7.1,
      turbidityNtu: 0.41,
      tdsPpm: 222,
      chlorineMgL: 0.46,
      lastTestedAt: 'Today, 05:10 AM',
      outageNotice: 'Booster pump 2 undergoing scheduled calibration.',
    },
  ]);

  const insertedProjects = await db
    .insert(infrastructureProjects)
    .values([
      {
        projectCode: 'INF-2026-01',
        title: 'Riverfront Connector Smart Resurfacing',
        category: 'road',
        departmentId: deptByCode['RDS'].id,
        ward: 'Ward 2 - Riverfront',
        contractor: 'MetroCivil Engineering Ltd.',
        budgetAllocated: 2400000,
        budgetSpent: 1620000,
        progressPercent: 68,
        status: 'in_progress',
        startDate: '2026-08-10',
        targetDate: '2027-02-28',
        notes: 'Phase 2 asphalt milling and dedicated EV bus bay widening.',
      },
      {
        projectCode: 'INF-2026-02',
        title: 'Westend Stormwater Culvert Modernization',
        category: 'drainage',
        departmentId: deptByCode['DRN'].id,
        ward: 'Ward 7 - Westend',
        contractor: 'HydroCore Civic Contractors',
        budgetAllocated: 1850000,
        budgetSpent: 740000,
        progressPercent: 42,
        status: 'in_progress',
        startDate: '2026-09-15',
        targetDate: '2027-05-15',
        notes: 'High-capacity precast box drains with debris traps.',
      },
      {
        projectCode: 'INF-2026-03',
        title: 'Smart LED Streetlight Phase IV Retrofit',
        category: 'streetlight',
        departmentId: deptByCode['ELC'].id,
        ward: 'Ward 3 - Civic Plaza',
        contractor: 'LumenGrid Systems',
        budgetAllocated: 980000,
        budgetSpent: 910000,
        progressPercent: 94,
        status: 'in_progress',
        startDate: '2026-04-01',
        targetDate: '2027-01-20',
        notes: 'Replacing 1,200 sodium fixtures with adaptive dimmable LEDs.',
      },
      {
        projectCode: 'INF-2026-04',
        title: 'Harbor Pedestrian Overbridge Structural Upgrade',
        category: 'bridge',
        departmentId: deptByCode['RDS'].id,
        ward: 'Ward 8 - Harbor District',
        contractor: 'Apex Span Infra',
        budgetAllocated: 3100000,
        budgetSpent: 320000,
        progressPercent: 12,
        status: 'delayed',
        startDate: '2026-10-01',
        targetDate: '2027-09-30',
        notes: 'Awaiting utility conduit relocation clearance.',
      },
    ])
    .returning();

  await db.insert(streetlights).values([
    {
      poleCode: 'EL-104',
      ward: 'Ward 1 - Central',
      roadName: 'Central Market Rd',
      wattage: 90,
      type: 'Smart-Dimmer',
      status: 'operational',
      lat: 12.9756,
      lng: 77.5924,
      lastInspectedAt: '2026-12-18',
    },
    {
      poleCode: 'EL-112',
      ward: 'Ward 3 - Civic Plaza',
      roadName: 'Civic Blvd',
      wattage: 120,
      type: 'LED',
      status: 'faulty',
      lat: 12.9722,
      lng: 77.6031,
      lastInspectedAt: '2026-12-23',
    },
    {
      poleCode: 'EL-209',
      ward: 'Ward 6 - Greenbelt',
      roadName: 'Greenbelt Promenade',
      wattage: 60,
      type: 'Solar',
      status: 'operational',
      lat: 12.9571,
      lng: 77.6105,
      lastInspectedAt: '2026-12-20',
    },
    {
      poleCode: 'EL-318',
      ward: 'Ward 2 - Riverfront',
      roadName: 'Bridge Approach Rd',
      wattage: 120,
      type: 'Smart-Dimmer',
      status: 'maintenance',
      lat: 12.9811,
      lng: 77.5849,
      lastInspectedAt: '2026-12-22',
    },
  ]);

  await db.insert(healthRecords).values([
    {
      recordType: 'health_camp',
      title: 'Preventive Cardiology & Vision Screening Camp',
      ward: 'Ward 2 - Riverfront',
      location: 'Riverfront Community Hall',
      scheduledDate: '2027-01-08',
      officerName: 'Dr. Helena Lind',
      status: 'scheduled',
      summary: 'Free municipal checkup, blood pressure screening, and senior prescription guidance.',
    },
    {
      recordType: 'mosquito_control',
      title: 'Post-Rain Anti-Larval Fogging Drive',
      ward: 'Ward 6 - Greenbelt',
      location: 'Park East & Canal Perimeter',
      scheduledDate: '2026-12-27',
      officerName: 'Grace Chen',
      status: 'active',
      summary: 'Targeted thermal fogging and stagnant drainage larvicide coverage.',
    },
    {
      recordType: 'inspection',
      title: 'Central Market Food Hygiene Audit',
      ward: 'Ward 1 - Central',
      location: 'Stalls 1–48, Market Wing',
      scheduledDate: '2026-12-22',
      officerName: 'Grace Chen',
      status: 'completed',
      summary: '45 of 48 vendors passed potable water and waste bin compliance; 3 given 7-day notices.',
    },
  ]);

  await db.insert(trafficIncidents).values([
    {
      incidentCode: 'TRF-2026-88',
      title: 'Partial lane narrowing due to culvert equipment',
      incidentType: 'blockage',
      ward: 'Ward 7 - Westend',
      location: 'Westend Ave near School Gate',
      severity: 'medium',
      status: 'managing',
    },
    {
      incidentCode: 'TRF-2026-89',
      title: 'Evening congestion at Civic Plaza Ring',
      incidentType: 'congestion',
      ward: 'Ward 3 - Civic Plaza',
      location: 'Civic Plaza Metro Exit',
      severity: 'high',
      status: 'reported',
    },
    {
      incidentCode: 'TRF-2026-90',
      title: 'Adaptive signal recalibration completed',
      incidentType: 'signal_fault',
      ward: 'Ward 8 - Harbor District',
      location: 'Harbor Main Junction',
      severity: 'low',
      status: 'cleared',
    },
  ]);

  await db.insert(emergencyRequests).values([
    {
      requestCode: 'EMG-SIM-301',
      emergencyType: 'hazard',
      severity: 'high',
      title: 'Leaning transformer pole reported after wind gust',
      description: 'Logged for civic safety coordination and utility isolation check. Demo record — not live dispatch.',
      location: 'Sector 2 Crossroad, Ward 5',
      ward: 'Ward 5 - Industrial Park',
      reporterName: 'Ramesh Rao',
      reporterPhone: '+1 (555) 900-4411',
      assignedUnit: 'Civic Safety Team B (Simulated)',
      status: 'acknowledged',
      responseNote: 'Utility team notified to inspect structural bracket.',
    },
    {
      requestCode: 'EMG-SIM-302',
      emergencyType: 'flood',
      severity: 'high',
      title: 'Minor underpass waterlogging alert',
      description: 'Simulated request log for drainage pump readiness tracking.',
      location: 'Northgate Underpass',
      ward: 'Ward 4 - Northgate',
      reporterName: 'Anita Sharma',
      reporterPhone: '+1 (555) 900-4412',
      assignedUnit: 'Drainage Rapid Crew (Simulated)',
      status: 'resolved',
      responseNote: 'Portable pump cleared standing water in 45 minutes.',
    },
  ]);

  const insertedSchemes = await db
    .insert(governmentSchemes)
    .values([
      {
        schemeCode: 'SCH-SOLAR-26',
        title: 'Rooftop Solar Residential Subsidy',
        departmentId: deptByCode['ELC'].id,
        category: 'Energy & Climate',
        eligibility: 'Owner-occupied residential properties within municipal limits with compliant roof load.',
        benefitSummary: 'Up to 30% capital rebate (max $2,500) on grid-tied 3kW–5kW solar installations.',
        requiredDocs: 'Property tax receipt, latest electricity bill, structural photograph.',
        deadlineDate: '2027-03-31',
        status: 'open',
      },
      {
        schemeCode: 'SCH-WATER-26',
        title: 'Rainwater Harvesting Retrofit Grant',
        departmentId: deptByCode['WTR'].id,
        category: 'Water Conservation',
        eligibility: 'Housing societies and plots over 1,200 sq ft installing recharge wells.',
        benefitSummary: '$1,200 municipal rebate plus 10% annual water tariff discount.',
        requiredDocs: 'Building plan approval, contractor quotation, ward address proof.',
        deadlineDate: '2027-06-30',
        status: 'open',
      },
      {
        schemeCode: 'SCH-HEALTH-26',
        title: 'Senior Citizen Preventive Care Pass',
        departmentId: deptByCode['HLT'].id,
        category: 'Public Health',
        eligibility: 'Residents aged 65+ registered on SmartCity360 Citizen Registry.',
        benefitSummary: 'Quarterly home checkups and subsidized diagnostic tests at civic clinics.',
        requiredDocs: 'Age verification ID, local ward residence proof.',
        deadlineDate: '2027-12-31',
        status: 'open',
      },
      {
        schemeCode: 'SCH-COMPOST-26',
        title: 'Zero-Waste Neighborhood Composting Kit',
        departmentId: deptByCode['WST'].id,
        category: 'Waste & Sustainability',
        eligibility: 'Registered resident welfare associations with 20+ households.',
        benefitSummary: 'Free aerobic composter unit plus bi-monthly horticulture training.',
        requiredDocs: 'RWA registration certificate, designated site photo.',
        deadlineDate: '2027-04-15',
        status: 'open',
      },
    ])
    .returning();

  await db.insert(schemeApplications).values([
    {
      applicationCode: 'APP-2026-401',
      schemeId: insertedSchemes[0].id,
      applicantName: 'Neha Kapoor',
      applicantEmail: 'neha.k@example.com',
      ward: 'Ward 1 - Central',
      documentSummary: 'Property tax receipt #TX-8821, Electricity bill verified.',
      status: 'under_review',
      reviewerNote: 'Roof inspection scheduled for next Tuesday.',
    },
    {
      applicationCode: 'APP-2026-402',
      schemeId: insertedSchemes[1].id,
      applicantName: 'Greenview Apartments RWA',
      applicantEmail: 'rwa@greenview.example.com',
      ward: 'Ward 6 - Greenbelt',
      documentSummary: 'Site plan & hydro-contractor quote attached.',
      status: 'approved',
      reviewerNote: 'Eligible for $1,200 rebate upon installation photo verification.',
    },
  ]);

  await db.insert(announcements).values([
    {
      title: 'Scheduled Water Valve Maintenance — Ward 1 Central Market',
      category: 'department',
      severity: 'warning',
      departmentId: deptByCode['WTR'].id,
      targetWard: 'Ward 1 - Central',
      body: 'Potable water pressure may remain reduced between 13:00 and 17:00 today while crews replace a 200mm mainline flange gasket near Central Market Gate 2.',
      publishedBy: 'Water Supply Department',
      isPinned: true,
    },
    {
      title: 'Smart LED Streetlight Phase IV Reaches 94% Completion',
      category: 'city_notice',
      severity: 'info',
      departmentId: deptByCode['ELC'].id,
      targetWard: 'Ward 3 - Civic Plaza',
      body: 'Over 1,128 energy-efficient adaptive LED luminaires are now operational across Civic Plaza, reducing municipal lighting draw by 41%.',
      publishedBy: 'Commissioner Office',
      isPinned: true,
    },
    {
      title: 'Annual Rooftop Solar Subsidy Applications Now Open',
      category: 'scheme',
      severity: 'info',
      departmentId: deptByCode['ELC'].id,
      targetWard: 'All Wards',
      body: 'Eligible homeowners may apply online through the Government Schemes portal until March 31, 2027 to receive up to 30% capital rebate.',
      publishedBy: 'Electricity & Climate Desk',
      isPinned: false,
    },
    {
      title: 'Forecasted Heavy Rain Advisory — Stormwater Precaution',
      category: 'emergency_alert',
      severity: 'critical',
      departmentId: deptByCode['DRN'].id,
      targetWard: 'All Wards',
      body: 'Moderate-to-heavy rainfall expected over the next 48 hours. Citizens are advised to avoid low-lying underpasses and report choked roadside drains immediately.',
      publishedBy: 'Emergency Coordination Office',
      isPinned: true,
    },
  ]);

  await db.insert(notifications).values([
    {
      targetRole: 'all',
      title: 'Complaint SC360-2026-1001 Escalated',
      message: 'Central Market water main rupture marked critical by Water Supply Desk.',
      type: 'critical',
      isRead: false,
    },
    {
      targetRole: 'super_admin',
      title: '2 Pending Expense Approvals',
      message: 'Infrastructure and Electrical departments submitted Q4 vendor invoices.',
      type: 'warning',
      isRead: false,
    },
    {
      targetRole: 'citizen',
      title: 'New Subsidy Window Open',
      message: 'Rooftop Solar Residential Subsidy accepts digital submissions.',
      type: 'info',
      isRead: false,
    },
  ]);

  await db.insert(departmentBudgets).values([
    {
      departmentId: deptByCode['WTR'].id,
      fiscalYear: 'FY 2026-27',
      allocatedAmount: 5200000,
      utilizedAmount: 3180000,
      committedAmount: 920000,
    },
    {
      departmentId: deptByCode['ELC'].id,
      fiscalYear: 'FY 2026-27',
      allocatedAmount: 4100000,
      utilizedAmount: 2940000,
      committedAmount: 480000,
    },
    {
      departmentId: deptByCode['RDS'].id,
      fiscalYear: 'FY 2026-27',
      allocatedAmount: 8400000,
      utilizedAmount: 5120000,
      committedAmount: 1950000,
    },
    {
      departmentId: deptByCode['WST'].id,
      fiscalYear: 'FY 2026-27',
      allocatedAmount: 3600000,
      utilizedAmount: 2410000,
      committedAmount: 510000,
    },
    {
      departmentId: deptByCode['DRN'].id,
      fiscalYear: 'FY 2026-27',
      allocatedAmount: 4500000,
      utilizedAmount: 2150000,
      committedAmount: 1120000,
    },
    {
      departmentId: deptByCode['HLT'].id,
      fiscalYear: 'FY 2026-27',
      allocatedAmount: 2900000,
      utilizedAmount: 1740000,
      committedAmount: 360000,
    },
  ]);

  await db.insert(projectExpenses).values([
    {
      departmentId: deptByCode['RDS'].id,
      projectId: insertedProjects[0].id,
      description: 'Asphalt resurfacing materials — Phase 2 stretch',
      vendor: 'MetroCivil Engineering Ltd.',
      amount: 425000,
      status: 'approved',
      requestedBy: 'Priya Menon',
      expenseDate: '2026-12-10',
    },
    {
      departmentId: deptByCode['ELC'].id,
      projectId: insertedProjects[2].id,
      description: 'Smart dimmer LED luminaire batch #4 (180 units)',
      vendor: 'LumenGrid Systems',
      amount: 148000,
      status: 'pending',
      requestedBy: 'Eng. Marcus Vance',
      expenseDate: '2026-12-21',
    },
    {
      departmentId: deptByCode['DRN'].id,
      projectId: insertedProjects[1].id,
      description: 'Precast stormwater culvert box segments',
      vendor: 'HydroCore Civic Contractors',
      amount: 212000,
      status: 'pending',
      requestedBy: 'Samuel Torres',
      expenseDate: '2026-12-22',
    },
  ]);

  await db.insert(citizenFeedbacks).values([
    {
      departmentId: deptByCode['WST'].id,
      complaintId: insertedComplaints[3].id,
      citizenName: 'Omar Farooq',
      rating: 5,
      category: 'Waste Management',
      comment: 'Backup collection crew arrived quickly after my missed pickup report. Segregation tracking is a welcome improvement.',
    },
    {
      departmentId: deptByCode['HLT'].id,
      complaintId: insertedComplaints[5].id,
      citizenName: 'Vikram Patel',
      rating: 4,
      category: 'Public Health',
      comment: 'Fogging team covered the east walking track thoroughly the same week the request was verified.',
    },
    {
      departmentId: deptByCode['RDS'].id,
      citizenName: 'Meera Krishnan',
      rating: 4,
      category: 'Roads & Traffic',
      comment: 'Recalibrating the Harbor Junction signal cut evening delays noticeably during weekday rush hour.',
    },
  ]);

  await db.insert(auditLogs).values([
    {
      actorEmail: 'system@smartcity360.gov',
      actorRole: 'super_admin',
      action: 'INITIALIZE_CATALOG',
      module: 'Platform',
      entityRef: 'SEED-V1',
      details: 'Initialized 9 municipal departments, complaint workflow categories, schemes, and baseline operational records.',
    },
    {
      actorEmail: 'water@smartcity360.gov',
      actorRole: 'dept_officer',
      action: 'ESCALATE_COMPLAINT',
      module: 'Complaints',
      entityRef: 'SC360-2026-1001',
      details: 'Escalated Central Market water main rupture to critical priority.',
    },
  ]);

  // Ensure default reference exists cleanly
  const check = await db.select().from(departments).where(eq(departments.code, 'WTR')).limit(1);
  if (check.length === 0) {
    throw new Error('Seed verification failed.');
  }
}
