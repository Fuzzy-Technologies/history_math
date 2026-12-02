# frozen_string_literal: true

require "minitest/autorun"
require "jekyll"
require "tmpdir"
require "fileutils"
require "json"
require "digest"
require "open3"

class ProductionDomainTest < Minitest::Test
  ROOT = File.expand_path("..", __dir__)

  def test_real_templates_keep_default_configured_and_explicit_reference_urls_separate
    Dir.mktmpdir("journal-domain-") do |root|
      source = File.join(root, "site")
      FileUtils.cp_r(File.join(ROOT, "site"), source)
      FileUtils.cp_r(File.join(ROOT, "schemas"), File.join(root, "schemas"))
      # Isolated fixtures exercise the actual templates/plugins, not archival edits.
      FileUtils.rm_rf(File.join(source, "_articles"))
      FileUtils.mkdir_p(File.join(source, "_articles"))
      FileUtils.mkdir_p(File.join(root, "reviews"))
      [["en", "pair", "published"], ["ru", "pair", "published"],
       ["ru", "unpaired", "published"], ["en", "unpaired", "draft"]].each do |lang, key, status|
        data = YAML.safe_load(File.read(File.join(ROOT, "templates/minimal-article.md")).split("---", 3)[1])
        id = "domain-#{key}-#{lang}"
        data.merge!({"article_id" => id, "source_work_id" => id, "translation_key" => "domain-#{key}",
          "lang" => lang, "status" => status, "permalink" => "/#{lang == 'ru' ? 'ru/' : ''}publications/#{id}/"})
        if key == "pair"
          data["original_publication"] = {"outlet" => "Fixture archive", "date" => "2026-11-10", "preserve_date" => true}
        end
        text = YAML.dump(data) + "---\n\nDomain regression fixture.\n"
        File.write(File.join(source, "_articles/#{id}.md"), text)
        File.write(File.join(root, "reviews/#{id}.json"), JSON.generate({"review_version" => 1, "article_id" => id,
          "questions" => [], "approval" => {"status" => "approved", "reviewed_by" => "Fixture editor",
          "date" => "2026-10-31", "package_sha256" => Digest::SHA256.hexdigest(text)}}))
      end
      override, error, status = Open3.capture3({"PAGES_ORIGIN" => "https://history-math.org", "PAGES_BASE_PATH" => ""},
        "node", File.join(ROOT, "scripts/pages-config.mjs"))
      assert status.success?, error
      override_path = File.join(root, "pages.yml")
      File.write(override_path, override)
      scenarios = {"default" => [[], "https://history-math.org", ""],
        "configured" => [[override_path], "https://history-math.org", ""],
        "reference" => [[File.join(ROOT, "_config.reference.yml")], "https://fuzzy-technologies.github.io", "/history_math"]}
      scenarios.each do |name, (overrides, origin, base)|
        config = Jekyll.configuration("config" => [File.join(ROOT, "_config.yml"), *overrides],
          "source" => source, "destination" => File.join(root, name), "quiet" => true,
          "time" => "2026-11-04 12:00:00 +0300")
        site = Jekyll::Site.new(config)
        site.process
        %w[en ru].each do |lang|
          route = "/#{lang == 'ru' ? 'ru/' : ''}publications/domain-pair-#{lang}/"
          other_lang = lang == "ru" ? "en" : "ru"
          other_route = "/#{other_lang == 'ru' ? 'ru/' : ''}publications/domain-pair-#{other_lang}/"
          html = File.read(File.join(site.dest, route, "index.html"))
          assert_includes html, %(datetime="2026-11-10")
          expected = origin + base + route
          assert_includes html, %(<link rel="canonical" href="#{expected}">)
          assert_includes html, %(<meta property="og:url" content="#{expected}">)
          assert_includes html, %(hreflang="#{other_lang}" href="#{origin}#{base}#{other_route}")
          assert_includes html, %(<a href="#{base}#{other_route}" lang="#{other_lang}">)
          company_url = lang == "ru" ? "https://fuzzy-technologies.com/ru/" : "https://fuzzy-technologies.com/?lang=en"
          footer = html[/<footer class="site-footer">.*?<\/footer>/m]
          assert_includes footer, %(<a href="#{company_url}">Fuzzy Technologies ↗</a>)
          citation = html[/<p[^>]*data-article-citation[^>]*>(.*?)<\/p>/m, 1]
          refute_nil citation
          assert_includes citation, expected
          refute_includes citation, "fuzzy-technologies.github.io" if base.empty?
          assert_match(/class="print-source"><a href="#{Regexp.escape(expected)}"/, html)
          refute_match(/(?:href|src)="(?:https:\/\/history-math.org)?\/history_math\//, html) if base.empty?
          locale_prefix = lang == "ru" ? "/ru" : ""
          game_route = "#{locale_prefix}/brain-ring/"
          assert_game_link(html, base, game_route, lang)
          ["/", "/publications/", "/showcase/", "/search/"].each do |section|
            assert_game_link(File.read(File.join(site.dest, locale_prefix + section, "index.html")), base, game_route, lang)
          end
          game = File.read(File.join(site.dest, game_route, "index.html"))
          assert_includes game, %(<html lang="#{lang}">)
          assert_includes game, %(<link rel="canonical" href="#{origin}#{base}#{game_route}">)
          expected_alternates = [["en", "#{origin}#{base}/brain-ring/"], ["ru", "#{origin}#{base}/ru/brain-ring/"]]
          assert_equal expected_alternates, game.scan(%r{<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">}).sort
          assert_includes game, %(<meta name="robots" content="noindex, nofollow">)
          assert_game_link(game, base, game_route, lang, active: true)
          nav_label = lang == "ru" ? "Брейн-ринг" : "Brain Ring"
          assert_match(%r{brain-ring-trophy[^>]*aria-hidden="true".*?brain-ring-nav-label">#{nav_label}</span>.*?brain-ring-owl[^>]*aria-hidden="true"}m, game)
          assert_includes game, 'class="theme-toggle"'
          assert_includes game, 'id="image-viewer"'
          assert_match(/<section id="brain-ring"[^>]+data-debug="true"/, game)
          assert_includes game, %(src="#{base}/assets/brain-ring.js?v=)
          assert_includes game, %(href="#{base}/assets/brain-ring.css?v=)
          cover = lang == "en" ? "Brain-ring-5-en.png" : "Brain-ring-5.png"
          preview = lang == "en" ? "logo-en" : "logo"
          assert_includes game, %(src="#{base}/assets/brain-ring/#{preview}-small.webp")
          assert_includes game, %(data-original="#{base}/assets/brain-ring/#{cover}")
          cover_title = lang == "en" ? "Brain Ring with Mansur" : "Брейн-ринг с Мансур-абый"
          assert_includes game, %(alt="#{cover_title}")
          assert File.exist?(File.join(site.dest, "assets/brain-ring/#{cover}"))
          assert File.exist?(File.join(site.dest, "assets/brain-ring/#{preview}.webp"))
          setup_cover = game[%r{<figure\b[^>]*data-setup-cover>.*?</figure>}m]
          assert setup_cover, "The square cover should be visible before play"
          assert_includes setup_cover, %(src="#{base}/assets/brain-ring/cover-#{lang}.webp")
          assert_includes setup_cover, %(width="1254" height="1254")
          assert_match(/data-gameplay-cover hidden>/, game)
          social_cover = "/assets/brain-ring/cover-#{lang}.jpg"
          original = File.join(site.dest, social_cover.delete_prefix("/"))
          assert_includes game, %(<meta property="og:image" content="#{origin}#{base}#{social_cover}">)
          assert_includes setup_cover, %(data-original="#{base}#{social_cover}")
          assert_includes setup_cover, %(data-original-bytes="#{File.size(original)}")
          assert_includes setup_cover, %(data-original-sha256="#{Digest::SHA256.file(original).hexdigest}")
          assert File.exist?(File.join(site.dest, "assets/brain-ring/cover-#{lang}-small.webp"))
          assert File.exist?(File.join(site.dest, "assets/brain-ring/cover-#{lang}.webp"))
          logo = lang == "en" ? "Math-with-Mansur-logo.svg" : "Math-with-Mansur-logo-ru.svg"
          assert_includes game, %(data-award-logo="#{base}/assets/images/#{logo}")
          assert File.exist?(File.join(site.dest, "assets/images/#{logo}"))
          assert_includes game, %(data-award-art-base="#{base}/assets/brain-ring/awards/")
          %w[rank-retry rank-player rank-puzzler rank-inventor rank-erudite rank-expert rank-master
            topic-logic topic-history topic-arithmetic topic-algebra topic-geometry topic-combinatorics
            topic-measurement topic-language].each do |art|
            assert File.exist?(File.join(site.dest, "assets/brain-ring/awards/#{art}.webp"))
          end
          encoded = game[%r{<script id="brain-ring-data" type="application/octet-stream">([^<]+)</script>}, 1]
          assert_match(/\A[A-Za-z0-9+\/]+={0,2}\z/, encoded)
          script = <<~JS
            import {readFileSync} from "node:fs";
            import {decodeBrainRingData} from "./site/assets/brain-ring-game.js";
            process.stdout.write(JSON.stringify(decodeBrainRingData(readFileSync(0, "utf8"))));
          JS
          decoded, error, status = Open3.capture3("node", "--input-type=module", "-e", script,
            chdir: ROOT, stdin_data: encoded)
          assert status.success?, error
          bank = site.data.fetch("brain_ring").fetch(lang).slice("questions", "topics", "feedback")
          assert_equal bank, JSON.parse(decoded)
          bank.fetch("questions").each do |question|
            next unless question.fetch("format") == "short_input"
            assert question.dig("answer", "accepted").all? { |answer| answer.is_a?(String) }, question.fetch("id")
          end
          refute_includes game, bank.fetch("questions").first.fetch("prompt")
        end
        if name == "reference"
          offline_dir = File.join(root, "offline")
          _, error, status = Open3.capture3("node", File.join(ROOT, "scripts/brain-ring-preview.mjs"), offline_dir, site.dest)
          assert status.success?, error
          %w[en ru].each do |lang|
            offline = File.read(File.join(offline_dir, "brain-ring-#{lang}.html"))
            assert offline.include?(%(href="brain-ring-#{lang}.html" data-brain-ring-preview="data:image/webp;base64,)),
              "Offline menu should embed the localized hover cover"
            assert offline.match?(/data-setup-cover>\s+<img[^>]+src="data:image\/webp;base64,[^"]+"/),
              "Offline settings should embed the square cover"
            assert offline.match?(/data-original="data:image\/jpeg;base64,[^"]+"/),
              "Offline viewer should embed the downloadable JPEG"
          end
        end
        unpaired = File.read(File.join(site.dest, "ru/publications/domain-unpaired-ru/index.html"))
        refute_includes unpaired, 'hreflang="en"'
        refute File.exist?(File.join(site.dest, "publications/domain-unpaired-en/index.html"))
        sitemap = File.read(File.join(site.dest, "sitemap.xml"))
        locations = sitemap.scan(/<loc>([^<]+)<\/loc>/).flatten
        assert_includes locations, origin + base + "/publications/domain-pair-en/"
        assert_includes locations, origin + base + "/ru/publications/domain-pair-ru/"
        refute_includes locations, origin + base + "/brain-ring/"
        refute_includes locations, origin + base + "/ru/brain-ring/"
        %w[en ru].product(%w[search discovery]).each do |language, index|
          records = JSON.parse(File.read(File.join(site.dest, "assets/#{index}-#{language}.json")))
          refute records.any? { |record| record.fetch("url").end_with?("/brain-ring/") }
        end
        locations.each { |url| assert url.start_with?(origin + base + "/"), url }
        manifest = JSON.parse(File.read(File.join(site.dest, "assets/article-pdfs.json")))
        assert_equal origin, manifest["origin"]
        assert_equal base, manifest["baseurl"]
        assert_equal 3, manifest["articles"].length
        assert_includes manifest["articles"].map { |article| article["url"] }, "/publications/domain-pair-en/"
        assert_includes manifest["articles"].map { |article| article["url"] }, "/ru/publications/domain-pair-ru/"
        manifest["articles"].each do |article|
          refute article["url"].start_with?("/history_math/")
          assert article["pdf_url"].start_with?("/assets/pdf/")
        end
      end
    end
  end

  private

  def assert_game_link(html, base, route, language, active: false)
    link = html[/<a\b[^>]*class="brain-ring-nav-link"[^>]*>/]
    assert link, "The game entry should be available from the journal navigation"
    assert_includes link, %(href="#{base}#{route}")
    assert_includes link, %(data-brain-ring-preview="#{base}/assets/brain-ring/cover-#{language}-small.webp")
    assert_equal active, link.include?(%(aria-current="page"))
    refute_match(/\s(?:hidden|inert)(?:\s|>)/, link)
  end
end
