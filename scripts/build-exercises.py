"""Builds src/data/exerciseLibrary.json from the exercises-dataset project (text only, MIT license).

Usage: python scripts/build-exercises.py exercises.json
where exercises.json is data/exercises.json from https://github.com/hasaneyldrm/exercises-dataset

Each row: [number, name, target, equipment, [other muscles], [steps], 1 if it's a stretch]
"""
import json
import re
import sys
from pathlib import Path

EQUIPMENT = {
    'barbell': 'Barbell', 'olympic barbell': 'Barbell', 'trap bar': 'Barbell', 'ez barbell': 'Barbell',
    'dumbbell': 'Dumbbells', 'cable': 'Cable', 'smith machine': 'Smith machine', 'kettlebell': 'Kettlebell',
    'leverage machine': 'Machine', 'sled machine': 'Machine', 'upper body ergometer': 'Machine', 'skierg machine': 'Machine',
    'stationary bike': 'Machine', 'elliptical machine': 'Machine', 'stepmill machine': 'Machine',
    'body weight': 'Bodyweight', 'weighted': 'Bodyweight', 'assisted': 'Bodyweight',
    'band': 'Bands', 'resistance band': 'Bands',
}
MUSCLES = {
    'pectorals': 'Chest', 'serratus anterior': 'Serratus', 'lats': 'Lats', 'latissimus dorsi': 'Lats', 'upper back': 'Upper back',
    'spine': 'Lower back', 'traps': 'Traps', 'trapezius': 'Traps', 'levator scapulae': 'Neck', 'sternocleidomastoid': 'Neck',
    'delts': 'Shoulders', 'deltoids': 'Shoulders', 'rear deltoids': 'Rear shoulders', 'quadriceps': 'Quads',
    'abductors': 'Outer hips', 'adductors': 'Inner thighs', 'abdominals': 'Abs', 'cardiovascular system': 'Heart and lungs',
    'back': 'Back', 'groin': 'Inner thighs', 'grip muscles': 'Grip',
}
TYPOS = [
    ('в°', '°'), ('keens', 'knees'), ('squad stretch', 'quad stretch'), ('peacher', 'preacher'), ('revers grip', 'reverse grip'), ('revers wrist', 'reverse wrist'),
    ('revers fly', 'reverse fly'), ('row_shoulder', 'row'), (' (male)', ''), (' (female)', ''), ('flyes', 'fly'),
]


def muscle(m):
    return MUSCLES.get(m, m[:1].upper() + m[1:])


def name(e):
    n = e['name'].strip()
    for a, b in TYPOS:
        n = n.replace(a, b)
    n = re.sub(r'^lever ', 'machine ', n)
    n = re.sub(r'\s*v\. ?(\d)', r' (version \1)', n)
    return n[:1].upper() + n[1:]


def row(e):
    target = muscle(e['target'])
    others = []
    for m in (muscle(x) for x in e.get('secondary_muscles', [])):
        if m != target and m not in others:
            others.append(m)
    steps = [s.strip() for s in e['instruction_steps']['en'] if not re.match(r'(then )?repeat (for|the)|repeat\b.*(repetitions|reps)', s.strip(), re.I)]
    equipment = EQUIPMENT.get(e['equipment'], 'Other')
    if e['equipment'] == 'assisted' and re.search(r'pull-?up|chin|dip', e['name']):
        equipment = 'Machine'
    stretch = bool(re.search(r'stretch|\bpose\b|^roll\b|\broller\b', e['name'])) or e['equipment'] == 'roller'
    return [e['id'], name(e), target, equipment, others[:4], steps, int(stretch)]


data = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
rows = [row(e) for e in data]
out = Path(__file__).resolve().parent.parent / 'src' / 'data' / 'exerciseLibrary.json'
out.write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]\n', encoding='utf-8')
print(len(rows), 'exercises,', out.stat().st_size // 1024, 'KB,', sum(r[6] for r in rows), 'stretches')
