"""Optional browser regression suite. Start Vite locally and install Playwright first."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser(
    description="Check local electricity course in Chromium from the web directory"
)
cli.add_argument("site", help="Local Vite URL, including any base path")
cli.add_argument("--screenshots", type=Path)
args = cli.parse_args()
root = args.screenshots
if root:
    root.mkdir(parents=True, exist_ok=True)
site = args.site.rstrip("/") + "/"


def run(width, color):
    pg = b.new_page(viewport={"width": width, "height": 864}, color_scheme=color)
    pg.set_default_timeout(7000)
    err = []
    pg.on("pageerror", lambda e: err.append(str(e)))
    pg.on("response", lambda r: err.append(r.url) if r.status >= 400 else None)
    pg.goto(site)
    pg.locator(".hero-actions a").first.wait_for()

    def snap(name, el=None):
        if root:
            (el or pg).screenshot(path=str(root / f"course-{name}{width}.png"))

    snap("overview")
    pg.locator(".hero-actions a").first.click()
    pg.locator("[name=role]").wait_for()
    pg.evaluate("document.fonts.ready")
    snap("first")
    output = pg.locator("[data-practice=ticket] output")
    assert "4,300" in output.inner_text()
    role = pg.locator("[name=role]")
    role.select_option("retail")
    assert "4,180" in output.inner_text()
    pg.locator("[name=rt]").select_option("300")
    assert "3,900" in output.inner_text()
    role.select_option("direct")
    assert "少花100" in output.inner_text().replace(" ", "")
    snap("ticket", pg.locator("[data-practice=ticket]"))
    pg.locator("details.deep-dive summary").first.focus()
    pg.keyboard.press("Enter")
    assert pg.locator("details.deep-dive").first.get_attribute("open") is not None
    pg.goto(site + "#/chapter/cvar-procurement")
    pg.locator("[name=limit]").select_option("continuous")
    assert "4,019.20" in pg.locator("[data-practice=choice] output").inner_text()
    pg.locator("[name=method]").select_option("stress")
    assert "11 MWh" in pg.locator("[data-practice=choice] output").inner_text()
    pg.locator("[name=limit]").select_option("tight")
    assert "10 MWh" in pg.locator("[data-practice=choice] output").inner_text()
    snap("choice", pg.locator("[data-practice=choice]"))
    pg.goto(site + "#/chapter/settlement-bill")
    assert "14,211.39" in pg.locator("[data-practice=accounts] output").inner_text()
    pg.goto(site + "#/chapter/answers-sources")
    pg.locator("[name=version]").select_option("2")
    pg.locator("[data-practice=exam] button").first.click()
    assert "未通过" in pg.locator("[data-practice=exam] output").inner_text()
    pg.locator("[name=version]").select_option("1")
    pg.locator("[data-practice=exam] button").first.click()
    assert "74,723" in pg.locator("[data-practice=exam] output").inner_text()
    pg.locator("[data-practice=exam] output button").click()
    pg.locator("[name=slot]").select_option("18")
    pg.locator("[data-practice=exam] button").first.click()
    assert "75,083" in pg.locator("[data-practice=exam] output").inner_text()
    theme = pg.locator("html").get_attribute("data-theme")
    for _ in range(2):
        pg.locator("[data-theme-toggle]:visible").first.click()
        if pg.locator("html").get_attribute("data-theme") != theme:
            break
    assert pg.locator("html").get_attribute("data-theme") != theme
    for item in json.loads(Path("public/chapters/manifest.json").read_text("utf8")):
        slug = item["id"]
        pg.goto(site + "#/chapter/" + slug)
        pg.wait_for_function(
            "title=>document.querySelector('main h1')?.textContent.includes(title)",
            arg=item["title"],
        )
        pg.locator("main .deep-dive").first.wait_for(state="attached")
        pg.evaluate("document.fonts.ready")
        if slug == "python-lab":
            pg.wait_for_function(
                "()=>document.querySelector('#python-source-code')?.textContent.includes('def settlement(')"
            )
        pg.evaluate(
            "()=>document.querySelectorAll('main .deep-dive').forEach(d=>d.open=true)"
        )
        result = pg.evaluate(
            "()=>[document.documentElement.scrollWidth,document.querySelectorAll('.katex-error').length,document.querySelectorAll('.deep-dive').length]"
        )
        assert result[0] <= width + 1 and result[1] == 0 and result[2], (
            width,
            slug,
            result,
        )
    for item in json.loads(Path("public/knowledge/manifest.json").read_text("utf8")):
        pg.goto(site + "#/knowledge/" + item["id"])
        pg.wait_for_function(
            "title=>document.querySelector('main h1')?.textContent.includes(title)",
            arg=item["title"],
        )
        pg.locator(".article-origin").wait_for()
        result = pg.evaluate(
            "()=>[document.documentElement.scrollWidth,document.querySelectorAll('.katex-error').length]"
        )
        assert result[0] <= width + 1 and result[1] == 0, (width, item["id"], result)
    assert not err, err
    print("complete", width, color)
    pg.close()


with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    run(1360, "light")
    run(390, "dark")
    b.close()
