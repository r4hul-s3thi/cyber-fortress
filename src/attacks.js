// Simulation coordinates are also used for the roads, radar and hit effects.
export const sites = [
  {
    name: 'Internet Gateway',
    x: -3,
    z: 7,
    height: 4.2,
    benefit: 'Route more traffic. Each expansion speeds up incoming customer requests by 10%.',
  },
  {
    name: 'Office HQ',
    x: -1,
    z: -3,
    height: 6.3,
    benefit: 'Hire another team. Earn an extra ₹150 per successful customer request.',
  },
  {
    name: 'App Hub',
    x: -9,
    z: -1,
    height: 3.5,
    benefit: 'Launch another service. Earn an extra ₹350 from each App Hub request.',
  },
  {
    name: 'Data Vault',
    x: 8,
    z: 3,
    height: 3.8,
    benefit: 'Add redundant storage. Reduce future integrity damage by 20% per expansion.',
  },
  {
    name: 'Server Room',
    x: 7,
    z: -5,
    height: 3.3,
    benefit: 'Add computing capacity. Regenerate one extra unit of energy per second.',
  },
];

export const layers = [
  [
    'Firewall',
    'Firewall',
    10000,
    '#37ebff',
    -3,
    4.6,
    2.2,
    'Filters unknown ports and blocklisted IPs at the gateway. Strong against port scans and floods.',
  ],
  [
    'IDS + IPS',
    'Intrusion detection & prevention',
    15000,
    '#52aaff',
    -3,
    2,
    2.7,
    'Twin scanners detect suspicious packets and intercept phishing and malware.',
  ],
  [
    'Identity',
    'IAM + RBAC + MFA',
    22000,
    '#ba95ff',
    0,
    2,
    2.2,
    'Check identities and permissions. Stops stolen credentials, phishing and insider misuse.',
  ],
  [
    'Endpoint',
    'EDR + Patching + Encryption',
    30000,
    '#46ebad',
    -1,
    -3,
    6.7,
    'Isolate compromised workstations. Shield employees from malware and ransomware.',
  ],
  [
    'App Security',
    'Secure Coding + SAST/DAST + WAF',
    40000,
    '#f992ee',
    -9,
    -1,
    4,
    'Scan code and inspect requests to block SQL injection and API abuse.',
  ],
  [
    'Data Security',
    'Data Encryption + Access Control + Backup',
    50000,
    '#ffbf56',
    8,
    3,
    4.3,
    'Protect stored records and stop leaks. Restore 3 integrity per level after each wave.',
  ],
  [
    'SIEM',
    'Security information & event management',
    62000,
    '#62dfff',
    2.4,
    6.7,
    3.4,
    'Correlate threat logs, flag unusual activity and accelerate all defenses by 8% per level.',
  ],
  [
    'Recovery',
    'Incident Response + Disaster Recovery',
    75000,
    '#ff8979',
    9,
    -1,
    2.5,
    'Contain active threats and recover 6 health and integrity per level on a breach. Recharges in 18 seconds.',
  ],
].map(([name, title, cost, color, x, z, height, description], id) => ({
  id,
  name,
  title,
  cost,
  color,
  x,
  z,
  height,
  description,
}));

// Target site, specialist layers, health and integrity damage, relative resilience.
export const threats = [
  ['Port Scan', 1, [0, 1], 6, 1, 1],
  ['Phishing', 1, [1, 2], 7, 3, 1.03],
  ['Credential Stuffing', 2, [2, 0], 6, 6, 1.08],
  ['Malware', 1, [3, 1], 10, 3, 1.1],
  ['Ransomware', 1, [3, 5], 12, 7, 1.18],
  ['SQL Injection', 2, [4, 5], 5, 10, 1.13],
  ['API Abuse', 2, [4, 0], 9, 5, 1.09],
  ['Insider Misuse', 3, [2, 6], 6, 11, 1.12],
  ['DDoS', 2, [0, 7], 13, 3, 0.92],
  ['Data Exfiltration', 3, [5, 6, 7], 6, 14, 1.2],
  ['Mega-Breach', 3, [6, 7], 100, 100, 5],
].map(([name, target, counters, damage, leak, hp], id) => ({
  id,
  name,
  target,
  counters,
  damage,
  leak,
  hp,
}));

export const waves = [
  [25, 10, [0]],
  [27, 14, [1, 0]],
  [29, 18, [2, 1, 0]],
  [31, 22, [3, 2, 1, 0]],
  [33, 26, [4, 3, 2, 0]],
  [35, 31, [5, 6, 4, 1]],
  [37, 36, [7, 5, 4, 2, 3]],
  [39, 42, [8, 6, 7, 0, 3]],
  [42, 49, [9, 8, 7, 5, 4]],
  [45, 56, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]],
].map(([seconds, count, types], i) => ({ seconds, count, types, strength: 14 + 6 * i + 1.18 * i * i }));

export const difficulty = {
  Easy: { hp: 0.77, damage: 0.65, income: 1.18 },
  Normal: { hp: 1, damage: 1, income: 1 },
  Hard: { hp: 1.22, damage: 1.18, income: 0.94 },
};

export const paths = [
  null,
  [
    [0, 0],
    [-1, 0],
    [-1, -3],
  ],
  [
    [-8, 2],
    [-9, 1],
    [-9, -1],
  ],
  [
    [4, 2],
    [5, 3],
    [8, 3],
  ],
].map((tail, index) => {
  if (!tail) return null;
  const points = [[-3, 7], [-3, 2], ...(index === 2 ? [] : [[0, 2]]), ...tail];
  let length = 0;
  return points.map(([x, z], i) => {
    if (i) length += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
    return { x, z, length };
  });
});

export function locate(p) {
  // Hostile packets approach in the air before entering the campus network.
  const progress = p.enemy ? (p.progress - 0.32) / 0.68 : p.progress;
  if (progress < 0) {
    const f = -progress / 0.32;
    p.x = -3 - 9 * f;
    p.z = 7 + f;
    p.y = 2.7 + Math.sin(f * Math.PI) * 1.6;
    return;
  }
  p.y = p.enemy ? 1 + 1.7 * Math.max(0, 1 - progress * 6) : 0.63;
  const route = paths[p.target],
    d = progress * route.at(-1).length;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i];
    if (d <= b.length) {
      const f = (d - a.length) / (b.length - a.length);
      p.x = a.x + (b.x - a.x) * f;
      p.z = a.z + (b.z - a.z) * f;
      return;
    }
  }
}

export function randomIncident() {
  const choices = [
    [
      'New device login',
      'At 3:12 AM, a new device requested access to payroll. The employee is travelling.',
      [
        ['Allow', 'Gain ₹3,000 in sales, lose 12 integrity.', { cash: 3000, data: -12 }],
        ['Challenge with MFA', 'Spend ₹2,000 to verify. Gain 8 reputation.', { cash: -2000, rep: 8 }],
        ['Block', 'The employee misses a deadline. Lose 5 reputation.', { rep: -5 }],
      ],
    ],
    [
      'Emergency patch',
      'A vendor just released a critical fix. A restart will interrupt customer sessions.',
      [
        ['Schedule downtime', 'Lose 6 reputation, restore 12 health.', { rep: -6, health: 12 }],
        [
          'Hot patch',
          'Pay ₹4,000. Restore 15 health and 5 integrity.',
          { cash: -4000, health: 15, data: 5 },
        ],
        ['Delay the update', 'Keep ₹5,000 in orders. Lose 9 health.', { cash: 5000, health: -9 }],
      ],
    ],
    [
      'Backup failure',
      'A storage node dropped offline. Your last snapshot is incomplete.',
      [
        ['Rebuild snapshot', 'Spend ₹3,500 to restore 15 integrity.', { cash: -3500, data: 15 }],
        ['Pause sync', 'Lose 5 reputation to restore 5 integrity.', { rep: -5, data: 5 }],
        ['Keep serving traffic', 'Earn ₹4,000, lose 8 integrity.', { cash: 4000, data: -8 }],
      ],
    ],
  ];
  const [title, body, options] = choices[Math.floor(Math.random() * choices.length)];
  return { title, body, options };
}
