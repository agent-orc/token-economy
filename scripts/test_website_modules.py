"""Every local module address in a page or module must carry the hash of the module's content."""
import runpy
import tempfile
import unittest
from pathlib import Path

from website_modules import content_version, unversioned_imports, versioned_files


generator = runpy.run_path(str(Path(__file__).with_name("generate-website-data.py")))


class ModuleVersionTests(unittest.TestCase):
    def setUp(self):
        # The generator reports paths relative to the repository.
        folder = tempfile.TemporaryDirectory(dir=generator["ROOT"], prefix=".module-test-")
        self.addCleanup(folder.cleanup)
        self.site = Path(folder.name)
        self.write("index.html", '<script type="module" src="site/core.js"></script>')
        self.write("site/core.js", "import { pick } from '../finder/pick.mjs';\n")
        self.write("finder/pick.mjs", "import { cost } from '../cost.js';\nexport const pick = cost;\n")
        self.write("cost.js", "export const cost = 1;\n")

    def write(self, name, text):
        path = self.site / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def read(self, name):
        return (self.site / name).read_text(encoding="utf-8")

    def publish(self, check=False):
        generator["publish_module_versions"](self.site, check)

    def test_a_change_in_a_nested_module_changes_every_address_above_it(self):
        self.publish()
        self.publish(check=True)
        for name, target in (("index.html", "site/core.js"), ("site/core.js", "finder/pick.mjs"),
                             ("finder/pick.mjs", "cost.js")):
            self.assertIn(f"{target}?v={content_version((self.site / target).read_bytes())}", self.read(name))
        before = {name: self.read(name) for name in ("index.html", "site/core.js", "finder/pick.mjs")}
        self.write("cost.js", "export const cost = 2;\n")
        with self.assertRaisesRegex(SystemExit, "is stale"):
            self.publish(check=True)
        self.publish()
        self.publish(check=True)
        for name, text in before.items():
            self.assertNotEqual(text, self.read(name))

    def test_check_names_an_import_without_a_hash_and_changes_nothing(self):
        self.publish()
        self.write("site/core.js", "\nimport { pick } from '../finder/pick.mjs';\n")
        with self.assertRaisesRegex(SystemExit, r"site/core\.js:2 imports \.\./finder/pick\.mjs"):
            self.publish(check=True)
        self.assertNotIn("?v=", self.read("site/core.js"))

    def test_every_import_form_is_found(self):
        for text in ("import './cost.js'", "import{cost}from'./cost.js'", 'import * as c from "./cost.js";',
                     "import {\n  cost, // price\n} from './cost.js';", "let a;import './cost.js'",
                     "/* note */ import './cost.js'", "export { cost } from './cost.js'", "export * from './cost.js'",
                     "const c = await import('./cost.js');", "import(`/token-economy/cost.js`)",
                     "import './cost.js?v=1'"):
            with self.subTest(text):
                self.write("cost.mjs", text)
                self.write("page.html", f"<p>Text</p><script type='module'>{text}</script>")
                found = [f for f in unversioned_imports(self.site) if f.startswith(("cost.mjs:", "page.html:"))]
                self.assertEqual(len(found), 2, found)
        self.write("page.html", '<link rel="modulepreload" href="cost.js"><script src=cost.js type=module></script>')
        self.assertEqual(sum(f.startswith("page.html:") for f in unversioned_imports(self.site)), 2)

    def test_other_text_and_external_modules_are_left_alone(self):
        for text in ("// import './cost.js'", "const s = 'import export from default';",
                     "new URL('./x.json', import.meta.url)", "import 'https://example.org/x.js'"):
            with self.subTest(text):
                self.write("cost.mjs", text)
                self.assertFalse([f for f in unversioned_imports(self.site) if f.startswith("cost.mjs:")])
                self.assertIn(((self.site / "cost.mjs").resolve(), text.encode()), versioned_files(self.site))

    def test_addresses_that_cannot_carry_a_hash_are_rejected(self):
        for text, reason in (("import('./' + name)", "literal path"), ("import(`./${name}.js`)", "literal path"),
                             ("import 'cost'", "literal path"), ("import './missing.js'", "does not exist"),
                             ("import './loop.js'", "circular")):
            with self.subTest(text):
                self.write("loop.js", text)
                with self.assertRaisesRegex(ValueError, reason):
                    versioned_files(self.site)

    def test_the_website_has_no_unversioned_import(self):
        self.assertEqual(unversioned_imports(generator["SITE"]), [])


if __name__ == "__main__":
    unittest.main()
