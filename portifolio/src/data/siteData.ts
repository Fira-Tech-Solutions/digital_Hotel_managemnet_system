export const hotel = {
  name: 'Dembel View International Hotel',
  shortName: 'Dembel View',
  tagline: 'Modern Comfort & Seamless Event Hosting at Wenji Mazoria, Adama',
  locationBadge: 'Wenji Mazoria, Kebele 09 · Adama',
  description:
    'Conveniently situated at Wenji Mazoria, Kebele 09 in Adama (~1.5 km from Galma Abba Gadaa), Dembel View International Hotel welcomes corporate travelers, workshop delegates, and families with 55 balcony rooms & suites, a dedicated conference room & full-package event hosting, on-site restaurant, bar & lounge, and 24-hour guest essentials.',
  address: 'Wenji Mazoria, Kebele 09, Adama, Oromia, Ethiopia',
  phone: '+251 93 030 3712',
  secondaryPhone: '+251 22 111 0505',
  email: 'dembelviewinthotel@gmail.com',
  checkIn: '14:00',
  checkOut: '11:00',
  minCheckInAge: 18,
  totalRooms: 55,
};

export const navigation = [
  { label: 'Home', href: '/' },
  { label: 'Rooms & Suites', href: '/rooms' },
  { label: 'Dining', href: '/dining' },
  { label: 'Events & Conferences', href: '/events' },
  { label: 'Services', href: '/services' },
  { label: 'About', href: '/about' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Contact', href: '/contact' },
];

export const verifiedFacilities = [
  {
    id: 'rooms',
    title: '55 Balcony Rooms & Suites',
    subtitle: 'Private Balconies, Work Desks & Mini-Bars',
    description:
      'Choose from Standard Single Rooms, Standard Double Rooms with Balcony, and Deluxe Double Rooms with Mini-Bar—equipped with satellite TV, work desks, high-speed Wi-Fi, and daily housekeeping.',
    highlights: ['55 Rooms Across 5 Floors', 'Private Balconies Overlooking Adama', 'Work Desks & Satellite TV', 'In-Room Mini-Bars in Deluxe'],
    href: '/rooms',
  },
  {
    id: 'events',
    title: 'Conference Room & Full-Package Event Hosting',
    subtitle: 'Daily Workshops, Seminars & Catering Delivery',
    description:
      'Dedicated meeting and conference halls hosting daily institutional workshops, NGO seminars, and full-package event and catering deliveries with audio-visual support and breakout dining.',
    highlights: ['Dembel View Conference Hall (180 Guests)', 'Seminar & Workshop Room (60 Seats)', 'Banquet & Event Hall (250 Guests)', 'Full-Package Event Catering'],
    href: '/events',
  },
  {
    id: 'dining',
    title: 'Restaurant, Bar & Lounge',
    subtitle: 'Ethiopian Breakfast & International Cuisine',
    description:
      'Start the day with fresh Ethiopian and continental breakfast, dine on traditional specialties and international dishes, unwind at our evening bar and lounge, or order room service.',
    highlights: ['Ethiopian & International Cuisine', 'Fresh Morning Breakfast', 'Evening Bar & Lounge', 'QR Table & Room Service'],
    href: '/dining',
  },
  {
    id: 'conveniences',
    title: 'Business & Guest Essentials',
    subtitle: '24-Hour Front Desk & Private On-Site Parking',
    description:
      'Built for smooth arrivals and productive stays with a 24-hour front desk, free high-speed Wi-Fi, free private on-site parking, elevator access, business center, laundry service, and luggage storage.',
    highlights: ['24-Hour Front Desk', 'Free High-Speed Wi-Fi & Business Center', 'Free Private On-Site Parking & Elevator', 'Laundry & Luggage Storage'],
    href: '/services',
  },
];

export const experiences = [
  {
    id: 'workshop-delegate-stay',
    name: 'Workshop & Seminar Delegate Package',
    category: 'Business & Conferences',
    description:
      'Tailored for conference attendees and institutional teams in Adama—featuring a Standard Double Room with Balcony, early Ethiopian & continental breakfast, fast Wi-Fi, business center access, and free private parking.',
    duration: 'Per Night',
    price: 2400,
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80',
    includes: [
      'Standard Double Room with Balcony',
      'Fresh morning Ethiopian & continental breakfast',
      'Dedicated work desk & free high-speed Wi-Fi',
      'Business center printing & conference support',
      'Free private on-site parking',
    ],
  },
  {
    id: 'ethiopian-culinary-evening',
    name: 'Ethiopian Dining, Coffee & Lounge Evening',
    category: 'Dining',
    description:
      'Enjoy freshly prepared Doro Wat or Adama Special Beef Tibs in our Restaurant, followed by an authentic Ethiopian Coffee Ceremony or evening drinks in the Bar & Lounge.',
    duration: '2 Hours',
    price: 1250,
    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
    includes: [
      'Starter & signature Ethiopian main platter',
      'Freshly roasted Ethiopian coffee ceremony',
      'Tej honey wine or fresh Rift Valley juice',
      'Restaurant or Bar & Lounge seating',
    ],
  },
  {
    id: 'full-package-event-hosting',
    name: 'Full-Package Conference & Catering Delivery',
    category: 'Events & Catering',
    description:
      'End-to-end event hosting for daily workshops, NGO trainings, and corporate seminars—combining our conference hall setup, morning & afternoon coffee breaks, buffet lunch, and group room blocks.',
    duration: 'Full Day',
    price: 18500,
    image: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=800&q=80',
    includes: [
      'Dembel View Conference Hall or Seminar Room',
      'Projector, sound system & high-speed Wi-Fi',
      'Two coffee/tea & pastry breaks',
      'Full Ethiopian & international lunch buffet',
    ],
  },
  {
    id: 'deluxe-balcony-stay',
    name: 'Deluxe Balcony & Mini-Bar Stay',
    category: 'Extended Stay',
    description:
      'Settle into a spacious corner Deluxe Double Room with private balcony overlooking Adama, stocked mini-bar, seating lounge, laundry service, and 24-hour room service.',
    duration: 'Weekend (2+ Nights)',
    price: 3200,
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800&q=80',
    includes: [
      'Deluxe Double Room with Mini-Bar & Balcony',
      '10% Family Plan dining discount',
      '24-hour room service & elevator access',
      'Free private on-site parking',
    ],
  },
];

export const events = [
  {
    id: 'conferences',
    name: 'Daily Workshops & Seminars',
    icon: 'Presentation',
    description:
      'Located at Wenji Mazoria (~1.5 km from Galma Abba Gadaa), our dedicated conference and seminar rooms host daily institutional workshops, NGO trainings, and regional meetings with reliable connectivity and audio-visual gear.',
    venues: [
      'Dembel View Conference Hall (Up to 180 guests)',
      'Wenji Seminar & Workshop Room (Up to 60 seats)',
      'Business Center & Breakout Lounge',
    ],
  },
  {
    id: 'full-package-catering',
    name: 'Full-Package Event & Catering Delivery',
    icon: 'PartyPopper',
    description:
      'Whether hosting inside our banquet hall or coordinating external catering deliveries in Adama, our kitchen and events team delivers full-package breakfast, tea breaks, buffet lunches, and formal banquets.',
    venues: [
      'Adama Banquet & Event Hall (Up to 250 guests)',
      'Full-Package On-Site & Off-Site Catering Delivery',
      'Dedicated Events Coordinator Desk',
    ],
  },
  {
    id: 'corporate-blocks',
    name: 'Executive Meetings & Group Room Blocks',
    icon: 'Heart',
    description:
      'Pair your multi-day conference or celebration with preferred group room blocks across our 55 balcony rooms and suites, plus corporate TIN/VAT fiscal invoicing and Chapa or Telebirr settlement.',
    venues: [
      'Wenji Seminar & Workshop Room (60 seats)',
      'Restaurant Private Group Dining Section',
      'Group Accommodation Blocks (55 Rooms)',
    ],
  },
];

export const services = [
  {
    category: '24-Hour Guest Reception',
    icon: 'ConciergeBell',
    items: [
      '24-Hour Front Desk',
      'Check-in (14:00) & Check-out (11:00)',
      'Luggage Storage',
      '24-Hour Room Service',
      'Daily Housekeeping',
      'Wake-Up Call Service',
    ],
  },
  {
    category: 'Property & Accessibility',
    icon: 'Building2',
    items: [
      'Free Private On-Site Parking',
      'Elevator Access to All Floors',
      'Private Balconies (Double & Deluxe)',
      '24-Hour Property Security',
      'Wenji Mazoria Central Access',
      'Minimum Check-in Age: 18+',
    ],
  },
  {
    category: 'Business & Conference Essentials',
    icon: 'Briefcase',
    items: [
      'Free High-Speed Wi-Fi Throughout',
      'On-Site Business Center',
      'Conference & Seminar Hosting',
      'In-Room Work Desks & Satellite TV',
      'Corporate TIN / VAT Fiscal Invoicing',
      'Chapa & Telebirr Digital Payments',
    ],
  },
  {
    category: 'Dining & Guest Care',
    icon: 'DiningCare',
    items: [
      'Restaurant, Bar & Lounge',
      'Ethiopian & Continental Breakfast',
      'Full-Package Event & Catering Delivery',
      'Guest Laundry Service',
      'In-Room Mini-Bars (Deluxe Rooms)',
      'QR Table & Room Service Ordering',
    ],
  },
];

export const galleryImages = [
  {
    src: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80',
    category: 'Property',
    alt: 'Dembel View International Hotel exterior at Wenji Mazoria, Adama',
  },
  {
    src: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=800&q=80',
    category: 'Rooms',
    alt: 'Standard Single Room with work desk and satellite TV',
  },
  {
    src: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800&q=80',
    category: 'Rooms',
    alt: 'Standard Double Room with private balcony overlooking Adama',
  },
  {
    src: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800&q=80',
    category: 'Rooms',
    alt: 'Deluxe Double Room with Mini-Bar and seating lounge',
  },
  {
    src: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
    category: 'Dining',
    alt: 'Dembel View Restaurant Ethiopian breakfast and dinner specialties',
  },
  {
    src: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80',
    category: 'Dining',
    alt: 'Restaurant, Bar & Lounge evening dining space',
  },
  {
    src: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=800&q=80',
    category: 'Events',
    alt: 'Dembel View Conference Hall arranged for workshops and seminars',
  },
  {
    src: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800&q=80',
    category: 'Property',
    alt: 'Dembel View International Hotel lobby and guest reception',
  },
];

export const testimonials = [
  {
    text: 'Hosting our three-day NGO workshop at Dembel View was seamless. The conference hall setup, morning Ethiopian coffee breaks, and full-package lunch catering ran right on schedule.',
    author: 'Bekele T.',
    location: 'Addis Ababa, Ethiopia',
    rating: 5,
  },
  {
    text: 'Great central location at Wenji Mazoria with private parking and elevator access. My Standard Double Room balcony was spotless, and the Wi-Fi stayed fast for remote work.',
    author: 'Rahel M.',
    location: 'Hawassa, Ethiopia',
    rating: 5,
  },
  {
    text: 'The Deluxe Double Room with Mini-Bar gave our team plenty of space to rest and work. Scanning the QR menu for breakfast and room service made billing effortless.',
    author: 'Dawit K.',
    location: 'Adama, Oromia',
    rating: 5,
  },
];
