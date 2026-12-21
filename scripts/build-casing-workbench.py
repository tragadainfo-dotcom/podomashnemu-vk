"""Build the combined tool from the unchanged source calculators."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
tools = root / 'public/tools'

def scoped(filename, prefix):
    html, js = (tools / filename).read_text().split('<script>', 1)
    html = html.split('<main class="casing-main">', 1)[1].split('</main>', 1)[0]
    js = js.split('</script>', 1)[0]
    html = re.sub(r'<header class="casing-toolbar">.*?</header>', '', html, flags=re.S)
    html = re.sub(r'\b(id|for|aria-labelledby)="([^"]+)"', lambda m: f'{m[1]}="{prefix}-{m[2]}"', html)
    html = html.replace('type="number"', 'type="number" inputmode="decimal"')
    html = html.replace('Результаты расчёта', 'Результат').replace('Длина отрезка с припуском, см', 'Отрезать на батон, см')
    html += f'''
      <div class="workbench-actions">
        {('<button type="button" id="pro-copyBtn">Копировать расчёт</button>' if prefix == 'pro' else '')}
        <button type="button" id="{prefix}-resetBtn">Сбросить</button>
      </div>'''
    js = re.sub(r"document\.getElementById\('([^']+)'\)", lambda m: f"document.getElementById('{prefix}-{m[1]}')", js)
    js = js.replace('Факт. загрузка на батон:', 'Средний вес при равном делении:').replace('Укажите объём фарша', 'Укажите массу фарша')
    js = js.replace('${item.name} — ${item.caliber}', "${item.caliber.replace(/^калибр /, '')} · ${item.name}")
    return html, f'(() => {{\n{js}\n}})();'

simple, simple_js = scoped('sausage-batons.html', 'simple')
pro, pro_js = scoped('casing-capacity.html', 'pro')
labels = (root / 'scripts/casing-display-labels.js').read_text()
pro = pro.replace('<select id="pro-casingSelect"></select>',
                  '<select id="pro-casingSelect"></select><p id="pro-casingDetail" class="casing-muted workbench-casing-detail"></p>')
pro_js = pro_js.replace('(() => {\n', '(() => {\n' + labels + '\n', 1)
pro_js = pro_js.replace("const groupTitle = item.section === '1. НАТУРАЛЬНЫЕ'\n            ? '1. НАТУРАЛЬНЫЕ'\n            : `2. ИСКУССТВЕННЫЕ — ${item.subsection}`;",
                        'const groupTitle = item.filterKey;')
pro_js = pro_js.replace("`${item.caliber.replace(/^калибр /, '')} · ${item.name}`", 'casingOptionLabel(item)')
pro_js = pro_js.replace('function updateDensityUI(casing, currentCapacityKg) {',
                        "function updateDensityUI(casing, currentCapacityKg) {\n      document.getElementById('pro-casingDetail').textContent = casingDisplay(casing).detail;")
pro_js = pro_js.replace('`Оболочка: ${casing.name} (${casing.caliber})`', '`Оболочка: ${casingOptionLabel(casing)}`')
pro_js = pro_js.replace("        `Раздел: ${casing.section === '1. НАТУРАЛЬНЫЕ' ? 'Натуральные' : casing.subsection}`,\n", '')
assert pro_js.count('opt.textContent = casingOptionLabel(item);') == 2
assert 'const groupTitle = item.filterKey;' in pro_js

pro = re.sub(r'<dl (class="[^"]+" id="pro-(?:meter|piece)ResultsBlock")>(.*?)</dl>',
             r'<div \1>\2</div>', pro, flags=re.S)

html = f'''<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Оболочки и батоны</title>
  <link rel="stylesheet" href="./tool-theme.css">
  <link rel="stylesheet" href="./casing-tools.css">
  <link rel="stylesheet" href="./casing-workbench.css?v=unified22">
  <link rel="stylesheet" href="./tool-ui.css?v=headers26">
  <script defer src="./tool-swipe.js?v=unified25"></script>
  <script defer src="./tool-navigation.js?v=headers26"></script>
  <script defer src="./tool-switch.js?v=unified22"></script>
  <script defer src="./casing-workbench-engines.js?v=forms"></script>
  <script defer src="./casing-workbench-tabs.js?v=unified22"></script>
</head>
<body class="tool-page casing-tool casing-workbench">
<main class="workbench tool-workspace">
  <div class="tool-heading">
    <div><p class="tool-kicker">Инструменты · По-домашнему</p><h1>Оболочки и батоны</h1></div>
    <img src="./logo-white.svg" alt="" width="53" height="53">
  </div>
  <div class="tool-switch" role="tablist" aria-label="Режим расчёта">
    <button id="tab-simple" type="button" role="tab" aria-selected="true" aria-controls="pane-simple">Простой</button>
    <button id="tab-pro" type="button" role="tab" aria-selected="false" aria-controls="pane-pro" tabindex="-1">ПРО</button>
  </div>
  <section id="pane-simple" role="tabpanel" aria-labelledby="tab-simple">
    <p class="workbench-hint">По диаметру набивки и весу. Подходит для быстрого расчёта.</p>
    {simple}
  </section>
  <section id="pane-pro" role="tabpanel" aria-labelledby="tab-pro" hidden>
    <p class="workbench-hint">По типу оболочки, калибру и плотности набивки.</p>
    {pro}
  </section>
</main>
</body>
</html>
'''
(tools / 'casing-workbench.html').write_text(html)
(tools / 'casing-workbench-engines.js').write_text('// Расчётные блоки из двух исходных инструментов, с изоляцией идентификаторов.\n' + simple_js + '\n' + pro_js + '\n')
