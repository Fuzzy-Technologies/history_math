# frozen_string_literal: true

require "json"
require "open3"

module HistoryMath
  class ShowcaseStore < Jekyll::Generator
    safe false
    priority :highest

    def generate(site)
      pages = site.pages.select { |page| page.data["translation_key"] == "showcase" }
      return if pages.empty? && site.config["article_review"]

      unless pages.map { |page| page.data["lang"] }.sort == %w[en ru]
        raise Jekyll::Errors::FatalException, "Expected both Showcase locales"
      end
      output, error, status = Open3.capture3("node", "scripts/store.mjs")
      raise Jekyll::Errors::FatalException, error unless status.success?

      store = JSON.parse(output)
      raise Jekyll::Errors::FatalException, "Empty Showcase catalog" if store.fetch("items").empty?

      site.data["store"] = store
      Jekyll.logger.info "Showcase:", "#{store['items'].size} products from store.lock.json"
    end
  end
end

# Stop before Pages upload even if a future template accidentally drops an item or seller.
Jekyll::Hooks.register :pages, :post_render do |page|
  next unless page.data["translation_key"] == "showcase"

  store = page.site.data.fetch("store")
  items = store.fetch("items")
  expected = items.flat_map { |item| item["formats"].flat_map { |format| format["links"].map { |link| link["url"] } } }
  html = page.output
  cards = html.scan(/<article class="showcase-book" id="book-([^"]+)"/).flatten
  links = html.scan(/<a class="button(?: button-secondary)?" href="([^"]+)"/).flatten
  unless cards == items.map { |item| item["id"] } && links == expected && html.include?(%Q(href="#{store["shop"]["url"]}"))
    raise Jekyll::Errors::FatalException, "#{page.url}: rendered Showcase does not match the pinned catalog"
  end
end
