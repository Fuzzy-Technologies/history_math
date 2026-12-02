import unittest

from scripts.check_site import CheckBrainRingMenu, PageParser


class BrainRingNavigationTest(unittest.TestCase):
    english = ('<header class="site-header"><nav>'
               '<a class="brain-ring-nav-link" href="/preview/brain-ring/" '
               'data-brain-ring-preview="/preview/assets/brain-ring/cover-en-small.webp">Brain Ring</a>'
               '</nav></header>')
    russian = english.replace('/preview/brain-ring/', '/preview/ru/brain-ring/').replace(
        'cover-en-small.webp', 'cover-ru-small.webp'
    )

    def errors(self, html):
        page = PageParser()
        page.feed('<html lang="en">' + html + '</html>')
        return CheckBrainRingMenu(page, "/preview")

    def test_journal_and_localized_fallback_have_working_menu_links(self):
        self.assertEqual(self.errors(self.english), [])
        fallback = self.english + '<template id="russian-error-page">' + self.russian + '</template>'
        self.assertEqual(self.errors(fallback), [])

    def test_missing_hidden_or_wrong_locale_links_fail(self):
        for markup in (
            '<header class="site-header"></header>',
            self.english.replace('href=', 'hidden href='),
            self.english.replace('href=', 'inert href='),
            self.english.replace('href=', 'data-url='),
            self.english.replace('cover-en-small.webp', 'cover-ru-small.webp'),
            self.russian,
        ):
            with self.subTest(markup=markup):
                self.assertEqual(len(self.errors(markup)), 1)
