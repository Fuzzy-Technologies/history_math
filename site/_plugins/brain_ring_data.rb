# frozen_string_literal: true

require "base64"
require "json"

module HistoryMath
  module BrainRingDataFilters
    # Keep in sync with decodeBrainRingData. The browser has the mask for offline play.
    MASK = [0x93, 0x57, 0xb6, 0x4d, 0xe9, 0x32, 0x7a, 0xc5].freeze

    def brain_ring_data(bank)
      json = JSON.generate(bank.slice("questions", "topics", "feedback"))
      masked = json.bytes.each_with_index.map { |byte, index| byte ^ MASK[index % MASK.length] }
      Base64.strict_encode64(masked.pack("C*"))
    end
  end
end

Liquid::Template.register_filter(HistoryMath::BrainRingDataFilters)
