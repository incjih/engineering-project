export const CATEGORIES = [
  { key: 'pothole', emoji: '🕳️', label: 'Pothole', color: '#f3e7de', detail: 'Road damage or a broken section of asphalt.' },
  { key: 'lighting', emoji: '💡', label: 'Lighting', color: '#fff0d7', detail: 'A lamp that is out or flickering.' },
  { key: 'bench', emoji: '🪑', label: 'Bench / sign', color: '#e8f2fb', detail: 'Damaged street furniture or signage.' },
  { key: 'graffiti', emoji: '🎨', label: 'Graffiti', color: '#f2e8ff', detail: 'Vandalism or unwanted markings.' },
  { key: 'drain', emoji: '🌊', label: 'Drain', color: '#e5f5ee', detail: 'Blocked or broken drainage.' },
  { key: 'pavement', emoji: '🧱', label: 'Pavement', color: '#fff1e9', detail: 'Broken paving or a trip hazard.' }
];

export const SEED_REPORTS = [
  { id: 1, cat: 'pothole', title: 'Deep pothole on Marszalkowska', address: 'Marszalkowska 28, Srodmiescie', district: 'Srodmiescie', description: 'A deep pothole near the tram stop has been causing bike swerves and near misses. It looks wider after rain and needs a quick patch.', status: 'open', votes: 34, date: '2026-05-12', x: 31, y: 42 },
  { id: 2, cat: 'lighting', title: 'Three street lights out', address: 'Aleje Jerozolimskie 54, Srodmiescie', district: 'Srodmiescie', description: 'Three lamps between the bus stop and the crossing are not working, so the sidewalk gets very dark after sunset.', status: 'review', votes: 21, date: '2026-05-20', x: 22, y: 40 },
  { id: 3, cat: 'bench', title: 'Broken park bench', address: 'Park Lazienkowski, entrance by Agrykola', district: 'Mokotow', description: 'The backrest has detached on one side and the seat is no longer safe to use. It is close to the main walking route.', status: 'fixed', votes: 8, date: '2026-04-30', x: 27, y: 31 },
  { id: 4, cat: 'graffiti', title: 'Spray paint on tunnel wall', address: 'Kasprzaka underpass, Wola', district: 'Wola', description: 'Large graffiti tags cover the north wall of the underpass. The tunnel lighting is also flickering.', status: 'open', votes: 15, date: '2026-06-01', x: 12, y: 39 },
  { id: 5, cat: 'drain', title: 'Blocked drain near Pulawska', address: 'Pulawska 110, Mokotow', district: 'Mokotow', description: 'Storm water drain is clogged with debris. After heavy rain the pavement floods and the water stays for hours.', status: 'review', votes: 42, date: '2026-05-28', x: 34, y: 68 },
  { id: 6, cat: 'pavement', title: 'Sunken slab on Nowy Swiat', address: 'Nowy Swiat 35, Srodmiescie', district: 'Srodmiescie', description: 'A paving slab has sunk and rocks under foot. It is a clear trip hazard, especially at night.', status: 'open', votes: 27, date: '2026-06-10', x: 44, y: 33 },
  { id: 7, cat: 'lighting', title: 'Lamp out by playground', address: 'Jagiellonska 8, Praga', district: 'Praga', description: 'The lamp beside the playground entrance is broken, leaving the path dark for families in the evening.', status: 'fixed', votes: 19, date: '2026-04-15', x: 71, y: 35 },
  { id: 8, cat: 'pothole', title: 'Crater on Gorczewska', address: 'Gorczewska 200, Wola', district: 'Wola', description: 'A massive pothole near the bus bay forces buses to swerve, causing congestion and noisy braking.', status: 'open', votes: 56, date: '2026-06-05', x: 12, y: 22 },
  { id: 9, cat: 'bench', title: 'Missing bench backrest', address: 'Radzyminska 90, Targowek', district: 'Targowek', description: 'The bench backrest is missing entirely. The seat itself remains but the bench is uncomfortable and unsafe for older residents.', status: 'review', votes: 6, date: '2026-05-18', x: 78, y: 54 },
  { id: 10, cat: 'graffiti', title: 'Graffiti on bus shelter', address: 'Pulawska 45 bus stop, Mokotow', district: 'Mokotow', description: 'The shelter glass and frame are covered in tags, which makes timetables hard to read and the stop look neglected.', status: 'fixed', votes: 11, date: '2026-05-02', x: 33, y: 62 }
];
