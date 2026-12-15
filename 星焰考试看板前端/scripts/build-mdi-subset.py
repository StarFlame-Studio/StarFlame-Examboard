#!/usr/bin/env python3
"""生成 MDI 图标字体子集（与星焰作业板 apps/web/scripts/build-mdi-subset.py 同一做法）。

@mdi/font 全量 CSS 约 400 KB + 字体 400 KB，而本项目只用几十个图标。
脚本扫描 src 里出现的 mdi-* 图标名，加上 Vuetify 内置图标别名，裁出子集：
  src/assets/fonts/mdi-subset.woff2
  src/styles/mdi-subset.css
新增图标后重新运行：
  /tmp/ft/bin/python scripts/build-mdi-subset.py
"""
import glob
import os
import re
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'src')
FONT_OUT = os.path.join(SRC, 'assets', 'fonts', 'mdi-subset.woff2')
CSS_OUT = os.path.join(SRC, 'styles', 'mdi-subset.css')

ICON_RE = re.compile(r'mdi-[a-z0-9-]+')
VUETIFY_ICONS = {
    'mdi-alert-circle', 'mdi-arrow-down', 'mdi-arrow-left', 'mdi-arrow-right', 'mdi-arrow-up',
    'mdi-backspace', 'mdi-cached', 'mdi-calendar', 'mdi-check', 'mdi-checkbox-blank-outline',
    'mdi-checkbox-marked', 'mdi-check-circle', 'mdi-chevron-down', 'mdi-chevron-left',
    'mdi-chevron-right', 'mdi-chevron-up', 'mdi-circle', 'mdi-close', 'mdi-close-circle',
    'mdi-cloud-upload', 'mdi-eyedropper', 'mdi-fullscreen', 'mdi-fullscreen-exit',
    'mdi-information', 'mdi-keyboard-return', 'mdi-keyboard-space', 'mdi-magnify', 'mdi-menu',
    'mdi-menu-down', 'mdi-menu-right', 'mdi-minus', 'mdi-minus-box', 'mdi-page-first',
    'mdi-page-last', 'mdi-palette', 'mdi-paperclip', 'mdi-pause', 'mdi-pencil', 'mdi-play',
    'mdi-plus', 'mdi-radiobox-blank', 'mdi-radiobox-marked', 'mdi-star', 'mdi-star-half-full',
    'mdi-star-outline', 'mdi-unfold-more-horizontal', 'mdi-volume-high', 'mdi-volume-low',
    'mdi-volume-medium', 'mdi-volume-variant-off', 'mdi-loading', 'mdi-content-save',
}


def find_mdi_pkg():
    for p in glob.glob(os.path.join(ROOT, 'node_modules', '@mdi', 'font')):
        if os.path.isdir(p):
            return p
    sys.exit('找不到 @mdi/font 包，请先 npm install')


def used_icons():
    names = set(VUETIFY_ICONS)
    for path in glob.glob(os.path.join(SRC, '**', '*'), recursive=True):
        if not os.path.isfile(path) or os.path.getsize(path) > 2_000_000:
            continue
        if os.path.splitext(path)[1] not in ('.ts', '.vue', '.js', '.json', '.css'):
            continue
        if os.path.basename(path) == 'mdi-subset.css':
            continue
        try:
            text = open(path, encoding='utf-8', errors='ignore').read()
        except OSError:
            continue
        names.update(ICON_RE.findall(text))
    return names


def css_map(css_path):
    text = open(css_path, encoding='utf-8').read()
    return {m.group(1): m.group(2) for m in re.finditer(r'\.(mdi-[a-z0-9-]+)::before\s*\{\s*content:\s*"([^"]+)"', text)}


def main():
    pkg = find_mdi_pkg()
    mapping = css_map(os.path.join(pkg, 'css', 'materialdesignicons.css'))
    font_path = os.path.join(pkg, 'fonts', 'materialdesignicons-webfont.woff2')

    names = used_icons()
    missing = sorted(n for n in names if n not in mapping)
    if missing:
        print('[warn] %d 个图标名无映射（动态拼接/拼写问题，已忽略）：%s' % (len(missing), missing[:8]))
    keep = sorted(n for n in names if n in mapping)
    codepoints = sorted({int(mapping[n][1:], 16) for n in keep})

    font = TTFont(font_path)
    options = Options()
    options.flavor = 'woff2'
    options.desubroutinize = True
    options.layout_features = []
    options.hinting = False
    options.name_IDs = ['*']
    subsetter = Subsetter(options=options)
    subsetter.populate(unicodes=codepoints)
    subsetter.subset(font)
    os.makedirs(os.path.dirname(FONT_OUT), exist_ok=True)
    font.save(FONT_OUT)

    rel_font = os.path.relpath(FONT_OUT, os.path.dirname(CSS_OUT)).replace(os.sep, '/')
    base = (
        '/* 由 scripts/build-mdi-subset.py 生成，请勿手改：只包含实际用到的图标字形 */\n'
        '@font-face {\n'
        '  font-family: "Material Design Icons";\n'
        '  src: url("%s") format("woff2");\n'
        '  font-weight: normal;\n'
        '  font-style: normal;\n'
        '  font-display: block;\n'
        '}\n\n'
        '.mdi::before,\n'
        '.mdi-set {\n'
        '  display: inline-block;\n'
        '  font: normal normal normal 24px/1 "Material Design Icons";\n'
        '  font-size: inherit;\n'
        '  text-rendering: auto;\n'
        '  line-height: inherit;\n'
        '  -webkit-font-smoothing: antialiased;\n'
        '  -moz-osx-font-smoothing: grayscale;\n'
        '}\n'
    ) % rel_font
    rules = ''.join('.%s::before {\n  content: "\\%s";\n}\n' % (n, mapping[n][1:]) for n in keep)
    with open(CSS_OUT, 'w', encoding='utf-8') as f:
        f.write(base + '\n' + rules)
    print('图标 %d 个 / CSS 映射 %d 个，woff2 %d KB，CSS %d KB' % (
        len(keep), len(mapping), os.path.getsize(FONT_OUT) // 1024, os.path.getsize(CSS_OUT) // 1024))


if __name__ == '__main__':
    main()
