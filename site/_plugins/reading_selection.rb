# frozen_string_literal: true

require_relative "topics"

module HistoryMath
  module ReadingSelection
    # Keep the no-JavaScript selection deterministic and use the same windows and quotas as the browser.
    def self.groups(articles, rules, excluded: [])
      ordered = articles.uniq(&:url).sort_by { |article| [article.data["date"], article.url] }.reverse
      published = ordered.reject { |article| article.data["translation_notice"] }
      midpoint = (published.length + 1) / 2
      recent = published.take(midpoint)
      rubric_tags = rules.fetch("rubric_tags").transform_values { |tags| tags.map { |tag| Topics.key(tag) } }
      buckets = recent.reject { |article| excluded.include?(article.url) }.group_by do |article|
        tags = Array(article.data["tags"]).map { |tag| Topics.key(tag) }
        rubric = rubric_tags.find { |_, keys| !(keys & tags).empty? }
        rubric ? rubric.first : (article.data["type"] == "instrument" ? "instruments" : "other")
      end
      reading = rules.fetch("group_limits").flat_map { |group, limit| buckets.fetch(group, []).take(limit) }
        .sort_by { |article| [article.data["date"], article.url] }.reverse
      {"reading" => reading, "archive" => published.drop(midpoint)}
    end
  end
end
