// Demo data for the three sample tenants. Passwords here are TEST values for the
// demo environment only; they are hashed with bcrypt before they reach the database.
// Note: alex@example.com exists in Aster AND Northstar with different passwords.

export type SeedUser = {
  email: string;
  name: string;
  role: 'user_admin' | 'user';
  password: string;
  title: string;
  department: string;
};

export type SeedCompany = {
  code: string;
  name: string;
  tagline: string;
  industry: string;
  itemSingular: string;
  itemPlural: string;
  supportEmail: string;
  sortOrder: number;
  branding: { logo: string; primary: string; secondary: string; accent: string; surface: string };
  features: Record<'wishlist' | 'item_pricing' | 'task_assignment' | 'reports', boolean>;
  departments: string[];
  categories: string[];
  users: SeedUser[];
  items: Array<{
    title: string;
    description: string;
    category: string;
    status?: string;
    priority?: 'low' | 'medium' | 'high';
    price?: number;
    stock?: number;
    dueInDays?: number;
    assignee?: string; // email
    attributes?: Record<string, unknown>;
  }>;
};

export const platformAdmins = [
  { email: 'super@nexora.example', name: 'Ananya Rao', role: 'super_admin', password: 'Nexora#Super26' },
  { email: 'ops@nexora.example', name: 'Daniel Brooks', role: 'org_admin', password: 'Nexora#Ops26' },
] as const;

export const companies: SeedCompany[] = [
  {
    code: 'ASTER',
    name: 'Aster Retail',
    tagline: 'Curated goods, beautifully delivered',
    industry: 'Retail & E-commerce',
    itemSingular: 'Product',
    itemPlural: 'Products',
    supportEmail: 'care@aster.example',
    sortOrder: 1,
    branding: { logo: 'aster', primary: '#7A1E3A', secondary: '#E8C9A0', accent: '#C2496D', surface: '#FBF5F2' },
    features: { wishlist: true, item_pricing: true, task_assignment: false, reports: false },
    departments: ['Merchandising', 'Store Operations', 'Customer Care'],
    categories: ['Audio', 'Home', 'Accessories', 'Wearables'],
    users: [
      { email: 'priya@aster.example', name: 'Priya Sharma', role: 'user_admin', password: 'Aster#Admin26', title: 'Store Manager', department: 'Store Operations' },
      { email: 'alex@example.com', name: 'Alex Morgan', role: 'user', password: 'Aster#Alex26', title: 'Merchandiser', department: 'Merchandising' },
      { email: 'leo@aster.example', name: 'Leo Fernandes', role: 'user', password: 'Aster#Leo26', title: 'Care Associate', department: 'Customer Care' },
    ],
    items: [
      { title: 'Aura Wireless Headphones', description: 'Over-ear, active noise cancelling, 40-hour battery and plush memory-foam cushions.', category: 'Audio', price: 189.0, stock: 42 },
      { title: 'Lumen Smart Speaker', description: 'Room-filling 360° sound with a warm fabric finish and voice assistant built in.', category: 'Audio', price: 129.0, stock: 18 },
      { title: 'Pebble Earbuds Pro', description: 'Pocket-sized earbuds with adaptive EQ and wireless charging case.', category: 'Audio', price: 149.0, stock: 64 },
      { title: 'Velvet Throw Blanket', description: 'Heavyweight cotton velvet in deep burgundy, 130 × 170 cm.', category: 'Home', price: 74.0, stock: 27 },
      { title: 'Stoneware Pour-Over Set', description: 'Hand-glazed dripper, carafe and two cups for the slow-coffee ritual.', category: 'Home', price: 58.0, stock: 33 },
      { title: 'Amber Glass Diffuser', description: 'Ultrasonic aroma diffuser with soft ambient light and auto-off.', category: 'Home', price: 46.0, stock: 51 },
      { title: 'Linen Bedding Set', description: 'Stone-washed French linen duvet cover with two pillowcases.', category: 'Home', price: 219.0, stock: 9 },
      { title: 'Leather Card Holder', description: 'Full-grain Italian leather, holds six cards, gold foil monogram option.', category: 'Accessories', price: 39.0, stock: 120 },
      { title: 'Weekender Duffle', description: 'Water-resistant waxed canvas with leather handles and shoe pocket.', category: 'Accessories', price: 165.0, stock: 14 },
      { title: 'Silk Twill Scarf', description: 'Hand-rolled edges, 90 × 90 cm, botanical print in champagne tones.', category: 'Accessories', price: 85.0, stock: 22 },
      { title: 'Minimal Desk Organizer', description: 'Walnut and brass tray for pens, cards and a phone stand.', category: 'Accessories', price: 49.0, stock: 0 },
      { title: 'Pulse Fitness Band', description: 'Heart-rate, sleep and SpO2 tracking with a 10-day battery.', category: 'Wearables', price: 99.0, stock: 75 },
      { title: 'Orbit Smartwatch', description: 'AMOLED display, titanium case, GPS and contactless payments.', category: 'Wearables', price: 329.0, stock: 12 },
      { title: 'Halo Smart Ring', description: 'Ceramic sleep and readiness tracker, water-resistant to 100 m.', category: 'Wearables', price: 279.0, stock: 6 },
      { title: 'Studio Monitor Speakers', description: 'Pair of bookshelf monitors with balanced sound for music and film.', category: 'Audio', price: 349.0, stock: 8 },
      { title: 'Ceramic Table Lamp', description: 'Matte ivory base with linen shade and dimmable warm bulb.', category: 'Home', price: 112.0, stock: 19 },
      { title: 'Travel Tech Pouch', description: 'Structured organizer for cables, chargers and a power bank.', category: 'Accessories', price: 34.0, stock: 88 },
      { title: 'Noise-Free Sleep Buds', description: 'Ultra-soft buds with masking sounds designed for side sleepers.', category: 'Audio', price: 169.0, stock: 25 },
      { title: 'Marble Coaster Set', description: 'Four honed marble coasters with cork backing.', category: 'Home', price: 29.0, stock: 140 },
      { title: 'Everyday Tote', description: 'Pebbled leather tote with laptop sleeve and magnetic closure.', category: 'Accessories', price: 198.0, stock: 11 },
      { title: 'Kids Smart Watch', description: 'Location sharing, calling and school mode in a durable case.', category: 'Wearables', price: 119.0, stock: 30 },
      { title: 'Vinyl Turntable', description: 'Belt-drive turntable with built-in preamp and Bluetooth out.', category: 'Audio', price: 259.0, stock: 7 },
      { title: 'Scented Candle Trio', description: 'Fig, amber and cedar candles poured in reusable glass.', category: 'Home', price: 42.0, stock: 60 },
      { title: 'Polarized Sunglasses', description: 'Acetate frames with UV400 polarized lenses and case.', category: 'Accessories', price: 135.0, stock: 17 },
    ],
  },
  {
    code: 'NORTH',
    name: 'Northstar Operations',
    tagline: 'Every task, on course',
    industry: 'Business Operations',
    itemSingular: 'Task',
    itemPlural: 'Tasks',
    supportEmail: 'help@northstar.example',
    sortOrder: 2,
    branding: { logo: 'northstar', primary: '#0F3D3E', secondary: '#D4A84B', accent: '#2E8B83', surface: '#F3F7F6' },
    features: { wishlist: false, item_pricing: false, task_assignment: true, reports: false },
    departments: ['Logistics', 'Facilities', 'Finance', 'IT'],
    categories: ['Logistics', 'Facilities', 'Finance', 'IT'],
    users: [
      { email: 'ravi@northstar.example', name: 'Ravi Kumar', role: 'user_admin', password: 'North#Admin26', title: 'Operations Lead', department: 'Logistics' },
      { email: 'alex@example.com', name: 'Alex Morgan', role: 'user', password: 'North#Alex26', title: 'Coordinator', department: 'Facilities' },
      { email: 'meera@northstar.example', name: 'Meera Iyer', role: 'user', password: 'North#Meera26', title: 'Analyst', department: 'Finance' },
    ],
    items: [
      { title: 'Confirm Q1 freight contracts', description: 'Review renewal terms with the three primary carriers and flag rate changes above 5%.', category: 'Logistics', status: 'in_progress', priority: 'high', dueInDays: 2, assignee: 'ravi@northstar.example' },
      { title: 'Warehouse B safety audit', description: 'Walk-through with the safety officer; check extinguishers, exits and racking labels.', category: 'Facilities', status: 'todo', priority: 'high', dueInDays: 4, assignee: 'alex@example.com' },
      { title: 'Reconcile November invoices', description: 'Match supplier invoices to purchase orders and resolve the 12 open variances.', category: 'Finance', status: 'in_progress', priority: 'medium', dueInDays: 3, assignee: 'meera@northstar.example' },
      { title: 'Rotate VPN certificates', description: 'Certificates expire at month end. Schedule rotation during the Sunday window.', category: 'IT', status: 'todo', priority: 'high', dueInDays: 6 },
      { title: 'Plan holiday shift roster', description: 'Draft coverage for 23 Dec – 2 Jan and share with team leads for sign-off.', category: 'Logistics', status: 'todo', priority: 'medium', dueInDays: 5, assignee: 'alex@example.com' },
      { title: 'Replace lobby lighting', description: 'Swap remaining fluorescent fittings with LED panels; vendor quote approved.', category: 'Facilities', status: 'done', priority: 'low', dueInDays: -3, assignee: 'alex@example.com' },
      { title: 'Budget variance report', description: 'Prepare monthly variance commentary for the leadership review.', category: 'Finance', status: 'todo', priority: 'medium', dueInDays: 8, assignee: 'meera@northstar.example' },
      { title: 'Laptop refresh – Finance team', description: 'Image and deliver six new laptops; collect and wipe old devices.', category: 'IT', status: 'in_progress', priority: 'medium', dueInDays: 7 },
      { title: 'Optimise delivery routes', description: 'Use last quarter data to reduce average route length in the north zone.', category: 'Logistics', status: 'todo', priority: 'low', dueInDays: 14, assignee: 'ravi@northstar.example' },
      { title: 'HVAC maintenance visit', description: 'Quarterly service for floors 2–4; confirm access with building management.', category: 'Facilities', status: 'done', priority: 'medium', dueInDays: -6 },
      { title: 'Vendor onboarding checklist', description: 'Create a standard checklist for new suppliers including KYC and bank checks.', category: 'Finance', status: 'done', priority: 'low', dueInDays: -2, assignee: 'meera@northstar.example' },
      { title: 'Backup restore drill', description: 'Restore last Friday\'s backup to staging and document recovery time.', category: 'IT', status: 'todo', priority: 'high', dueInDays: 3 },
      { title: 'Dock door repair', description: 'Door 4 sensor is faulty; raise ticket with maintenance contractor.', category: 'Facilities', status: 'in_progress', priority: 'high', dueInDays: 1, assignee: 'alex@example.com' },
      { title: 'Fuel card audit', description: 'Check fuel card statements against trip logs for October and November.', category: 'Finance', status: 'todo', priority: 'medium', dueInDays: 10 },
      { title: 'Inventory cycle count', description: 'Count fast-moving SKUs in zones A and C and post adjustments.', category: 'Logistics', status: 'done', priority: 'medium', dueInDays: -1, assignee: 'ravi@northstar.example' },
      { title: 'Wi-Fi coverage survey', description: 'Map dead zones in the warehouse and propose access point placement.', category: 'IT', status: 'todo', priority: 'low', dueInDays: 12 },
      { title: 'Fire drill coordination', description: 'Schedule the semi-annual drill and brief floor wardens.', category: 'Facilities', status: 'todo', priority: 'medium', dueInDays: 9 },
      { title: 'Courier SLA review', description: 'Compare on-time delivery rates for last-mile partners and escalate misses.', category: 'Logistics', status: 'in_progress', priority: 'medium', dueInDays: 4 },
      { title: 'Expense policy update', description: 'Update travel per-diem rates and circulate the revised policy.', category: 'Finance', status: 'todo', priority: 'low', dueInDays: 15 },
      { title: 'Access badge cleanup', description: 'Deactivate badges for leavers and reissue for contractors.', category: 'IT', status: 'done', priority: 'medium', dueInDays: -4 },
      { title: 'Pallet supplier tender', description: 'Collect three quotes for recycled pallets and compare lead times.', category: 'Logistics', status: 'todo', priority: 'medium', dueInDays: 11 },
      { title: 'Meeting room AV fix', description: 'Room 3B display drops signal intermittently; test cables and dock.', category: 'IT', status: 'todo', priority: 'low', dueInDays: 5, assignee: 'alex@example.com' },
    ],
  },
  {
    code: 'VERTEX',
    name: 'Vertex Learning',
    tagline: 'Rise to your next level',
    industry: 'Education & Training',
    itemSingular: 'Course',
    itemPlural: 'Courses',
    supportEmail: 'learn@vertex.example',
    sortOrder: 3,
    branding: { logo: 'vertex', primary: '#2E1A5E', secondary: '#9F8CF0', accent: '#6C4FD6', surface: '#F6F4FD' },
    features: { wishlist: false, item_pricing: false, task_assignment: false, reports: true },
    departments: ['Curriculum', 'Learner Success', 'Faculty'],
    categories: ['Design', 'Engineering', 'Leadership', 'Data'],
    users: [
      { email: 'sara@vertex.example', name: 'Sara Thomas', role: 'user_admin', password: 'Vertex#Admin26', title: 'Academic Director', department: 'Curriculum' },
      { email: 'john@vertex.example', name: 'John Mathew', role: 'user', password: 'Vertex#John26', title: 'Instructor', department: 'Faculty' },
    ],
    items: [
      { title: 'Foundations of UX Design', description: 'Research, journeys and wireframes: a practical first course in user experience.', category: 'Design', status: 'active', attributes: { level: 'Beginner', hours: 12, enrolled: 248, rating: 4.8 } },
      { title: 'Design Systems in Practice', description: 'Build tokens, components and documentation that scale across teams.', category: 'Design', status: 'active', attributes: { level: 'Intermediate', hours: 9, enrolled: 131, rating: 4.7 } },
      { title: 'Modern TypeScript', description: 'Types, generics and patterns for safer application code.', category: 'Engineering', status: 'active', attributes: { level: 'Intermediate', hours: 14, enrolled: 312, rating: 4.9 } },
      { title: 'React Native from Zero', description: 'Ship a cross-platform mobile app with Expo, routing and native APIs.', category: 'Engineering', status: 'active', attributes: { level: 'Beginner', hours: 16, enrolled: 405, rating: 4.8 } },
      { title: 'Leading Remote Teams', description: 'Rituals, feedback and trust for distributed teams.', category: 'Leadership', status: 'active', attributes: { level: 'Intermediate', hours: 6, enrolled: 97, rating: 4.6 } },
      { title: 'SQL for Analysts', description: 'Joins, window functions and query thinking for everyday analysis.', category: 'Data', status: 'active', attributes: { level: 'Beginner', hours: 10, enrolled: 276, rating: 4.7 } },
      { title: 'Storytelling with Data', description: 'Turn analysis into clear charts and narratives that drive decisions.', category: 'Data', status: 'active', attributes: { level: 'Intermediate', hours: 7, enrolled: 188, rating: 4.9 } },
      { title: 'Coaching Conversations', description: 'Practical frameworks for 1:1s, growth plans and difficult talks.', category: 'Leadership', status: 'draft', attributes: { level: 'Advanced', hours: 5, enrolled: 0, rating: 0 } },
      { title: 'Cloud Architecture Basics', description: 'Compute, storage, networking and cost in plain language.', category: 'Engineering', status: 'active', attributes: { level: 'Beginner', hours: 11, enrolled: 164, rating: 4.5 } },
      { title: 'Motion Design for Apps', description: 'Purposeful animation, easing and micro-interactions.', category: 'Design', status: 'active', attributes: { level: 'Advanced', hours: 8, enrolled: 73, rating: 4.8 } },
      { title: 'Machine Learning Primer', description: 'Models, evaluation and pitfalls explained without heavy maths.', category: 'Data', status: 'active', attributes: { level: 'Intermediate', hours: 13, enrolled: 221, rating: 4.6 } },
      { title: 'Strategic Thinking', description: 'Frame problems, weigh options and communicate decisions.', category: 'Leadership', status: 'active', attributes: { level: 'Advanced', hours: 6, enrolled: 84, rating: 4.7 } },
      { title: 'API Design Essentials', description: 'REST resources, pagination, errors and versioning done right.', category: 'Engineering', status: 'active', attributes: { level: 'Intermediate', hours: 8, enrolled: 143, rating: 4.8 } },
      { title: 'Accessibility for Designers', description: 'Contrast, semantics and inclusive patterns for every user.', category: 'Design', status: 'draft', attributes: { level: 'Intermediate', hours: 5, enrolled: 0, rating: 0 } },
      { title: 'Dashboards that Matter', description: 'Choose the right metrics and layouts for decision makers.', category: 'Data', status: 'active', attributes: { level: 'Beginner', hours: 6, enrolled: 119, rating: 4.5 } },
      { title: 'First-time Manager Bootcamp', description: 'The first 90 days as a manager: priorities, people and pitfalls.', category: 'Leadership', status: 'active', attributes: { level: 'Beginner', hours: 9, enrolled: 156, rating: 4.9 } },
      { title: 'Secure Coding Practices', description: 'OWASP risks and the habits that prevent them.', category: 'Engineering', status: 'active', attributes: { level: 'Advanced', hours: 10, enrolled: 92, rating: 4.7 } },
      { title: 'Python for Data', description: 'pandas, notebooks and clean analysis workflows.', category: 'Data', status: 'archived', attributes: { level: 'Beginner', hours: 15, enrolled: 389, rating: 4.6 } },
    ],
  },
];
