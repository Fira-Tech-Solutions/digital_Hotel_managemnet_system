require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const envHotelName = process.env.SEED_HOTEL_NAME;
  const hotelName =
    envHotelName && envHotelName.trim().toLowerCase() !== 'adama hotel'
      ? envHotelName.trim()
      : 'Dembel View International Hotel';
  const ownerEmail = process.env.SEED_OWNER_EMAIL || 'admin@adama-hotel.com';
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || 'Admin123!';

  const defaultOperatingHours = JSON.stringify([
    { day: 'Monday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
    { day: 'Tuesday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
    { day: 'Wednesday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
    { day: 'Thursday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
    { day: 'Friday', openTime: '06:30', closeTime: '23:30', kitchenCutoff: '23:00', isOpen: true },
    { day: 'Saturday', openTime: '06:30', closeTime: '23:30', kitchenCutoff: '23:00', isOpen: true },
    { day: 'Sunday', openTime: '07:00', closeTime: '22:30', kitchenCutoff: '22:00', isOpen: true },
  ]);

  const dembelHotelData = {
    name: hotelName,
    slug: 'dembel-view-international-hotel',
    description:
      'Modern comfort and seamless event hosting at Wenji Mazoria, Kebele 09, Adama (~1.5 km from Galma Abba Gadaa). Dembel View International Hotel features 55 balcony rooms & suites, a dedicated conference room & full-package event hosting, on-site restaurant, bar & lounge, and 24-hour business & guest essentials.',
    contactEmail: 'dembelviewinthotel@gmail.com',
    contactPhone: '+251 93 030 3712 / +251 22 111 0505',
    address: 'Wenji Mazoria, Kebele 09, Adama, Oromia, Ethiopia',
    operatingHours: defaultOperatingHours,
    languages: ['en', 'am', 'om'],
    defaultCancellationPolicy:
      'Check-in: 14:00 | Check-out: 11:00 | 24-Hour Front Desk | Minimum check-in age: 18+. Free cancellation up to 48 hours prior to check-in (14:00 EAT). Late cancellations or no-shows incur a 1-night room charge plus 10% service charge and applicable 15% VAT.',
  };

  console.log('='.repeat(60));
  console.log(`  Seeding database for: ${hotelName}`);
  console.log('='.repeat(60));

  // ─────────────────────────────────────────────
  // 1. Hotel + Theme
  // ─────────────────────────────────────────────
  let hotel = (await prisma.hotel.findFirst({
    where: { OR: [{ name: hotelName }, { slug: dembelHotelData.slug }] },
  })) || (await prisma.hotel.findFirst());

  if (!hotel) {
    hotel = await prisma.hotel.create({
      data: {
        ...dembelHotelData,
        theme: {
          create: {
            templateId: 'classic-grid',
            primaryColor: '#162436',
            secondaryColor: '#C26D1F',
            backgroundColor: '#F4F6F9',
            fontFamily: 'Plus Jakarta Sans',
          },
        },
      },
    });
    console.log(`  [+] Hotel created: ${hotel.name} (${hotel.id})`);
  } else {
    hotel = await prisma.hotel.update({
      where: { id: hotel.id },
      data: dembelHotelData,
    });
    await prisma.hotelTheme.upsert({
      where: { hotelId: hotel.id },
      update: {
        primaryColor: '#162436',
        secondaryColor: '#C26D1F',
        backgroundColor: '#F4F6F9',
        fontFamily: 'Plus Jakarta Sans',
      },
      create: {
        hotelId: hotel.id,
        templateId: 'classic-grid',
        primaryColor: '#162436',
        secondaryColor: '#C26D1F',
        backgroundColor: '#F4F6F9',
        fontFamily: 'Plus Jakarta Sans',
      },
    });
    console.log(`  [~] Hotel updated to Dembel View International Hotel: ${hotel.name} (${hotel.id})`);
  }

  // ─────────────────────────────────────────────
  // 2. Departments
  // ─────────────────────────────────────────────
  const departmentDefs = [
    { name: 'Front Office', code: 'FRONT_OFFICE', description: '24-hour front desk, check-in/out, free private parking & luggage storage' },
    { name: 'Housekeeping', code: 'HOUSEKEEPING', description: 'Daily room housekeeping, balcony & public corridor upkeep' },
    { name: 'Food & Beverage', code: 'FOOD_AND_BEVERAGE', description: 'Restaurant, bar & lounge, breakfast & full-package event catering' },
    { name: 'Restaurant', code: 'RESTAURANT', description: 'Ethiopian breakfast, international cuisine & room service' },
    { name: 'Bar & Lounge', code: 'BAR', description: 'Evening bar & lounge, Ethiopian coffee & beverages' },
    { name: 'Kitchen', code: 'KITCHEN', description: 'Ethiopian & international culinary preparation and catering' },
    { name: 'Maintenance', code: 'MAINTENANCE', description: 'Facility repairs, elevator & conference AV upkeep' },
    { name: 'Security', code: 'SECURITY', description: '24-hour property security, private on-site parking & access control' },
    { name: 'Laundry', code: 'LAUNDRY', description: 'Guest laundry service, garment pressing, dry cleaning' },
    { name: 'Events & Conferences', code: 'EVENTS', description: 'Dedicated meeting & conference room hosting daily workshops, seminars, and full-package event & catering deliveries' },
    { name: 'Finance & Admin', code: 'FINANCE_ADMIN', description: 'Finance, accounting, HR, and administration' },
    { name: 'Management', code: 'MANAGEMENT', description: 'Hotel administration, finance, HR & business center oversight' },
  ];

  const departments = {};
  for (const def of departmentDefs) {
    let dept = await prisma.department.findFirst({
      where: { hotelId: hotel.id, code: def.code },
    });
    if (!dept) {
      dept = await prisma.department.create({
        data: { hotelId: hotel.id, ...def },
      });
      console.log(`  [+] Department created: ${dept.name}`);
    } else {
      dept = await prisma.department.update({
        where: { id: dept.id },
        data: { name: def.name, description: def.description },
      });
    }
    departments[def.code] = dept;
  }

  // ─────────────────────────────────────────────
  // 3. Roles (RBAC)
  // ─────────────────────────────────────────────
  const roleDefs = [
    { name: 'SYSTEM_ADMIN', description: 'Full system access. Can manage all resources, settings, and users.', isSystem: true },
    { name: 'GENERAL_MANAGER', description: 'Hotel-wide management. Access to reports, staff, bookings, and settings.', isSystem: true },
    { name: 'FRONT_OFFICE_MANAGER', description: 'Manages front desk operations, bookings, and guest services.', isSystem: false },
    { name: 'RECEPTIONIST', description: 'Handles check-in, check-out, reservations, and guest inquiries.', isSystem: false },
    { name: 'HOUSEKEEPING_MANAGER', description: 'Oversees housekeeping staff, room status, and cleaning schedules.', isSystem: false },
    { name: 'FB_MANAGER', description: 'Food & Beverage manager. Controls menu, kitchen, bar, and restaurant operations.', isSystem: false },
    { name: 'EXECUTIVE_CHEF', description: 'Head chef with full kitchen and menu management access.', isSystem: false },
    { name: 'KITCHEN_SUPERVISOR', description: 'Supervises kitchen stations, order flow, and prep work.', isSystem: false },
    { name: 'FINANCE_MANAGER', description: 'Manages payments, invoices, financial reports, payroll, and accounting.', isSystem: false },
    { name: 'HR_MANAGER', description: 'Manages Ethiopian HRM directory, shifts, attendance, leaves, and payroll drafts.', isSystem: false },
    { name: 'DEPARTMENT_HEAD', description: 'Department supervisor with shift roster, attendance approval, and leave review access.', isSystem: false },
    { name: 'EVENTS_MANAGER', description: 'Manages conference room bookings, seminars, and full-package event catering deliveries.', isSystem: false },
    { name: 'GUEST', description: 'Guest-level access for ordering, service requests, and viewing the menu.', isSystem: false },
  ];

  const roles = {};
  for (const def of roleDefs) {
    let role = await prisma.role.findFirst({ where: { name: def.name } });
    if (!role) {
      role = await prisma.role.create({ data: def });
      console.log(`  [+] Role created: ${role.name}`);
    }
    roles[def.name] = role;
  }

  // ─────────────────────────────────────────────
  // 4. Permissions
  // ─────────────────────────────────────────────
  const resourceActions = {
    rooms:              ['read', 'create', 'update', 'delete'],
    bookings:           ['read', 'create', 'update', 'delete', 'check_in', 'check_out'],
    guests:             ['read', 'create', 'update', 'delete'],
    orders:             ['read', 'create', 'update', 'delete', 'cancel'],
    menu:               ['read', 'create', 'update', 'delete'],
    departments:        ['read', 'create', 'update', 'delete'],
    stations:           ['read', 'create', 'update', 'delete'],
    devices:            ['read', 'create', 'update', 'delete'],
    service_requests:   ['read', 'create', 'update', 'delete', 'assign', 'complete'],
    payments:           ['read', 'create', 'update', 'delete', 'refund'],
    reports:            ['read', 'export'],
    users:              ['read', 'create', 'update', 'delete'],
    roles:              ['read', 'create', 'update', 'delete', 'assign'],
    settings:           ['read', 'update'],
    audit_logs:         ['read'],
    hr:                 ['read', 'create', 'update', 'delete', 'approve'],
    payroll:            ['read', 'create', 'update', 'finalize', 'export'],
  };

  const permissions = {};
  const allPermissionData = [];
  for (const [resource, actions] of Object.entries(resourceActions)) {
    for (const action of actions) {
      const key = `${resource}.${action}`;
      const desc = `${action.charAt(0).toUpperCase() + action.slice(1).replace(/_/g, ' ')} ${resource.replace(/_/g, ' ')}`;
      allPermissionData.push({ resource, action, description: desc });
    }
  }

  // Use createMany with skipDuplicates for permissions
  await prisma.permission.createMany({ data: allPermissionData, skipDuplicates: true });
  console.log(`  [+] Permissions ensured: ${allPermissionData.length} resource/action combos`);

  // Fetch all permissions into a map
  const allPerms = await prisma.permission.findMany();
  for (const p of allPerms) {
    permissions[`${p.resource}.${p.action}`] = p;
  }

  // ─────────────────────────────────────────────
  // 5. RolePermission assignments
  // ─────────────────────────────────────────────
  const rolePermissionMap = {
    SYSTEM_ADMIN: Object.keys(permissions),
    GENERAL_MANAGER: [
      'rooms.read', 'rooms.update',
      'bookings.read', 'bookings.create', 'bookings.update', 'bookings.check_in', 'bookings.check_out',
      'guests.read', 'guests.create', 'guests.update',
      'orders.read', 'orders.update', 'orders.cancel',
      'menu.read', 'menu.create', 'menu.update',
      'departments.read',
      'stations.read',
      'devices.read',
      'service_requests.read', 'service_requests.assign', 'service_requests.complete',
      'payments.read', 'payments.create',
      'reports.read', 'reports.export',
      'users.read', 'users.create', 'users.update',
      'roles.read', 'roles.assign',
      'settings.read', 'settings.update',
      'audit_logs.read',
      'hr.read', 'hr.create', 'hr.update', 'hr.delete', 'hr.approve',
      'payroll.read', 'payroll.create', 'payroll.update', 'payroll.finalize', 'payroll.export',
    ],
    FRONT_OFFICE_MANAGER: [
      'rooms.read', 'rooms.update',
      'bookings.read', 'bookings.create', 'bookings.update', 'bookings.check_in', 'bookings.check_out',
      'guests.read', 'guests.create', 'guests.update',
      'orders.read', 'orders.update',
      'menu.read',
      'departments.read',
      'service_requests.read', 'service_requests.assign', 'service_requests.complete',
      'payments.read', 'payments.create',
      'reports.read',
      'users.read',
      'settings.read',
    ],
    RECEPTIONIST: [
      'rooms.read',
      'bookings.read', 'bookings.create', 'bookings.update', 'bookings.check_in', 'bookings.check_out',
      'guests.read', 'guests.create', 'guests.update',
      'orders.read',
      'menu.read',
      'service_requests.read', 'service_requests.create',
      'payments.read', 'payments.create',
      'users.read',
    ],
    HOUSEKEEPING_MANAGER: [
      'rooms.read', 'rooms.update',
      'bookings.read',
      'service_requests.read', 'service_requests.assign', 'service_requests.complete',
      'departments.read',
      'stations.read',
      'reports.read',
      'users.read',
    ],
    FB_MANAGER: [
      'rooms.read',
      'orders.read', 'orders.update', 'orders.cancel',
      'menu.read', 'menu.create', 'menu.update', 'menu.delete',
      'departments.read',
      'stations.read', 'stations.update',
      'devices.read',
      'service_requests.read', 'service_requests.assign',
      'payments.read',
      'reports.read', 'reports.export',
      'users.read',
    ],
    EXECUTIVE_CHEF: [
      'rooms.read',
      'orders.read', 'orders.update',
      'menu.read', 'menu.create', 'menu.update',
      'departments.read',
      'stations.read', 'stations.update',
      'devices.read',
      'service_requests.read', 'service_requests.complete',
    ],
    KITCHEN_SUPERVISOR: [
      'orders.read', 'orders.update',
      'menu.read',
      'stations.read',
      'devices.read',
      'service_requests.read',
    ],
    FINANCE_MANAGER: [
      'bookings.read',
      'orders.read',
      'guests.read',
      'payments.read', 'payments.create', 'payments.update', 'payments.refund',
      'reports.read', 'reports.export',
      'audit_logs.read',
      'users.read',
      'hr.read',
      'payroll.read', 'payroll.create', 'payroll.update', 'payroll.finalize', 'payroll.export',
    ],
    HR_MANAGER: [
      'departments.read',
      'users.read', 'users.create', 'users.update',
      'roles.read',
      'hr.read', 'hr.create', 'hr.update', 'hr.delete', 'hr.approve',
      'payroll.read', 'payroll.create', 'payroll.update', 'payroll.export',
      'reports.read',
      'audit_logs.read',
    ],
    DEPARTMENT_HEAD: [
      'rooms.read',
      'departments.read',
      'hr.read', 'hr.update', 'hr.approve',
      'users.read',
    ],
    EVENTS_MANAGER: [
      'guests.read',
      'service_requests.read', 'service_requests.assign', 'service_requests.complete',
      'departments.read',
      'stations.read', 'stations.update',
      'devices.read',
      'reports.read',
      'users.read',
    ],
    GUEST: [
      'menu.read',
      'orders.read', 'orders.create',
      'service_requests.read', 'service_requests.create',
      'rooms.read',
    ],
  };

  let rpCount = 0;
  for (const [roleName, permKeys] of Object.entries(rolePermissionMap)) {
    const role = roles[roleName];
    if (!role) continue;

    for (const key of permKeys) {
      const perm = permissions[key];
      if (!perm) continue;
      try {
        await prisma.rolePermission.create({
          data: { roleId: role.id, permissionId: perm.id },
        });
        rpCount++;
      } catch (e) {
        // skip duplicate
      }
    }
  }
  console.log(`  [+] Role-Permission assignments created: ${rpCount}`);

  // ─────────────────────────────────────────────
  // 6. Staff + StaffRoleAssignment
  // ─────────────────────────────────────────────
  const staffDefs = [
    {
      name: 'Hotel Owner',
      email: ownerEmail,
      password: ownerPassword,
      staffRole: 'OWNER',
      rbacRole: 'SYSTEM_ADMIN',
      phone: '+251-91-100-0001',
    },
    {
      name: 'Abebe Kebede',
      email: 'manager@adama-hotel.com',
      password: 'Manager123!',
      staffRole: 'MANAGER',
      rbacRole: 'GENERAL_MANAGER',
      phone: '+251-91-100-0002',
    },
    {
      name: 'Fatima Hassan',
      email: 'frontdesk@adama-hotel.com',
      password: 'Front123!',
      staffRole: 'WAITER',
      rbacRole: 'RECEPTIONIST',
      phone: '+251-91-100-0003',
    },
    {
      name: 'Dawit Tesfaye',
      email: 'chef@adama-hotel.com',
      password: 'Chef123!',
      staffRole: 'KITCHEN',
      rbacRole: 'EXECUTIVE_CHEF',
      phone: '+251-91-100-0004',
    },
    {
      name: 'Hiwot Mengistu',
      email: 'housekeeping@adama-hotel.com',
      password: 'House123!',
      staffRole: 'WAITER',
      rbacRole: 'HOUSEKEEPING_MANAGER',
      phone: '+251-91-100-0005',
    },
    {
      name: 'Yonas Alemayehu',
      email: 'waiter@adama-hotel.com',
      password: 'Wait123!',
      staffRole: 'WAITER',
      rbacRole: 'KITCHEN_SUPERVISOR',
      phone: '+251-91-100-0006',
    },
  ];

  const staffMembers = {};
  for (const def of staffDefs) {
    let staff = await prisma.staff.findFirst({ where: { email: def.email } });
    if (!staff) {
      const passwordHash = await bcrypt.hash(def.password, 10);
      staff = await prisma.staff.create({
        data: {
          hotelId: hotel.id,
          name: def.name,
          email: def.email,
          passwordHash,
          role: def.staffRole,
          phone: def.phone,
        },
      });
      console.log(`  [+] Staff created: ${staff.name} (${staff.email})`);
    } else {
      console.log(`  [=] Staff already exists: ${staff.name} (${staff.email})`);
    }
    staffMembers[def.email] = staff;

    // Update legacy role if wrong (Fatima/Hiwot should not be MANAGER)
    if (staff.role !== def.staffRole) {
      await prisma.staff.update({ where: { id: staff.id }, data: { role: def.staffRole } });
      console.log(`  [~] Updated legacy role: ${staff.name} ${staff.role} -> ${def.staffRole}`);
    }

    // Assign RBAC role (skip if already assigned)
    const rbacRole = roles[def.rbacRole];
    if (rbacRole) {
      try {
        await prisma.staffRoleAssignment.create({
          data: { staffId: staff.id, roleId: rbacRole.id },
        });
      } catch (e) {
        // skip duplicate
      }
    }
  }

  // ─────────────────────────────────────────────
  // 7. Service Stations
  // ─────────────────────────────────────────────
  const stationDefs = [
    { name: 'Front Desk (24h)', code: 'FRONTDESK-01', departmentCode: 'FRONT_OFFICE', status: 'ONLINE', deviceIdentifier: 'iPad-FrontDesk-01' },
    { name: 'Main Kitchen', code: 'KITCHEN-01', departmentCode: 'KITCHEN', status: 'ONLINE', deviceIdentifier: 'Tablet-Kitchen-01' },
    { name: 'Bar & Lounge', code: 'BAR-01', departmentCode: 'BAR', status: 'ONLINE', deviceIdentifier: 'Tablet-Bar-01' },
    { name: 'Restaurant Floor', code: 'RESTAURANT-01', departmentCode: 'RESTAURANT', status: 'ONLINE', deviceIdentifier: 'Tablet-Restaurant-01' },
    { name: 'Housekeeping Hub', code: 'HOUSEKEEPING-01', departmentCode: 'HOUSEKEEPING', status: 'ONLINE', deviceIdentifier: 'Phone-HK-01' },
    { name: 'Conference & Events Desk', code: 'EVENTS-01', departmentCode: 'EVENTS', status: 'ONLINE', deviceIdentifier: 'iPad-Events-01' },
  ];

  const stations = {};
  for (const def of stationDefs) {
    let station = await prisma.serviceStation.findFirst({
      where: { hotelId: hotel.id, code: def.code },
    });
    if (!station) {
      const dept = departments[def.departmentCode];
      station = await prisma.serviceStation.create({
        data: {
          hotelId: hotel.id,
          departmentId: dept.id,
          name: def.name,
          code: def.code,
          status: def.status,
          deviceIdentifier: def.deviceIdentifier,
          isActive: true,
        },
      });
      console.log(`  [+] Station created: ${station.name} (${station.code})`);
    } else {
      station = await prisma.serviceStation.update({
        where: { id: station.id },
        data: { name: def.name },
      });
    }
    stations[def.code] = station;
  }

  // ─────────────────────────────────────────────
  // 8. Room Types (Dembel View 55-Room Tiers)
  // ─────────────────────────────────────────────
  const legacyRoomTypeNames = [
    'Deluxe Room',
    'Junior Suite',
    'Presidential Suite',
    'Standard Single/Double Room',
    'Deluxe Mountain-View Room',
    'Executive Suite',
  ];
  await prisma.roomType.updateMany({
    where: { hotelId: hotel.id, name: { in: legacyRoomTypeNames } },
    data: { isActive: false },
  });

  const roomTypeDefs = [
    {
      name: 'Standard Single Room',
      description:
        'Clean, quiet single room designed for business travelers and workshop delegates, featuring a dedicated work desk, flat-screen satellite TV, high-speed Wi-Fi, en-suite bathroom, and daily housekeeping.',
      basePrice: 1800.0,
      usdBasePrice: 25.0,
      maxCapacity: 1,
      bedType: 'Single / Queen',
      sizeSqm: 22,
      amenities: [
        'wifi',
        'satellite_tv',
        'work_desk',
        'ensuite_bathroom',
        'daily_housekeeping',
        'hot_shower',
      ],
      images: [
        'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80',
        'https://images.unsplash.com/photo-1590490360182-c33d7f9d02f3?w=1200&q=80',
      ],
      sortOrder: 0,
    },
    {
      name: 'Standard Double Room with Balcony',
      description:
        'Bright double room opening onto a private balcony overlooking Adama, furnished with a comfortable seating area, dedicated work desk, flat-screen satellite TV, high-speed Wi-Fi, and daily housekeeping.',
      basePrice: 2400.0,
      usdBasePrice: 35.0,
      maxCapacity: 2,
      bedType: 'Double / Queen',
      sizeSqm: 30,
      amenities: [
        'private_balcony',
        'city_view',
        'seating_area',
        'work_desk',
        'wifi',
        'satellite_tv',
        'daily_housekeeping',
        'hot_shower',
      ],
      images: [
        'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80',
        'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200&q=80',
      ],
      sortOrder: 1,
    },
    {
      name: 'Deluxe Double Room with Mini-Bar',
      description:
        'Spacious corner accommodation featuring a private balcony, in-room mini-bar, dedicated seating lounge, hair dryer, work desk, flat-screen satellite TV, high-speed Wi-Fi, and 24-hour room service.',
      basePrice: 3200.0,
      usdBasePrice: 45.0,
      maxCapacity: 3,
      bedType: 'King',
      sizeSqm: 40,
      amenities: [
        'private_balcony',
        'minibar',
        'seating_area',
        'hair_dryer',
        'work_desk',
        'wifi',
        'satellite_tv',
        'daily_housekeeping',
        'safe',
      ],
      images: [
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80',
        'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80',
      ],
      sortOrder: 2,
    },
  ];

  const roomTypes = {};
  for (const def of roomTypeDefs) {
    let rt = await prisma.roomType.findFirst({
      where: { hotelId: hotel.id, name: def.name },
    });
    if (!rt) {
      rt = await prisma.roomType.create({
        data: { hotelId: hotel.id, isActive: true, ...def },
      });
      console.log(`  [+] Room Type created: ${rt.name} (ETB ${rt.basePrice} / $${rt.usdBasePrice})`);
    } else {
      rt = await prisma.roomType.update({
        where: { id: rt.id },
        data: { ...def, isActive: true },
      });
      console.log(`  [~] Room Type updated: ${rt.name} (ETB ${rt.basePrice} / $${rt.usdBasePrice})`);
    }
    roomTypes[def.name] = rt;
  }

  // ─────────────────────────────────────────────
  // 9. Rooms (Exact 55-Room Inventory)
  //    25 Standard Single Room (101–112, 201–213)
  //    20 Standard Double Room with Balcony (301–310, 401–410)
  //    10 Deluxe Double Room with Mini-Bar (501–510)
  // ─────────────────────────────────────────────
  const roomDefs = [];
  for (let i = 1; i <= 12; i++) {
    const num = `1${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 1,
      typeName: 'Standard Single Room',
      status: i === 3 ? 'OCCUPIED' : 'READY',
    });
  }
  for (let i = 1; i <= 13; i++) {
    const num = `2${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 2,
      typeName: 'Standard Single Room',
      status: i === 2 ? 'DIRTY' : 'READY',
    });
  }
  for (let i = 1; i <= 10; i++) {
    const num = `3${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 3,
      typeName: 'Standard Double Room with Balcony',
      status: i === 4 ? 'OCCUPIED' : 'READY',
    });
  }
  for (let i = 1; i <= 10; i++) {
    const num = `4${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 4,
      typeName: 'Standard Double Room with Balcony',
      status: 'READY',
    });
  }
  for (let i = 1; i <= 10; i++) {
    const num = `5${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 5,
      typeName: 'Deluxe Double Room with Mini-Bar',
      status: 'READY',
    });
  }

  // Deactivate any rooms outside the 55-room inventory
  await prisma.room.updateMany({
    where: { hotelId: hotel.id, number: { notIn: roomDefs.map((r) => r.number) } },
    data: { isActive: false },
  });

  for (const def of roomDefs) {
    const targetTypeId = roomTypes[def.typeName].id;
    const existing = await prisma.room.findFirst({
      where: { hotelId: hotel.id, number: def.number },
    });
    if (!existing) {
      await prisma.room.create({
        data: {
          hotelId: hotel.id,
          roomTypeId: targetTypeId,
          number: def.number,
          floor: def.floor,
          status: def.status,
          isActive: true,
        },
      });
    } else {
      await prisma.room.update({
        where: { id: existing.id },
        data: {
          roomTypeId: targetTypeId,
          floor: def.floor,
          isActive: true,
        },
      });
    }
  }
  console.log(`  [+] Rooms ensured: ${roomDefs.length} total (25 Standard Single, 20 Standard Double w/ Balcony, 10 Deluxe Double w/ Mini-Bar)`);

  // ─────────────────────────────────────────────
  // 10. Verified Locations (55 Rooms + Dining + Conference & Events + Business Center)
  // ─────────────────────────────────────────────
  await prisma.location.updateMany({
    where: { hotelId: hotel.id, OR: [{ type: 'POOL' }, { type: 'SPA' }, { name: 'Pool Area' }] },
    data: { isActive: false, status: 'inactive' },
  });

  const locationDefs = [
    ...roomDefs.map((r) => ({
      name: `Room ${r.number}`,
      type: 'ROOM',
      floor: r.floor,
      roomNumber: r.number,
      capacity: r.typeName === 'Standard Single Room' ? 1 : r.typeName === 'Deluxe Double Room with Mini-Bar' ? 3 : 2,
      area: `Floor ${r.floor}`,
    })),
    { name: 'Restaurant Table 1', type: 'RESTAURANT_TABLE', area: 'Main Restaurant', floor: 1, capacity: 4 },
    { name: 'Restaurant Table 2', type: 'RESTAURANT_TABLE', area: 'Main Restaurant', floor: 1, capacity: 4 },
    { name: 'Restaurant Table 3', type: 'RESTAURANT_TABLE', area: 'Main Restaurant', floor: 1, capacity: 2 },
    { name: 'Restaurant Table 4', type: 'RESTAURANT_TABLE', area: 'Main Restaurant', floor: 1, capacity: 6 },
    { name: 'Restaurant Table 5', type: 'RESTAURANT_TABLE', area: 'Main Restaurant', floor: 1, capacity: 8 },
    { name: 'Bar & Lounge Table 1', type: 'BAR_TABLE', area: 'Bar & Lounge', floor: 1, capacity: 2 },
    { name: 'Bar & Lounge Table 2', type: 'BAR_TABLE', area: 'Bar & Lounge', floor: 1, capacity: 2 },
    { name: 'Bar & Lounge Table 3', type: 'BAR_TABLE', area: 'Bar & Lounge', floor: 1, capacity: 4 },
    { name: 'Dembel View Conference Hall', type: 'CONFERENCE_HALL', area: 'Conference Wing', floor: 2, capacity: 180 },
    { name: 'Wenji Seminar & Workshop Room', type: 'CONFERENCE_HALL', area: 'Conference Wing', floor: 2, capacity: 60 },
    { name: 'Adama Banquet & Event Hall', type: 'EVENT_AREA', area: 'Events Wing', floor: 1, capacity: 250 },
    { name: 'Business Center & Lounge', type: 'LOBBY', area: 'Ground Floor', floor: 1, capacity: 20 },
    { name: 'Main Lobby', type: 'LOBBY', area: '24-Hour Front Desk', floor: 1, capacity: 40 },
  ];

  const locationCount = { ROOM: 0, TABLE: 0, OTHER: 0 };
  for (const def of locationDefs) {
    const existing = await prisma.location.findFirst({
      where: { hotelId: hotel.id, name: def.name },
    });
    if (!existing) {
      const qrToken = require('crypto').randomBytes(16).toString('hex');
      await prisma.location.create({
        data: {
          hotelId: hotel.id,
          name: def.name,
          type: def.type,
          area: def.area || null,
          floor: def.floor || null,
          roomNumber: def.roomNumber || null,
          capacity: def.capacity || null,
          status: 'active',
          qrToken,
          isActive: true,
        },
      });
      if (def.type === 'ROOM') locationCount.ROOM++;
      else if (def.type.includes('TABLE')) locationCount.TABLE++;
      else locationCount.OTHER++;
    }
  }
  console.log(`  [+] Locations ensured: ${locationDefs.length} total (${locationCount.ROOM} new rooms, ${locationCount.TABLE} new tables, ${locationCount.OTHER} new other)`);

  // ─────────────────────────────────────────────
  // 11. Guests
  // ─────────────────────────────────────────────
  const guestDefs = [
    {
      firstName: 'Alem',
      lastName: 'Berhanu',
      email: 'alem.berhanu@email.com',
      phone: '+251-91-200-0001',
      gender: 'FEMALE',
      nationality: 'Ethiopian',
      isVip: true,
    },
    {
      firstName: 'Tadesse',
      lastName: 'Girma',
      email: 'tadesse.girma@email.com',
      phone: '+251-92-300-0002',
      gender: 'MALE',
      nationality: 'Ethiopian',
      isVip: false,
    },
    {
      firstName: 'Selam',
      lastName: 'Haile',
      email: 'selam.haile@email.com',
      phone: '+251-93-400-0003',
      gender: 'FEMALE',
      nationality: 'Ethiopian',
      isVip: false,
    },
  ];

  for (const def of guestDefs) {
    let guest = await prisma.guest.findFirst({
      where: { hotelId: hotel.id, email: def.email },
    });
    if (!guest) {
      guest = await prisma.guest.create({
        data: {
          hotelId: hotel.id,
          firstName: def.firstName,
          lastName: def.lastName,
          email: def.email,
          phone: def.phone,
          gender: def.gender,
          nationality: def.nationality,
          isVip: def.isVip,
        },
      });
      console.log(`  [+] Guest created: ${guest.firstName} ${guest.lastName}`);
    }
  }

  // ─────────────────────────────────────────────
  // 12. Menu Categories & Items (Ethiopian Breakfast, Lunch/Dinner, Coffee/Tea & Lounge Beverages in ETB)
  // ─────────────────────────────────────────────
  const categoryDefs = [
    { name: 'Breakfast', sortOrder: 0 },
    { name: 'Starters', sortOrder: 1 },
    { name: 'Mains', sortOrder: 2 },
    { name: 'Coffee, Tea & Desserts', sortOrder: 3 },
    { name: 'Lounge Beverages', sortOrder: 4 },
  ];

  const categories = {};
  for (const def of categoryDefs) {
    let cat = await prisma.category.findFirst({
      where: { hotelId: hotel.id, name: def.name },
    });
    if (!cat) {
      cat = await prisma.category.create({
        data: { hotelId: hotel.id, ...def },
      });
      console.log(`  [+] Menu Category created: ${cat.name}`);
    } else {
      cat = await prisma.category.update({
        where: { id: cat.id },
        data: { sortOrder: def.sortOrder },
      });
    }
    categories[def.name] = cat;
  }

  const kitchenDept = departments['KITCHEN'];
  const barDept = departments['BAR'];

  const upsertMenuItem = async (categoryName, item) => {
    const categoryId = categories[categoryName].id;
    const existing = await prisma.menuItem.findFirst({
      where: { categoryId, name: item.name },
    });
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          categoryId,
          name: item.name,
          description: item.description,
          price: item.price,
          isAvailable: true,
          isChefSpecial: item.isChefSpecial || false,
          dietaryTags: item.dietaryTags || [],
          sortOrder: item.sortOrder,
          departmentId: item.departmentId,
          customizationGroups: item.customizationGroups || undefined,
        },
      });
      console.log(`  [+] Menu Item: ${item.name} (ETB ${item.price})`);
    } else if (Number(existing.price) < 50) {
      await prisma.menuItem.update({
        where: { id: existing.id },
        data: { price: item.price, description: item.description },
      });
    }
  };

  // --- Ethiopian & Continental Breakfast ---
  const breakfastData = [
    {
      name: 'Chechebsa with Spiced Butter & Honey',
      description: 'Warm pan-toasted flatbread tossed in berbere and niter kibbeh, drizzled with highland honey.',
      price: 280.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 0,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Ful Medames Special',
      description: 'Slow-simmered fava beans garnished with fresh tomatoes, onions, chili, olive oil, and warm bread.',
      price: 260.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 1,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Injera Firfir',
      description: 'Shredded teff injera simmered in rich berbere sauce with spiced butter and fresh green chili.',
      price: 320.0,
      dietaryTags: ['SPICY'],
      sortOrder: 2,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Dembel View Continental Breakfast',
      description: 'Two farm-fresh eggs to order, grilled tomato, toasted bread, seasonal Adama fruit platter, and Ethiopian coffee.',
      price: 420.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 3,
      departmentId: kitchenDept.id,
    },
  ];
  for (const item of breakfastData) await upsertMenuItem('Breakfast', item);

  // --- Starters ---
  const startersData = [
    {
      name: 'Sambusa Trio',
      description: 'Crisp golden pastry parcels filled with spiced lentils, served with fresh herb chutney.',
      price: 250.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 0,
      departmentId: kitchenDept.id,
      customizationGroups: {
        create: [
          {
            name: 'Filling',
            isRequired: false,
            allowMultiple: true,
            options: {
              create: [
                { label: 'Lentil (default)', priceDelta: 0 },
                { label: 'Beef', priceDelta: 60 },
                { label: 'Chicken', priceDelta: 60 },
              ],
            },
          },
        ],
      },
    },
    {
      name: 'Kitfo Bites',
      description: 'Spiced Ethiopian minced beef with mitmita & ayib cheese on toasted injera crisps.',
      price: 420.0,
      dietaryTags: ['SPICY'],
      sortOrder: 1,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Gomen & Ayib Starter',
      description: 'Collard greens sautéed with garlic and ginger, paired with fresh cottage cheese and warm injera.',
      price: 240.0,
      dietaryTags: ['VEGETARIAN', 'GLUTEN_FREE'],
      sortOrder: 2,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Dembel Club Sandwich & Fries',
      description: 'Triple-decker grilled chicken, egg, crisp lettuce, and tomato on toasted bread with spiced fries.',
      price: 490.0,
      dietaryTags: [],
      sortOrder: 3,
      departmentId: kitchenDept.id,
    },
  ];
  for (const item of startersData) await upsertMenuItem('Starters', item);

  // --- Lunch & Dinner (Mains) ---
  const mainsData = [
    {
      name: 'Doro Wat',
      description: 'Slow-simmered Ethiopian chicken stew in rich berbere sauce with teff injera and boiled egg.',
      price: 650.0,
      isChefSpecial: true,
      dietaryTags: ['SPICY'],
      sortOrder: 0,
      departmentId: kitchenDept.id,
      customizationGroups: {
        create: [
          {
            name: 'Spice Level',
            isRequired: true,
            allowMultiple: false,
            options: {
              create: [
                { label: 'Mild', priceDelta: 0 },
                { label: 'Medium', priceDelta: 0 },
                { label: 'Hot', priceDelta: 0 },
              ],
            },
          },
        ],
      },
    },
    {
      name: 'Adama Special Beef Tibs',
      description: 'Sautéed prime beef cubes with rosemary, green chili, and caramelized onions, served with injera.',
      price: 720.0,
      isChefSpecial: true,
      dietaryTags: ['SPICY'],
      sortOrder: 1,
      departmentId: kitchenDept.id,
      customizationGroups: {
        create: [
          {
            name: 'Meat Cut',
            isRequired: true,
            allowMultiple: false,
            options: {
              create: [
                { label: 'Lean', priceDelta: 0 },
                { label: 'With Fat', priceDelta: 0 },
              ],
            },
          },
        ],
      },
    },
    {
      name: 'Beyaynetu Platter',
      description: 'Colorful fasting assortment of lentils, shiro, gomen, and beets served over fresh teff injera.',
      price: 460.0,
      isChefSpecial: false,
      dietaryTags: ['VEGETARIAN', 'VEGAN', 'GLUTEN_FREE'],
      sortOrder: 2,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Grilled Rift Valley Tilapia',
      description: 'Fresh Rift Valley tilapia grilled with lemon & herbs, served with steamed rice and seasonal vegetables.',
      price: 660.0,
      isChefSpecial: true,
      dietaryTags: ['GLUTEN_FREE'],
      sortOrder: 3,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Herb-Grilled Chicken & Rice',
      description: 'Tender marinated chicken breast grilled to order, served with herb rice, sautéed greens, and jus.',
      price: 580.0,
      isChefSpecial: false,
      dietaryTags: ['GLUTEN_FREE'],
      sortOrder: 4,
      departmentId: kitchenDept.id,
    },
  ];
  for (const item of mainsData) await upsertMenuItem('Mains', item);

  // --- Coffee, Tea & Desserts ---
  const coffeeDessertData = [
    {
      name: 'Ethiopian Coffee Ceremony (Buna)',
      description: 'Freshly roasted and traditionally brewed Ethiopian Arabica coffee served hot with popcorn.',
      price: 140.0,
      dietaryTags: ['VEGAN', 'GLUTEN_FREE'],
      sortOrder: 0,
      departmentId: barDept.id,
    },
    {
      name: 'Spiced Ethiopian Tea & Macchiato',
      description: 'Aromatic Ethiopian spiced black tea or double-shot espresso layered with steamed milk.',
      price: 110.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 1,
      departmentId: barDept.id,
    },
    {
      name: 'Honey Almond Cake',
      description: 'Warm semolina sponge glazed with Ethiopian highland honey and toasted almonds.',
      price: 270.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 2,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Dabo Kolo Yogurt Parfait',
      description: 'Creamy yogurt layered with crunchy roasted dabo kolo, local honey, and fresh Rift Valley fruit.',
      price: 250.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 3,
      departmentId: kitchenDept.id,
    },
  ];
  for (const item of coffeeDessertData) await upsertMenuItem('Coffee, Tea & Desserts', item);

  // --- Lounge Beverages ---
  const drinksData = [
    {
      name: 'Honey Wine (Tej)',
      description: 'Traditional Ethiopian golden honey wine served chilled in a classic berele.',
      price: 300.0,
      dietaryTags: ['VEGAN'],
      sortOrder: 0,
      departmentId: barDept.id,
    },
    {
      name: 'Fresh Rift Valley Juice',
      description: 'Freshly pressed seasonal mango, papaya, and avocado spritz.',
      price: 200.0,
      dietaryTags: ['VEGAN', 'GLUTEN_FREE'],
      sortOrder: 1,
      departmentId: barDept.id,
    },
    {
      name: 'Local St. George Beer',
      description: 'Crisp Ethiopian lager served chilled from our Bar & Lounge (330ml).',
      price: 180.0,
      dietaryTags: ['VEGAN'],
      sortOrder: 2,
      departmentId: barDept.id,
    },
    {
      name: 'Ambo Sparkling Mineral Water',
      description: 'Naturally carbonated Ethiopian mineral water served chilled with fresh lime (500ml).',
      price: 90.0,
      dietaryTags: ['VEGAN', 'GLUTEN_FREE'],
      sortOrder: 3,
      departmentId: barDept.id,
    },
  ];
  for (const item of drinksData) await upsertMenuItem('Lounge Beverages', item);

  // Ensure any legacy USD-priced menu items in the DB are converted to realistic ETB rates
  const legacyPriceUpdates = [
    { name: 'Tibs', price: 720.0 },
    { name: 'Grilled Tilapia', price: 660.0 },
    { name: 'Tehina Cake', price: 270.0 },
    { name: 'Dabo Kolo Parfait', price: 250.0 },
    { name: 'Tropical Fruit Juice', price: 200.0 },
  ];
  for (const leg of legacyPriceUpdates) {
    await prisma.menuItem.updateMany({
      where: { name: leg.name, price: { lt: 50 }, category: { hotelId: hotel.id } },
      data: { price: leg.price },
    });
  }

  // ─────────────────────────────────────────────
  // 13. Tables (with zone / floor / capacity details)
  // ─────────────────────────────────────────────
  const tableSeedDefs = [
    { number: '1', zone: 'MAIN DINING', floor: 1, capacity: 4, locationType: 'RESTAURANT_TABLE' },
    { number: '2', zone: 'MAIN DINING', floor: 1, capacity: 4, locationType: 'RESTAURANT_TABLE' },
    { number: '3', zone: 'MAIN DINING', floor: 1, capacity: 2, locationType: 'RESTAURANT_TABLE' },
    { number: '4', zone: 'MAIN DINING', floor: 1, capacity: 6, locationType: 'RESTAURANT_TABLE' },
    { number: '5', zone: 'MAIN DINING', floor: 1, capacity: 8, locationType: 'RESTAURANT_TABLE' },
    { number: '6', zone: 'BAR & LOUNGE', floor: 1, capacity: 2, locationType: 'BAR_TABLE' },
    { number: '7', zone: 'BAR & LOUNGE', floor: 1, capacity: 6, locationType: 'BAR_TABLE' },
    { number: '8', zone: 'CONFERENCE LOUNGE', floor: 2, capacity: 8, locationType: 'RESTAURANT_TABLE' },
  ];
  for (const def of tableSeedDefs) {
    let table = await prisma.table.findFirst({
      where: { hotelId: hotel.id, number: def.number },
    });
    if (!table) {
      table = await prisma.table.create({
        data: {
          hotelId: hotel.id,
          number: def.number,
          zone: def.zone,
          floor: def.floor,
          capacity: def.capacity,
          locationType: def.locationType,
        },
      });
      console.log(`  [+] Table created: #${table.number}`);
    } else if (table.floor === null || table.capacity === null) {
      await prisma.table.update({
        where: { id: table.id },
        data: {
          zone: def.zone,
          floor: def.floor,
          capacity: def.capacity,
          locationType: def.locationType,
        },
      });
    }
  }

  // ─────────────────────────────────────────────
  // 14. Family Plans (Repeat-Visit Packages)
  // ─────────────────────────────────────────────
  const familyPlanDefs = [
    {
      code: 'FAM-DEMBEL-10',
      familyName: 'Berhanu Family',
      packageName: 'Weekend Balcony Stay (3 Days)',
      stayDays: 3,
      discountPercent: 10,
      contactPhone: '+251-91-200-0001',
      contactEmail: 'alem.berhanu@email.com',
      notes: '10% family dining & room-service discount at Dembel View International Hotel during 3-day stay',
    },
    {
      code: 'FAM-CORP-15',
      familyName: 'Girma Family',
      packageName: 'Extended Adama Business & Family Stay (7 Days)',
      stayDays: 7,
      discountPercent: 15,
      contactPhone: '+251-92-300-0002',
      contactEmail: 'tadesse.girma@email.com',
      notes: '15% family discount for 7-day stay & dining package',
    },
  ];

  for (const def of familyPlanDefs) {
    const existing = await prisma.familyPlan.findUnique({ where: { code: def.code } });
    if (!existing) {
      await prisma.familyPlan.create({
        data: { hotelId: hotel.id, ...def },
      });
      console.log(`  [+] Family Plan created: ${def.code} (${def.familyName}, ${def.discountPercent}% off)`);
    }
  }

  // ─────────────────────────────────────────────
  // ─────────────────────────────────────────────
  // 11. Ethiopian HRM Shift Templates, Job Roles & Public Holidays
  // ─────────────────────────────────────────────
  const shiftTemplates = [
    { name: 'Morning Shift', startTime: '06:00', endTime: '14:00', breakMinutes: 30, isNightShift: false },
    { name: 'Evening Shift', startTime: '14:00', endTime: '22:00', breakMinutes: 30, isNightShift: false },
    { name: 'Night Shift', startTime: '22:00', endTime: '06:00', breakMinutes: 30, isNightShift: true },
  ];
  for (const st of shiftTemplates) {
    await prisma.shiftTemplate.upsert({
      where: { hotelId_name: { hotelId: hotel.id, name: st.name } },
      update: {},
      create: { hotelId: hotel.id, ...st },
    });
  }

  const hrJobRoles = [
    { dept: 'FRONT_OFFICE', roleName: 'Front Desk Receptionist', baseSalaryMin: 6500, baseSalaryMax: 12000, isServiceChargeEligible: true },
    { dept: 'HOUSEKEEPING', roleName: 'Room Attendant', baseSalaryMin: 5000, baseSalaryMax: 8500, isServiceChargeEligible: true },
    { dept: 'FOOD_AND_BEVERAGE', roleName: 'Waiter / Server', baseSalaryMin: 5500, baseSalaryMax: 9500, isServiceChargeEligible: true },
    { dept: 'KITCHEN', roleName: 'Line Chef', baseSalaryMin: 8000, baseSalaryMax: 18000, isServiceChargeEligible: true },
    { dept: 'MAINTENANCE', roleName: 'Maintenance Technician', baseSalaryMin: 7000, baseSalaryMax: 14000, isServiceChargeEligible: true },
    { dept: 'SECURITY', roleName: 'Security Officer', baseSalaryMin: 5500, baseSalaryMax: 9000, isServiceChargeEligible: false },
    { dept: 'FINANCE_ADMIN', roleName: 'HR & Payroll Officer', baseSalaryMin: 12000, baseSalaryMax: 24000, isServiceChargeEligible: false },
  ];
  for (const r of hrJobRoles) {
    const dep = departments[r.dept];
    if (!dep) continue;
    await prisma.jobRole.upsert({
      where: { hotelId_departmentId_roleName: { hotelId: hotel.id, departmentId: dep.id, roleName: r.roleName } },
      update: {},
      create: {
        hotelId: hotel.id,
        departmentId: dep.id,
        roleName: r.roleName,
        baseSalaryMin: r.baseSalaryMin,
        baseSalaryMax: r.baseSalaryMax,
        isServiceChargeEligible: r.isServiceChargeEligible,
      },
    });
  }

  const holidayYear = new Date().getUTCFullYear();
  const ethiopianHolidays = [
    { date: `${holidayYear}-01-07`, name: 'Ethiopian Christmas (Genna)' },
    { date: `${holidayYear}-01-19`, name: 'Timkat (Epiphany)' },
    { date: `${holidayYear}-03-02`, name: 'Adwa Victory Day' },
    { date: `${holidayYear}-05-01`, name: 'International Labour Day' },
    { date: `${holidayYear}-05-05`, name: 'Ethiopian Patriots Victory Day' },
    { date: `${holidayYear}-05-28`, name: 'Downfall of the Derg' },
    { date: `${holidayYear}-09-11`, name: 'Ethiopian New Year (Enkutatash)' },
    { date: `${holidayYear}-09-27`, name: 'Finding of the True Cross (Meskel)' },
  ];
  for (const h of ethiopianHolidays) {
    const dt = new Date(`${h.date}T00:00:00.000Z`);
    await prisma.publicHoliday.upsert({
      where: { hotelId_date: { hotelId: hotel.id, date: dt } },
      update: {},
      create: { hotelId: hotel.id, date: dt, name: h.name, isPaid: true },
    });
  }

  // Summary
  // ─────────────────────────────────────────────
  const totals = {
    hotel: await prisma.hotel.count({ where: { id: hotel.id } }),
    departments: await prisma.department.count({ where: { hotelId: hotel.id } }),
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    rolePermissions: await prisma.rolePermission.count(),
    staff: await prisma.staff.count({ where: { hotelId: hotel.id } }),
    stations: await prisma.serviceStation.count({ where: { hotelId: hotel.id } }),
    locations: await prisma.location.count({ where: { hotelId: hotel.id } }),
    roomTypes: await prisma.roomType.count({ where: { hotelId: hotel.id } }),
    rooms: await prisma.room.count({ where: { hotelId: hotel.id } }),
    guests: await prisma.guest.count({ where: { hotelId: hotel.id } }),
    categories: await prisma.category.count({ where: { hotelId: hotel.id } }),
    menuItems: await prisma.menuItem.count({
      where: { category: { hotelId: hotel.id } },
    }),
    tables: await prisma.table.count({ where: { hotelId: hotel.id } }),
  };

  console.log('');
  console.log('='.repeat(60));
  console.log('  SEED COMPLETE');
  console.log('='.repeat(60));
  console.log('');
  console.log('  Database totals:');
  console.log(`    Hotel:          ${totals.hotel}`);
  console.log(`    Departments:    ${totals.departments}`);
  console.log(`    Roles:          ${totals.roles}`);
  console.log(`    Permissions:    ${totals.permissions}`);
  console.log(`    Role-Perms:     ${totals.rolePermissions}`);
  console.log(`    Staff:          ${totals.staff}`);
  console.log(`    Stations:       ${totals.stations}`);
  console.log(`    Locations:      ${totals.locations}`);
  console.log(`    Room Types:     ${totals.roomTypes}`);
  console.log(`    Rooms:          ${totals.rooms}`);
  console.log(`    Guests:         ${totals.guests}`);
  console.log(`    Menu Categories:${totals.categories}`);
  console.log(`    Menu Items:     ${totals.menuItems}`);
  console.log(`    Tables:         ${totals.tables}`);
  console.log('');
  console.log('  Staff credentials:');
  console.log(`    Owner:          ${ownerEmail} / ${ownerPassword}`);
  console.log(`    General Manager: manager@adama-hotel.com / Manager123!`);
  console.log(`    Front Desk:     frontdesk@adama-hotel.com / Front123!`);
  console.log(`    Chef:           chef@adama-hotel.com / Chef123!`);
  console.log(`    Housekeeping:   housekeeping@adama-hotel.com / House123!`);
  console.log(`    Waiter:         waiter@adama-hotel.com / Wait123!`);
  console.log('');
}

main()
  .catch((e) => {
    console.error('');
    console.error('  SEED FAILED:');
    console.error('  ', e.message);
    if (e.meta) console.error('  ', e.meta);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
