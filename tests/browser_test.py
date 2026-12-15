"""Synthetic standard-renderer DOM smoke test. Requires Playwright + Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = '''<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="stylesheet" href="style.css"><script defer src="script.js"></script></head><body>
<aside><h2 id="sidebar">Sidebar</h2><div class="level2">sidebar</div></aside>
<main id="dokuwiki__content"><div class="page group">
<div id="dw__toc"><a href="#child">目次</a><a href="#inside">Inside</a></div>
<h1 id="title">Title</h1><div class="level1"><p>Intro</p></div>
<h2 id="parent" class="sectionedit1">Parent</h2><div class="level2" id="parentbody"><p>Parent body</p></div>
<h3 id="child">Child</h3><div class="level3" id="childbody"><div class="cs-initially-collapsed" hidden></div><p id="inside">Child body</p></div>
<div class="secedit editbutton_section editbutton_1" id="edit"><form><button>Edit</button></form></div>
<h2 id="peer">Peer</h2><div class="level2" id="peerbody"><div class="cs-initially-collapsed" hidden></div>Peer body</div>
<div class="footnotes" id="footnotes">Footnote</div>
</div></main></body></html>'''

with sync_playwright() as p:
    # Reproduce DokuWiki's media wrappers rather than loading style.css directly.
    css = '@media screen {\n' + (ROOT / 'style.css').read_text() + '\n}\n'
    css += (ROOT / 'all.css').read_text()
    css += '@media print {\n' + (ROOT / 'print.css').read_text() + '\n}\n'
    html = HTML.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>').replace('<script defer src="script.js"></script>', '<script>' + (ROOT / 'script.js').read_text() + '</script>')
    opts = {'args': ['--no-sandbox']}
    if os.environ.get('CHROMIUM_PATH'):
        opts['executable_path'] = os.environ['CHROMIUM_PATH']
    browser = p.chromium.launch(**opts)
    page = browser.new_page()
    page.set_content(html)
    assert page.locator('.cs-toggle').count() == 4
    assert page.locator('#parentbody').is_visible()
    assert not page.locator('#childbody').is_visible()
    assert not page.locator('#peerbody').is_visible()
    assert page.locator('#sidebar').is_visible()
    assert page.locator('#footnotes').is_visible()
    page.locator('#parent button').press('Enter')
    assert not page.locator('#child').is_visible()
    assert not page.locator('#edit').is_visible()
    page.locator('#parent button').press('Space')
    assert page.locator('#child').is_visible()
    assert not page.locator('#childbody').is_visible()
    assert page.locator('#edit').is_visible()
    page.locator('#parent button').click()
    page.locator('#dw__toc a').first.click()
    assert page.locator('#childbody').is_visible()
    assert page.locator('#parent button').get_attribute('aria-expanded') == 'true'
    assert page.locator('#child button').get_attribute('aria-expanded') == 'true'
    page.locator('#child button').click()
    page.locator('#dw__toc a').first.click()  # same hash
    assert page.locator('#childbody').is_visible()
    page.locator('#parent button').click()
    page.locator('#dw__toc a').last.click()
    assert page.locator('#inside').is_visible()
    page.locator('#title button').click()
    assert not page.locator('#peer').is_visible()
    assert page.locator('#footnotes').is_visible()
    page.emulate_media(media='print')
    assert page.locator('#peerbody').is_visible()
    assert page.locator('#childbody').is_visible()
    assert not page.locator('#title button').is_visible()
    page.emulate_media(media='screen')
    assert not page.locator('#peer').is_visible()
    direct = browser.new_page()
    direct.evaluate("location.hash = 'inside'")
    direct.set_content(html)
    page = direct
    assert page.locator('#inside').is_visible()
    assert not page.locator('#peerbody').is_visible()
    nojs = browser.new_page(java_script_enabled=False)
    nojs.set_content(html)
    assert nojs.locator('#childbody').is_visible()
    assert nojs.locator('#peerbody').is_visible()
    assert nojs.locator('.cs-toggle').count() == 0
    browser.close()
    print('Browser smoke test passed.')
