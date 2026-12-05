"""Check administrator publication and per-model reviews, using local browser fixtures."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


ROOT = Path(__file__).resolve().parents[2]
FAKE_CLOUD = """
window.Cloud = {
  profile: {id: 'test', role: 'admin', nome: 'Admin de teste'},
  isAdmin: () => true, init: () => true, ready: () => true, onAuthChange() {},
  getSession: async () => ({ user: { id: 'test' } }),
  loadProfile: async () => Cloud.profile, listClientes: async () => [], listVendedores: async () => [],
  loadBaseExchangeRate: async () => null,
  loadSettings: async () => ({depoimentos: [{texto: 'Depoimento geral de teste'}]}),
  saveSettings: async () => {},
  publishCatalogJson: async (products, banners, site) => { window.testCatalog = {products, site}; }
};
"""


def check(base, browser):
    context = browser.new_context(service_workers="block")
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
    context.route("**/js/cloud.js*", lambda route: route.fulfill(content_type="text/javascript", body=FAKE_CLOUD))
    context.add_init_script("sessionStorage.setItem('torque_unlocked', '1')")
    page = context.new_page()
    page.goto(base + "/app.html")
    expect(page.locator("body")).to_have_attribute("data-auth", "in")
    page.locator("#userBtn").click()
    page.locator("#umAdmin").click()
    page.locator("#btnAddDepo").click()
    row = page.locator("#depoEditor .qarow").last
    row.locator('[data-depo-campo="codigoProduto"]').fill("HM03")
    row.locator('[data-depo-campo="texto"]').fill("Opinião de teste sobre este modelo.")
    row.locator('[data-depo-campo="nota"]').select_option("4")
    row.locator('[data-depo-campo="midia"]').fill("https://example.invalid/foto.jpg")
    page.wait_for_function("window.testCatalog?.site.depoimentos[1]?.midia")
    catalog = page.evaluate("window.testCatalog")
    assert "codigoProduto" not in catalog["site"]["depoimentos"][0]
    assert catalog["site"]["depoimentos"][1]["nota"] == 4
    context.route("**/storage/v1/object/public/produtos/catalog.json*", lambda route: route.fulfill(json=catalog))
    page.goto(base + "/?p=HM03")
    reviews = page.locator("#pmFeedback .product-reviews")
    expect(reviews.locator("blockquote")).to_have_text("Opinião de teste sobre este modelo.")
    expect(reviews.locator(".review-score")).to_contain_text("4 de 5")
    expect(reviews.get_by_role("img")).to_have_attribute("src", "https://example.invalid/foto.jpg")
    expect(page.locator("#pmFeedback .product-question-link")).to_have_attribute("href", re.compile("HM03"))
    page.goto(base + "/?p=HM01")
    expect(page.locator("#pmNome")).to_be_visible()
    expect(page.locator("#pmFeedback .product-reviews")).to_have_count(0)
    page.goto(base + "/")
    expect(page.locator("#depoGrid blockquote")).to_have_count(1)
    expect(page.locator("#depoGrid")).to_contain_text("Depoimento geral de teste")
    context.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                check(f"http://127.0.0.1:{server.server_port}", browser)
                browser.close()
        finally:
            server.shutdown()
    print("PASS admin publication, product rating, media, FAQ link and legacy reviews")
