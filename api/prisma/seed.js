require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const envHotelName = process.env.SEED_HOTEL_NAME;
  const hotelName =
    envHotelName && envHotelName.trim().toLowerCase() !== 'adama hotel'
      ? envHotelName.trim()
      : 'Melka Adama Hotel';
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

  const melkaHotelData = {
    name: hotelName,
    slug: 'melka-adama-hotel',
    description:
      'Award-Winning 3-Star Hospitality at the Gateway of Adama (Oromia Tourism Commission 3-Star Award Winner). Located in front of Aba Gadaa Conference Center along Mojo–Adama Road, Melka Adama Hotel offers 56 spacious rooms & suites, authentic Ethiopian & international dining, a Health Club & Spa, and multi-purpose conference & wedding halls.',
    contactEmail: 'melkaadama2@gmail.com',
    contactPhone: '+251 96 992 9292 / +251 22 212 2426',
    address: 'In front of Aba Gadaa Conference Center, Mojo–Adama Road, Adama, Oromia, Ethiopia',
    operatingHours: defaultOperatingHours,
    languages: ['en', 'am', 'om'],
    defaultCancellationPolicy:
      'Check-in: 14:00 | Check-out: 11:00 | 24-Hour Front Desk | Minimum check-in age: 18. Free cancellation up to 48 hours prior to check-in (14:00 EAT). Late cancellations or no-shows incur a 1-night room charge plus 10% service charge and applicable 15% VAT.',
  };

  console.log('='.repeat(60));
  console.log(`  Seeding database for: ${hotelName}`);
  console.log('='.repeat(60));

  // ─────────────────────────────────────────────
  // 1. Hotel + Theme
  // ─────────────────────────────────────────────
  let hotel = (await prisma.hotel.findFirst({
    where: { OR: [{ name: hotelName }, { slug: melkaHotelData.slug }] },
  })) || (await prisma.hotel.findFirst());

  if (!hotel) {
    hotel = await prisma.hotel.create({
      data: {
        ...melkaHotelData,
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
      data: melkaHotelData,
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
    console.log(`  [~] Hotel updated to Melka Adama Hotel: ${hotel.name} (${hotel.id})`);
  }

  // ─────────────────────────────────────────────
  // 2. Departments
  // ─────────────────────────────────────────────
  const departmentDefs = [
    { name: 'Front Office', code: 'FRONT_OFFICE', description: '24-hour front desk, check-in/out, parking & luggage storage' },
    { name: 'Housekeeping', code: 'HOUSEKEEPING', description: 'Daily room housekeeping, landscaped garden upkeep & turndown' },
    { name: 'Food & Beverage', code: 'FOOD_AND_BEVERAGE', description: 'Restaurant, bar & lounge, breakfast & banquet service' },
    { name: 'Restaurant', code: 'RESTAURANT', description: 'Authentic Ethiopian & international dine-in, breakfast & room service' },
    { name: 'Bar & Lounge', code: 'BAR', description: 'Beverage service, Ethiopian coffee & lounge' },
    { name: 'Kitchen', code: 'KITCHEN', description: 'Ethiopian & international culinary preparation' },
    { name: 'Health Club & Spa', code: 'SPA', description: 'Fitness center/gym, steam, sauna, and massage packages' },
    { name: 'Maintenance', code: 'MAINTENANCE', description: 'Facility repairs, elevator & equipment upkeep' },
    { name: 'Security', code: 'SECURITY', description: '24-hour property security, secure parking & access control' },
    { name: 'Laundry', code: 'LAUNDRY', description: 'Guest laundry service, uniform pressing, dry cleaning' },
    { name: 'Events & Conferences', code: 'EVENTS', description: 'Multi-purpose conference, meeting & wedding halls opposite Aba Gadaa Conference Center' },
    { name: 'Finance & Admin', code: 'FINANCE_ADMIN', description: 'Finance, accounting, HR, and administration' },
    { name: 'Management', code: 'MANAGEMENT', description: 'Hotel administration, finance, HR' },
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
    { name: 'SPA_MANAGER', description: 'Manages spa services, treatments, and wellness bookings.', isSystem: false },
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
    SPA_MANAGER: [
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
    { name: 'Main Bar & Lounge', code: 'BAR-01', departmentCode: 'BAR', status: 'ONLINE', deviceIdentifier: 'Tablet-Bar-01' },
    { name: 'Restaurant Floor', code: 'RESTAURANT-01', departmentCode: 'RESTAURANT', status: 'ONLINE', deviceIdentifier: 'Tablet-Restaurant-01' },
    { name: 'Housekeeping Hub', code: 'HOUSEKEEPING-01', departmentCode: 'HOUSEKEEPING', status: 'ONLINE', deviceIdentifier: 'Phone-HK-01' },
    { name: 'Health Club & Spa', code: 'SPA-01', departmentCode: 'SPA', status: 'ONLINE', deviceIdentifier: 'iPad-Spa-01' },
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
  // 8. Room Types (Melka Adama 56-Room Tiers)
  // ─────────────────────────────────────────────
  // Deactivate any legacy placeholder room types from earlier seeds
  const legacyRoomTypeNames = ['Deluxe Room', 'Junior Suite', 'Presidential Suite'];
  await prisma.roomType.updateMany({
    where: { hotelId: hotel.id, name: { in: legacyRoomTypeNames } },
    data: { isActive: false },
  });

  const roomTypeDefs = [
    {
      name: 'Standard Single/Double Room',
      description:
        'Comfortable, well-appointed room with crisp bedding, mountain or Adama city views, high-speed Wi-Fi, satellite TV, work desk, and daily housekeeping.',
      basePrice: 3800.0,
      usdBasePrice: 45.0,
      maxCapacity: 2,
      bedType: 'Queen or Twin',
      sizeSqm: 28,
      amenities: [
        'wifi',
        'satellite_tv',
        'mountain_and_city_views',
        'daily_housekeeping',
        'work_desk',
        'hot_shower',
        'safe',
      ],
      images: [
        'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80',
        'https://images.unsplash.com/photo-1590490360182-c33d7f9d02f3?w=1200&q=80',
      ],
      sortOrder: 0,
    },
    {
      name: 'Deluxe Mountain-View Room',
      description:
        'Spacious upper-floor room overlooking Adama and the surrounding Rift Valley ridges, featuring a plush King bed, coffee & tea maker, high-speed Wi-Fi, satellite TV, and daily housekeeping.',
      basePrice: 5500.0,
      usdBasePrice: 65.0,
      maxCapacity: 2,
      bedType: 'King',
      sizeSqm: 36,
      amenities: [
        'wifi',
        'satellite_tv',
        'mountain_views',
        'daily_housekeeping',
        'air_conditioning',
        'minibar',
        'coffee_machine',
        'work_desk',
        'rain_shower',
        'safe',
      ],
      images: [
        'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80',
        'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200&q=80',
      ],
      sortOrder: 1,
    },
    {
      name: 'Executive Suite',
      description:
        'Expansive fifth-floor suite with a separate living lounge, panoramic mountain & city views, dining area, high-speed Wi-Fi, satellite TV, and 24-hour room service—ideal for executives, delegates, and families.',
      basePrice: 9500.0,
      usdBasePrice: 110.0,
      maxCapacity: 4,
      bedType: 'King + Living Lounge',
      sizeSqm: 62,
      amenities: [
        'wifi',
        'satellite_tv',
        'panoramic_mountain_views',
        'daily_housekeeping',
        'air_conditioning',
        'sofa',
        'dining_area',
        'minibar',
        'coffee_machine',
        'work_desk',
        'rain_shower',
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
  // 9. Rooms (Exact 56-Room Inventory)
  //    28 Standard (101–114, 201–214)
  //    20 Deluxe Mountain-View (301–310, 401–410)
  //     8 Executive Suite (501–508)
  // ─────────────────────────────────────────────
  const roomDefs = [];
  for (let i = 1; i <= 14; i++) {
    const num = `1${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 1,
      typeName: 'Standard Single/Double Room',
      status: i === 3 ? 'OCCUPIED' : 'READY',
    });
  }
  for (let i = 1; i <= 14; i++) {
    const num = `2${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 2,
      typeName: 'Standard Single/Double Room',
      status: i === 2 ? 'DIRTY' : 'READY',
    });
  }
  for (let i = 1; i <= 10; i++) {
    const num = `3${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 3,
      typeName: 'Deluxe Mountain-View Room',
      status: i === 4 ? 'OCCUPIED' : 'READY',
    });
  }
  for (let i = 1; i <= 10; i++) {
    const num = `4${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 4,
      typeName: 'Deluxe Mountain-View Room',
      status: 'READY',
    });
  }
  for (let i = 1; i <= 8; i++) {
    const num = `5${String(i).padStart(2, '0')}`;
    roomDefs.push({
      number: num,
      floor: 5,
      typeName: 'Executive Suite',
      status: 'READY',
    });
  }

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
  console.log(`  [+] Rooms ensured: ${roomDefs.length} total (28 Standard, 20 Deluxe Mountain-View, 8 Executive Suites)`);

  // ─────────────────────────────────────────────
  // 10. Verified Locations (Rooms + Dining + Events + Health Club & Spa)
  // ─────────────────────────────────────────────
  // Deactivate any unverified Pool Area location from earlier seeds
  await prisma.location.updateMany({
    where: { hotelId: hotel.id, OR: [{ type: 'POOL' }, { name: 'Pool Area' }] },
    data: { isActive: false, status: 'inactive' },
  });

  const locationDefs = [
    ...roomDefs.map((r) => ({
      name: `Room ${r.number}`,
      type: 'ROOM',
      floor: r.floor,
      roomNumber: r.number,
      capacity: r.typeName === 'Executive Suite' ? 4 : 2,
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
    { name: 'Garden Terrace Table 1', type: 'TERRACE', area: 'Landscaped Garden', floor: 1, capacity: 6 },
    { name: 'Garden Terrace Table 2', type: 'TERRACE', area: 'Landscaped Garden', floor: 1, capacity: 6 },
    { name: 'Aba Gadaa View Conference Hall', type: 'CONFERENCE_HALL', area: 'Conference Wing', floor: 2, capacity: 220 },
    { name: 'Melka Wedding & Banquet Hall', type: 'EVENT_AREA', area: 'Banquet Hall', floor: 1, capacity: 350 },
    { name: 'Oromia Executive Meeting Room', type: 'CONFERENCE_HALL', area: 'Conference Wing', floor: 2, capacity: 45 },
    { name: 'Health Club & Spa Reception', type: 'SPA', area: 'Wellness Wing', floor: 1, capacity: 20 },
    { name: 'Main Lobby', type: 'LOBBY', area: '24-Hour Front Desk', floor: 1, capacity: 50 },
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
  // 12. Menu Categories & Items (Authentic Ethiopian & International Dining in ETB)
  // ─────────────────────────────────────────────
  const categoryDefs = [
    { name: 'Starters', sortOrder: 0 },
    { name: 'Mains', sortOrder: 1 },
    { name: 'Desserts', sortOrder: 2 },
    { name: 'Drinks', sortOrder: 3 },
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
    }
    categories[def.name] = cat;
  }

  const kitchenDept = departments['KITCHEN'];
  const barDept = departments['BAR'];

  // --- Starters ---
  const startersData = [
    {
      name: 'Sambusa Trio',
      description: 'Crisp golden pastry parcels filled with spiced lentils, served with fresh herb chutney.',
      price: 280.0,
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
      name: 'Gomen Starter',
      description: 'Collard greens sautéed with garlic and ginger, served with warm injera.',
      price: 240.0,
      dietaryTags: ['VEGETARIAN', 'GLUTEN_FREE'],
      sortOrder: 2,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Melka Continental Breakfast',
      description: 'Farm-fresh eggs, roasted tomatoes, seasonal Adama fruit platter, toasted bread & Ethiopian coffee.',
      price: 450.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 3,
      departmentId: kitchenDept.id,
    },
  ];

  for (const item of startersData) {
    const existing = await prisma.menuItem.findFirst({
      where: { categoryId: categories['Starters'].id, name: item.name },
    });
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          categoryId: categories['Starters'].id,
          name: item.name,
          description: item.description,
          price: item.price,
          isAvailable: true,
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
  }

  // --- Mains ---
  const mainsData = [
    {
      name: 'Doro Wat',
      description: 'Slow-simmered Ethiopian chicken stew in rich berbere sauce with teff injera and boiled egg.',
      price: 680.0,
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
      name: 'Adama Special Tibs',
      description: 'Sautéed prime beef cubes with rosemary, green chili, and caramelized onions, served with injera.',
      price: 750.0,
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
      price: 490.0,
      isChefSpecial: false,
      dietaryTags: ['VEGETARIAN', 'VEGAN', 'GLUTEN_FREE'],
      sortOrder: 2,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Grilled Nile Tilapia',
      description: 'Fresh Rift Valley tilapia grilled with lemon & herbs, served with steamed rice and seasonal vegetables.',
      price: 690.0,
      isChefSpecial: true,
      dietaryTags: ['GLUTEN_FREE'],
      sortOrder: 3,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Melka Club Sandwich & Fries',
      description: 'Triple-decker grilled chicken, egg, crisp lettuce, and tomato on toasted bread with spiced fries.',
      price: 540.0,
      isChefSpecial: false,
      dietaryTags: [],
      sortOrder: 4,
      departmentId: kitchenDept.id,
    },
  ];

  for (const item of mainsData) {
    const existing = await prisma.menuItem.findFirst({
      where: { categoryId: categories['Mains'].id, name: item.name },
    });
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          categoryId: categories['Mains'].id,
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
  }

  // --- Desserts ---
  const dessertsData = [
    {
      name: 'Honey Almond Cake',
      description: 'Warm semolina sponge glazed with Ethiopian highland honey and toasted almonds.',
      price: 290.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 0,
      departmentId: kitchenDept.id,
    },
    {
      name: 'Dabo Kolo Yogurt Parfait',
      description: 'Creamy yogurt layered with crunchy roasted dabo kolo, local honey, and fresh Rift Valley fruit.',
      price: 260.0,
      dietaryTags: ['VEGETARIAN'],
      sortOrder: 1,
      departmentId: kitchenDept.id,
    },
  ];

  for (const item of dessertsData) {
    const existing = await prisma.menuItem.findFirst({
      where: { categoryId: categories['Desserts'].id, name: item.name },
    });
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          categoryId: categories['Desserts'].id,
          name: item.name,
          description: item.description,
          price: item.price,
          isAvailable: true,
          dietaryTags: item.dietaryTags || [],
          sortOrder: item.sortOrder,
          departmentId: item.departmentId,
        },
      });
      console.log(`  [+] Menu Item: ${item.name} (ETB ${item.price})`);
    } else if (Number(existing.price) < 50) {
      await prisma.menuItem.update({
        where: { id: existing.id },
        data: { price: item.price, description: item.description },
      });
    }
  }

  // --- Drinks ---
  const drinksData = [
    {
      name: 'Ethiopian Coffee Ceremony',
      description: 'Freshly roasted and traditionally brewed Ethiopian Arabica coffee served hot.',
      price: 150.0,
      dietaryTags: ['VEGAN', 'GLUTEN_FREE'],
      sortOrder: 0,
      departmentId: barDept.id,
    },
    {
      name: 'Honey Wine (Tej)',
      description: 'Traditional Ethiopian golden honey wine served chilled in a classic berele.',
      price: 320.0,
      dietaryTags: ['VEGAN'],
      sortOrder: 1,
      departmentId: barDept.id,
    },
    {
      name: 'Fresh Rift Valley Juice',
      description: 'Freshly pressed seasonal mango, papaya, and avocado spritz.',
      price: 220.0,
      dietaryTags: ['VEGAN', 'GLUTEN_FREE'],
      sortOrder: 2,
      departmentId: barDept.id,
    },
    {
      name: 'Local St. George Beer',
      description: 'Crisp Ethiopian lager served chilled from our Bar & Lounge (330ml).',
      price: 180.0,
      dietaryTags: ['VEGAN'],
      sortOrder: 3,
      departmentId: barDept.id,
    },
  ];

  for (const item of drinksData) {
    const existing = await prisma.menuItem.findFirst({
      where: { categoryId: categories['Drinks'].id, name: item.name },
    });
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          categoryId: categories['Drinks'].id,
          name: item.name,
          description: item.description,
          price: item.price,
          isAvailable: true,
          dietaryTags: item.dietaryTags || [],
          sortOrder: item.sortOrder,
          departmentId: item.departmentId,
        },
      });
      console.log(`  [+] Menu Item: ${item.name} (ETB ${item.price})`);
    } else if (Number(existing.price) < 50) {
      await prisma.menuItem.update({
        where: { id: existing.id },
        data: { price: item.price, description: item.description },
      });
    }
  }

  // Ensure any legacy USD-priced menu items in the DB are converted to realistic ETB rates
  const legacyPriceUpdates = [
    { name: 'Tibs', price: 750.0 },
    { name: 'Grilled Tilapia', price: 690.0 },
    { name: 'Tehina Cake', price: 290.0 },
    { name: 'Dabo Kolo Parfait', price: 260.0 },
    { name: 'Tropical Fruit Juice', price: 220.0 },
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
    { number: '4', zone: 'GARDEN TERRACE', floor: 1, capacity: 6, locationType: 'TERRACE' },
    { number: '5', zone: 'GARDEN TERRACE', floor: 1, capacity: 8, locationType: 'TERRACE' },
    { number: '6', zone: 'BAR & LOUNGE', floor: 1, capacity: 2, locationType: 'BAR_TABLE' },
    { number: '7', zone: 'LOUNGE', floor: 1, capacity: 6, locationType: 'RESTAURANT_TABLE' },
    { number: '8', zone: 'LOUNGE', floor: 1, capacity: 8, locationType: 'RESTAURANT_TABLE' },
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
      code: 'FAM-ADAMA-10',
      familyName: 'Berhanu Family',
      packageName: 'Weekend Family Stay (3 Days)',
      stayDays: 3,
      discountPercent: 10,
      contactPhone: '+251-91-200-0001',
      contactEmail: 'alem.berhanu@email.com',
      notes: '10% family dining & room-service discount at Melka Adama Hotel during 3-day stay',
    },
    {
      code: 'FAM-GOLD-15',
      familyName: 'Girma Family',
      packageName: 'Extended Gateway Package (7 Days)',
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
