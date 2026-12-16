export const hotel = {
  name: 'Melka Adama Hotel',
  shortName: 'Melka Adama',
  tagline: 'Award-Winning 3-Star Hospitality at the Gateway of Adama',
  award: 'Oromia Tourism Commission 3-Star Award Winner',
  description:
    'Located directly in front of Aba Gadaa Conference Center along Mojo–Adama Road, Melka Adama Hotel welcomes business delegates, families, and travelers with 56 spacious rooms & suites, authentic Ethiopian & international dining, a full Health Club & Spa, and versatile conference & wedding halls.',
  address: 'In front of Aba Gadaa Conference Center, Mojo–Adama Road, Adama, Oromia, Ethiopia',
  phone: '+251 96 992 9292',
  secondaryPhone: '+251 22 212 2426',
  email: 'melkaadama2@gmail.com',
  facebook: '@MelkaAdama',
  facebookUrl: 'https://facebook.com/MelkaAdama',
  instagram: '@melkaadama',
  instagramUrl: 'https://instagram.com/melkaadama',
  tiktok: '@melka.adama.hotel',
  tiktokUrl: 'https://tiktok.com/@melka.adama.hotel',
  checkIn: '14:00',
  checkOut: '11:00',
  minCheckInAge: 18,
  totalRooms: 56,
};

export const navigation = [
  { label: 'Home', href: '/' },
  { label: 'Rooms & Suites', href: '/rooms' },
  { label: 'Dining', href: '/dining' },
  { label: 'Health Club & Spa', href: '/wellness' },
  { label: 'Events & Halls', href: '/events' },
  { label: 'Conveniences', href: '/services' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Contact', href: '/contact' },
];

export const verifiedFacilities = [
  {
    id: 'rooms',
    title: '56 Spacious Rooms & Suites',
    subtitle: 'Mountain & City Views',
    description:
      'Choose from Standard Single/Double Rooms, Deluxe Mountain-View Rooms, and Executive Suites equipped with high-speed Wi-Fi, satellite TV, and attentive daily housekeeping.',
    highlights: ['56 Rooms Across 5 Floors', 'Mountain & City Views', 'High-Speed Wi-Fi & Satellite TV', 'Daily Housekeeping'],
    href: '/rooms',
  },
  {
    id: 'dining',
    title: 'Restaurant, Bar & Lounge',
    subtitle: 'Ethiopian & International Cuisine',
    description:
      'Savor traditional Ethiopian dishes like Doro Wat and Adama Special Tibs alongside international favorites, morning breakfast service, Ethiopian coffee ceremonies, and 24-hour room service.',
    highlights: ['Authentic Ethiopian & International', 'Fresh Morning Breakfast', 'Bar & Lounge Selection', 'QR Table & Room Service'],
    href: '/dining',
  },
  {
    id: 'wellness',
    title: 'Health Club & Spa',
    subtitle: 'Fitness, Steam, Sauna & Massage',
    description:
      'Unwind after travel or conferences in our wellness wing featuring a modern fitness center & gym, steam bath, Finnish sauna, and tailored massage therapy packages.',
    highlights: ['Modern Gym & Fitness Center', 'Steam & Sauna Rooms', 'Relaxing Massage Packages', 'Hotel Guest Day Access'],
    href: '/wellness',
  },
  {
    id: 'events',
    title: 'Conference, Meeting & Wedding Halls',
    subtitle: 'Opposite Aba Gadaa Conference Center',
    description:
      'Host workshops, government & NGO retreats, corporate board meetings, and memorable weddings in our multi-purpose halls with full catering and audio-visual support.',
    highlights: ['Conference Hall (Up to 220 Guests)', 'Wedding & Banquet Hall (350 Guests)', 'Executive Meeting Room (45 Seats)', 'Custom Event Catering'],
    href: '/events',
  },
  {
    id: 'conveniences',
    title: 'Thoughtful Guest Conveniences',
    subtitle: '24-Hour Hospitality & Care',
    description:
      'Designed for effortless arrivals and restful stays with a 24-hour front desk, free secure on-site parking, elevator access to all floors, a peaceful landscaped garden, laundry service, and luggage storage.',
    highlights: ['24-Hour Front Desk', 'Free Secure Parking', 'Elevator & Landscaped Garden', 'Laundry & Luggage Storage'],
    href: '/services',
  },
];

export const wellnessServices = [
  {
    category: 'Massages & Body Therapy',
    icon: 'HeartPulse',
    services: [
      {
        name: 'Signature Melka Relaxation Massage',
        duration: '60 min',
        price: 1800,
        description: 'Full-body Swedish & aromatic oil massage tailored to relieve travel fatigue and muscular tension.',
      },
      {
        name: 'Deep Tissue Recovery Massage',
        duration: '60 min',
        price: 2200,
        description: 'Focused therapeutic pressure targeting shoulder, neck, and lower-back stiffness.',
      },
      {
        name: 'Reflexology & Foot Relief',
        duration: '45 min',
        price: 1200,
        description: 'Restorative lower-leg and foot acupressure session ideal after long conference days.',
      },
    ],
  },
  {
    category: 'Steam & Sauna',
    icon: 'Gem',
    services: [
      {
        name: 'Steam & Sauna Wellness Pass',
        duration: '90 min',
        price: 900,
        description: 'Detoxifying herbal steam bath and dry cedar sauna access with fresh towels and hydration.',
      },
      {
        name: 'Steam, Sauna & 60-Min Massage Combo',
        duration: '120 min',
        price: 2500,
        description: 'Complete thermal circuit followed by a soothing 60-minute full-body massage.',
      },
    ],
  },
  {
    category: 'Fitness Center & Gym',
    icon: 'Dumbbell',
    services: [
      {
        name: 'Health Club Gym Access',
        duration: 'Daily Access',
        price: 0,
        description: 'Complimentary for all staying Melka Adama Hotel guests — cardio machines, free weights, and stretching mats.',
      },
      {
        name: 'Visitor Day Gym & Steam Pass',
        duration: 'Full Day',
        price: 1100,
        description: 'Full day access to our fitness center, steam room, and locker facilities for non-resident guests.',
      },
    ],
  },
];

export const experiences = [
  {
    id: 'conference-delegate-stay',
    name: 'Aba Gadaa Delegate Package',
    category: 'Business & Conferences',
    description:
      'Located directly across from Aba Gadaa Conference Center, enjoy seamless stays with high-speed Wi-Fi, morning breakfast, laundry pressing, and evening Health Club access.',
    duration: 'Per Stay',
    price: 5500,
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80',
    includes: [
      'Deluxe Mountain-View Room',
      'Early breakfast service',
      'High-speed Wi-Fi & workspace',
      'Health Club gym access',
      'Free secure parking',
    ],
  },
  {
    id: 'ethiopian-culinary-evening',
    name: 'Authentic Ethiopian Dining & Coffee',
    category: 'Dining',
    description:
      'Celebrate Ethiopian hospitality with traditional Doro Wat or Adama Special Tibs followed by a freshly roasted Ethiopian Coffee Ceremony in our Restaurant & Lounge.',
    duration: '2 Hours',
    price: 1450,
    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
    includes: [
      'Traditional starter & main platter',
      'Freshly roasted Ethiopian coffee ceremony',
      'Tej honey wine or fresh Rift Valley juice',
      'Garden terrace or indoor dining seating',
    ],
  },
  {
    id: 'health-club-renewal',
    name: 'Health Club & Spa Renewal',
    category: 'Wellness',
    description:
      'Recharge mind and body with our complete thermal and bodywork experience combining gym workout, herbal steam, sauna, and a 60-minute massage.',
    duration: '2.5 Hours',
    price: 2500,
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&q=80',
    includes: [
      'Fitness center & gym access',
      'Herbal steam & Finnish sauna',
      '60-minute Signature Melka Massage',
      'Fresh herbal tea & towels',
    ],
  },
  {
    id: 'weekend-family-retreat',
    name: 'Adama Weekend Family Stay',
    category: 'Family',
    description:
      'Gather with loved ones at the gateway of Adama with connecting rooms or our Executive Suite, landscaped garden seating, and Family Plan dining savings.',
    duration: 'Weekend (2+ Nights)',
    price: 9500,
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800&q=80',
    includes: [
      'Spacious Executive Suite (up to 4 guests)',
      '10% Family Plan dining discount',
      'Landscaped garden access',
      'Free secure on-site parking',
    ],
  },
];

export const events = [
  {
    id: 'conferences',
    name: 'Conferences & Workshops',
    icon: 'Presentation',
    description:
      'Positioned right in front of Aba Gadaa Conference Center, our multi-purpose conference halls are ideal for NGO workshops, regional summits, trainings, and corporate retreats.',
    venues: [
      'Aba Gadaa View Conference Hall (Up to 220 guests)',
      'Oromia Executive Meeting Room (Up to 45 seats)',
      'Garden Terrace Breakout Lounge',
    ],
  },
  {
    id: 'weddings',
    name: 'Weddings & Celebrations',
    icon: 'Heart',
    description:
      'Celebrate unforgettable Adama weddings, engagements, and family banquets with custom Ethiopian & international buffet menus, landscaped garden photo backdrops, and attentive event staff.',
    venues: [
      'Melka Wedding & Banquet Hall (Up to 350 guests)',
      'Landscaped Garden Reception Area',
      'Complimentary Bridal Dressing Suite',
    ],
  },
  {
    id: 'corporate-retreats',
    name: 'Corporate Meetings & Retreats',
    icon: 'PartyPopper',
    description:
      'Seamless day-delegate packages featuring projector & sound systems, high-speed Wi-Fi, morning & afternoon tea breaks with Ethiopian coffee, and buffet lunch.',
    venues: [
      'Oromia Executive Meeting Room (45 seats)',
      'Restaurant Private Dining Section',
      'Full-Property Group Room Blocks (56 rooms)',
    ],
  },
];

export const services = [
  {
    category: '24-Hour Guest Reception',
    icon: 'ConciergeBell',
    items: [
      '24-Hour Front Desk',
      'Express Check-in (14:00) & Check-out (11:00)',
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
      'Free Secure On-Site Parking',
      'Elevator Access to All 5 Floors',
      'Peaceful Landscaped Garden',
      '24-Hour Property Security',
      'Mountain & Adama City Views',
      'Minimum Check-in Age: 18+',
    ],
  },
  {
    category: 'Business & Connectivity',
    icon: 'Briefcase',
    items: [
      'High-Speed Wi-Fi Throughout Property',
      'Multi-Purpose Conference & Meeting Halls',
      'Opposite Aba Gadaa Conference Center',
      'In-Room Work Desks',
      'Corporate TIN / VAT Fiscal Invoicing',
      'Chapa & Telebirr Digital Payments',
    ],
  },
  {
    category: 'Dining & Guest Care',
    icon: 'DiningCare',
    items: [
      'Laundry & Garment Pressing Service',
      'Restaurant, Bar & Lounge',
      'Fresh Morning Breakfast Service',
      'Health Club Gym, Steam & Sauna',
      'QR Table & In-Room Dining Ordering',
      'Family Stay & Dining Discount Plans',
    ],
  },
];

export const galleryImages = [
  {
    src: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80',
    category: 'Property',
    alt: 'Melka Adama Hotel landscaped grounds and architecture',
  },
  {
    src: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=800&q=80',
    category: 'Rooms',
    alt: 'Standard Single/Double Room at Melka Adama Hotel',
  },
  {
    src: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800&q=80',
    category: 'Rooms',
    alt: 'Deluxe Mountain-View Room interior',
  },
  {
    src: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800&q=80',
    category: 'Rooms',
    alt: 'Executive Suite living lounge',
  },
  {
    src: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
    category: 'Dining',
    alt: 'Melka Adama Restaurant signature dishes',
  },
  {
    src: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80',
    category: 'Dining',
    alt: 'Restaurant, Bar & Lounge dining hall',
  },
  {
    src: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&q=80',
    category: 'Health Club & Spa',
    alt: 'Health Club & Spa massage and steam sanctuary',
  },
  {
    src: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=800&q=80',
    category: 'Events',
    alt: 'Conference & Wedding Hall setup',
  },
  {
    src: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800&q=80',
    category: 'Property',
    alt: 'Landscaped garden courtyard',
  },
];

export const testimonials = [
  {
    text: 'Staying right across from Aba Gadaa Conference Center made our three-day regional workshop effortless. Clean rooms, reliable Wi-Fi, and wonderful Ethiopian coffee.',
    author: 'Bekele T.',
    location: 'Addis Ababa, Ethiopia',
    rating: 5,
  },
  {
    text: 'True 3-star hospitality in Adama. The staff at the 24-hour front desk were warm and welcoming, and the steam and massage at the Health Club were the highlight of my trip.',
    author: 'Rahel M.',
    location: 'Hawassa, Ethiopia',
    rating: 5,
  },
  {
    text: 'We booked the Executive Suite and enjoyed dinner on the garden terrace. Being able to scan the QR code and pay seamlessly in ETB made our family stay so smooth.',
    author: 'Dawit & Family',
    location: 'Adama, Oromia',
    rating: 5,
  },
];
