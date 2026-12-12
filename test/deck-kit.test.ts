import { describe, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const BUILD = join(import.meta.dir, '..', 'src', 'agents', 'skills', 'decks', 'build.py');

function glb(names: string[]) {
  const text = JSON.stringify({ asset: { version: '2.0' }, nodes: names.map((name, mesh) => ({ name, mesh })), meshes: names.map(() => ({ primitives: [] })) });
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
  const header = Buffer.alloc(20);
  header.write('glTF', 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(20 + json.length, 8); header.writeUInt32LE(json.length, 12); header.write('JSON', 16);
  return Buffer.concat([header, json]);
}

async function build(deck: object, env: Record<string, string> = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'switchyard-deck-'));
  await mkdir(join(dir, 'models'));
  await writeFile(join(dir, 'models', 'heart.glb'), glb(['Left_Ventricle', 'Aorta']));
  await writeFile(join(dir, 'deck.json'), JSON.stringify(deck));
  const run = Bun.spawnSync(['python3', BUILD, 'build', join(dir, 'deck.json')], { env: { ...process.env, ...env } });
  return { dir, code: run.exitCode, report: JSON.parse(run.stdout.toString()) };
}

const topic = (parts: object) => ({ type: 'topic', title: 'Two pumps side by side', points: ['The left ventricle pumps into the aorta [hall]'], model: { src: 'models/heart.glb', credit: 'Heart, NIH 3D, Public Domain', parts }, tour: [{ title: 'Out to the body', text: 'x [hall]', parts: ['aorta'], predict: { question: 'Where does it go?', options: ['Lungs', 'Body'], answer: 1 } }] });

describe('science deck kit', () => {
  test('keeps deck text from closing the script that carries it', async () => {
    const hostile = '</script><script>alert(1)</script><!--';
    const { dir, code, report } = await build({ title: 'Heart', pptx: false, sources: { hall: `Hall ${hostile}` }, slides: [{ type: 'title', title: hostile }, topic({ 'left.?ventricle': { label: 'Left ventricle' } }), { type: 'sources' }] });
    expect(report.problems).toEqual([]);
    expect(code).toBe(0);
    const html = await readFile(join(dir, 'deck.html'), 'utf8');
    expect(html).not.toContain('<script>alert(1)');
    expect(html).not.toContain('</script><!--');
    expect(html).toContain('\\u003c/script>\\u003cscript>alert(1)');
    await rm(dir, { recursive: true, force: true });
  });

  test('writes UTF-8 reports and pages where the console and files default to a Windows code page', async () => {
    const deck = { title: 'Сердце — heart', pptx: false, sources: { hall: 'Hall (2020). Физиология → heart.' }, slides: [{ type: 'title' }, topic({ 'left.?ventricle': { label: 'Левый желудочек' } }), { type: 'sources' }] };
    const { dir, code, report } = await build(deck, { PYTHONIOENCODING: 'cp1252', PYTHONUTF8: '0', LC_ALL: 'C' });
    expect(report.problems).toEqual([]);
    expect(code).toBe(0);
    expect(await readFile(join(dir, 'deck.html'), 'utf8')).toContain('Сердце — heart');
    expect(await readFile(join(dir, 'topics', '02-two-pumps-side-by-side.html'), 'utf8')).toContain('Левый желудочек');
    await rm(dir, { recursive: true, force: true });
  });

  test('asks for a prediction step with a valid answer', async () => {
    const plain = topic({ aorta: {} });
    const broken = { ...topic({ aorta: {} }), tour: [{ title: 'Out', text: 'x [hall]', parts: ['aorta'], predict: { question: 'Where?', options: ['Lungs'], answer: 3 } }] };
    for (const [slide, message] of [[{ ...plain, tour: [{ title: 'Out', text: 'x [hall]', parts: ['aorta'] }] }, 'no tour step asks the audience to predict first'], [broken, 'tour step 1 predict needs a question, 2-4 options and the index of the right one']] as const) {
      const { dir, report } = await build({ title: 'Heart', sources: { hall: 'Hall (2020).' }, slides: [slide, { type: 'sources' }] });
      await rm(dir, { recursive: true, force: true });
      expect(report.problems).toContain(`slide 1: ${message}`);
    }
  });

  test('turns a BodyParts3D organ into one model with a named mesh per structure', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'switchyard-bp3d-'));
    try {
      const cache = join(dir, 'cache', 'switchyard-decks', 'bp3d');
      await mkdir(cache, { recursive: true });
      await writeFile(join(cache, 'partof_element_parts.txt'), 'concept id\tname\telement file id\nFMA7088\theart\tFJ1\nFMA7088\theart\tFJ2\nFMA1\tliver\tFJ3\n');
      await writeFile(join(cache, 'partof_inclusion_relation_list.txt'), 'parent id\n');
      const obj = (name: string) => `# English name : ${name}\nv 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3 4\n`;
      const zip = Bun.spawnSync(['python3', '-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('p/FJ1.obj',sys.argv[2]);z.writestr('p/FJ2.obj',sys.argv[3]);z.close()`, join(cache, 'partof_BP3D_4.0_obj_99.zip'), obj('Mitral valve'), obj('Aorta')]);
      expect(zip.exitCode).toBe(0);
      const run = Bun.spawnSync(['python3', BUILD, 'fetch', 'bp3d', 'heart'], { cwd: dir, env: { ...process.env, XDG_CACHE_HOME: join(dir, 'cache') } });
      const report = JSON.parse(run.stdout.toString());
      expect(report.names).toEqual(['aorta', 'mitral valve']);
      expect(report.credit).toContain('CC Attribution 4.0');
      expect(report.warning).toBeUndefined();
      const parts = Bun.spawnSync(['python3', BUILD, 'parts', join(dir, 'models', 'heart.glb')]).stdout.toString().trim().split('\n');
      expect(parts).toEqual(['mitral valve', 'aorta']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test('builds a deck and one self-contained page per topic', async () => {
    const { dir, code, report } = await build({ title: 'Heart', pptx: false, sources: { hall: 'Hall (2020). Physiology.' }, slides: [{ type: 'title' }, topic({ 'left.?ventricle': { label: 'Left ventricle' } }), { type: 'sources' }] });
    try {
      expect(report.problems).toEqual([]);
      expect(code).toBe(0);
      expect(report.written).toEqual(['deck.html', 'topics/02-two-pumps-side-by-side.html']);
      const page = await readFile(join(dir, 'topics', '02-two-pumps-side-by-side.html'), 'utf8');
      expect(page).toContain('<body class="topic">');
      expect(page).toContain('"models/heart.glb": "Z2xURg');
      expect(page).not.toContain('__DECK__');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test('reports unsourced numbers, unknown sources and part names the model does not have', async () => {
    const { dir, code, report } = await build({ title: 'Heart', sources: {}, slides: [{ type: 'claim', title: 'It beats 100,000 times a day', points: ['see [nobody]'], image: { src: 'models/heart.glb' } }, topic({ 'mitral': {} }), { type: 'claim', title: 'Words only', points: ['A plain line.'] }] });
    try {
      expect(code).toBe(1);
      expect(report.problems.join('\n')).toContain('slide 1: number without a source');
      expect(report.problems.join('\n')).toContain("part pattern 'mitral' matches no mesh; names: Left_Ventricle, Aorta");
      expect(report.problems).toContain('unknown source [nobody]');
      expect(report.problems).toContain('no sources slide');
      expect(report.problems).toContain('slide 1: image has no credit (author, license, source)');
      expect(report.problems).toContain('slide 3: text only; add a picture (build.py images) or a chart');
      expect(report.problems.join('\n')).not.toContain('predict');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test.if(Boolean(Bun.which('uv')))('writes the same deck as an editable PowerPoint file', async () => {
    const { dir, report } = await build({ title: 'Heart', sources: { hall: 'Hall (2020). Physiology.' }, slides: [{ type: 'title' }, { type: 'claim', title: 'Two pumps work side by side', points: ['The left one is stronger [hall]'], chart: { categories: ['Left', 'Right'], series: [{ name: 'mmHg', values: [120, 25] }], highlight: 0 } }, { type: 'sources' }] });
    try {
      expect(report.written).toContain('deck.pptx');
      const read = Bun.spawnSync(['python3', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(len([n for n in z.namelist() if n.startswith("ppt/slides/slide")]), any(n.startswith("ppt/charts/") for n in z.namelist()), "Two pumps work side by side" in z.read("ppt/slides/slide2.xml").decode())', join(dir, 'deck.pptx')]);
      expect(read.stdout.toString().trim()).toBe('3 True True');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 120000);

  test('lists the styles and writes a gallery that previews each one', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'switchyard-styles-'));
    try {
      const run = Bun.spawnSync(['python3', BUILD, 'styles', dir]);
      const styles = JSON.parse(run.stdout.toString()) as Array<{ id: string; name: string; category: string; description: string }>;
      expect(styles.map(style => style.id)).toContain('atlas');
      expect(styles.length).toBeGreaterThanOrEqual(6);
      for (const style of styles) expect(style.name && style.category && style.description).toBeTruthy();
      const gallery = await readFile(join(dir, 'styles.html'), 'utf8');
      for (const style of styles) expect(gallery).toContain(style.name);
      expect(gallery).not.toContain('__DECK__');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test('applies the chosen style and lets the deck theme override its colors', async () => {
    const styles = JSON.parse(await readFile(join(import.meta.dir, '..', 'src', 'agents', 'skills', 'decks', 'styles.json'), 'utf8'));
    const { dir, code, report } = await build({ title: 'Heart', style: 'ledger', theme: { accent: '#123456' }, pptx: false, sources: { hall: 'Hall (2020).' }, slides: [{ type: 'title' }, topic({ aorta: {} }), { type: 'sources' }] });
    try {
      expect(report.problems).toEqual([]);
      expect(code).toBe(0);
      const html = await readFile(join(dir, 'deck.html'), 'utf8');
      expect(html).toContain(`"paper": "${styles.ledger.colors.paper}"`);
      expect(html).toContain('"accent": "#123456"');
      expect(html).toContain(JSON.stringify(styles.ledger.display).slice(1, -1).slice(0, 12));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test('reports a style that does not exist', async () => {
    const { dir, report } = await build({ title: 'Heart', style: 'neon', pptx: false, sources: { hall: 'Hall (2020).' }, slides: [{ type: 'title' }, topic({ aorta: {} }), { type: 'sources' }] });
    await rm(dir, { recursive: true, force: true });
    expect(report.problems.join('\n')).toContain('unknown style "neon"; pick one of: atlas');
  });

  test.if(Boolean(Bun.which('uv')))('writes the style fonts and colors into the PowerPoint theme', async () => {
    const styles = JSON.parse(await readFile(join(import.meta.dir, '..', 'src', 'agents', 'skills', 'decks', 'styles.json'), 'utf8'));
    const { dir, report } = await build({ title: 'Heart', style: 'signal', sources: { hall: 'Hall (2020).' }, slides: [{ type: 'title' }, { type: 'claim', title: 'Two pumps', points: ['The left one is stronger [hall]'], chart: { categories: ['Left', 'Right'], series: [{ name: 'mmHg', values: [120, 25] }] } }, { type: 'sources' }] });
    try {
      expect(report.written).toContain('deck.pptx');
      const read = Bun.spawnSync(['python3', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);t=[n for n in z.namelist() if n.startswith("ppt/theme/")][0];print(z.read(t).decode());print(z.read("ppt/slides/slide1.xml").decode())', join(dir, 'deck.pptx')]).stdout.toString();
      expect(read).toContain(`typeface="${styles.signal.pptx.display}"`);
      expect(read).toContain(styles.signal.colors.cover.slice(1).toUpperCase());
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 120000);

  const kpis = [{ label: 'Revenue [hall]', value: '$12.4M', delta: '+18% YoY [hall]' }, { label: 'Net margin [hall]', value: '24.5%' }];
  const twoSeries = { categories: ['Q1', 'Q2'], series: [{ name: '2025', values: [3, 4] }, { name: '2024', values: [2, 3] }], unit: 'M' };

  test('accepts an agenda, a dashboard and a stat card without problems', async () => {
    const { dir, code, report } = await build({ title: 'Review', pptx: false, sources: { hall: 'Hall (2020).' }, slides: [
      { type: 'title' },
      { type: 'agenda', title: 'What we cover', items: [{ title: 'Context', text: 'Where we started' }, { title: 'Results', text: 'What changed' }] },
      { type: 'dashboard', title: 'Revenue grew every quarter [hall]', kpis, chart: twoSeries },
      { type: 'sources' },
    ] });
    try {
      expect(report.problems).toEqual([]);
      expect(code).toBe(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test('reports agendas, dashboards and stat cards that break the rules', async () => {
    const items = Array.from({ length: 7 }, (_, k) => ({ title: `Part ${k}` }));
    const { dir, report } = await build({ title: 'Review', pptx: false, sources: { hall: 'Hall (2020).' }, slides: [
      { type: 'agenda', title: 'What we cover', items },
      { type: 'dashboard', title: 'Revenue [hall]', kpis: [...kpis, ...kpis, { label: 'Churn', value: '3%' }], chart: twoSeries },
      { type: 'dashboard', title: 'Revenue [hall]', kpis },
      { type: 'claim', title: 'Market [hall]', points: ['x [hall]'], image: { src: 'models/heart.glb', credit: 'c' }, stat: { value: '$4.2B', label: 'Market cap' } },
      { type: 'sources' },
    ] });
    await rm(dir, { recursive: true, force: true });
    expect(report.problems).toContain('slide 1: agenda has 7 items; keep 2-6');
    expect(report.problems).toContain('slide 2: dashboard has 5 numbers; keep 1-4');
    expect(report.problems.join('\n')).toContain('slide 2: number without a source: 3%');
    expect(report.problems).toContain('slide 3: dashboard needs a chart next to its numbers');
    expect(report.problems.join('\n')).toContain('slide 4: number without a source: $4.2B');
  });

  test.if(Boolean(Bun.which('uv')))('exports the agenda and the dashboard with every chart series', async () => {
    const { dir, report } = await build({ title: 'Review', sources: { hall: 'Hall (2020).' }, slides: [
      { type: 'title' },
      { type: 'agenda', title: 'What we cover', items: [{ title: 'Context', text: 'Where we started' }, { title: 'Results', text: 'What changed' }] },
      { type: 'dashboard', title: 'Revenue grew every quarter [hall]', kpis, chart: twoSeries },
      { type: 'sources' },
    ] });
    try {
      expect(report.written).toContain('deck.pptx');
      const read = Bun.spawnSync(['python3', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);c=[n for n in z.namelist() if n.startswith("ppt/charts/chart")][0];print(z.read("ppt/slides/slide2.xml").decode());print(z.read("ppt/slides/slide3.xml").decode());print("SERIES", z.read(c).decode().count("<c:ser>"))', join(dir, 'deck.pptx')]).stdout.toString();
      for (const text of ['Context', 'Where we started', '$12.4M', 'Net margin', 'SERIES 2']) expect(read).toContain(text);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 120000);
});
