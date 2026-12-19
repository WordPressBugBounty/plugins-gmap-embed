/**
 * Nominatim / OpenStreetMap Geocoder Adapter
 * Includes Tier 1 Client localStorage Cache and Debounced Autocomplete.
 *
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  var CACHE_PREFIX = "wgm_nom_client_";
  var activeGeocodeXHR = null;

  var NominatimGeocoder = {
    /**
     * Get item from Client-Side localStorage (Tier 1 Cache)
     *
     * @param {string} key
     * @returns {Object|null}
     */
    getFromClientCache: function (key) {
      try {
        var raw = localStorage.getItem(CACHE_PREFIX + key);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        var ttlDays = (window.wgm_nominatim_data && window.wgm_nominatim_data.cache_ttl) || 30;
        var maxAgeMs = ttlDays * 24 * 60 * 60 * 1000;
        if (Date.now() - parsed.timestamp > maxAgeMs) {
          localStorage.removeItem(CACHE_PREFIX + key);
          return null;
        }
        return parsed.data;
      } catch (e) {
        return null;
      }
    },

    /**
     * Save item to Client-Side localStorage (Tier 1 Cache)
     *
     * @param {string} key
     * @param {Object} data
     */
    saveToClientCache: function (key, data) {
      try {
        localStorage.setItem(
          CACHE_PREFIX + key,
          JSON.stringify({
            timestamp: Date.now(),
            data: data,
          })
        );
      } catch (e) {
        // Handle localStorage quota exceeded gracefully
      }
    },

    /**
     * Hash helper for cache keys
     *
     * @param {string} str
     * @returns {string}
     */
    hashString: function (str) {
      var hash = 0;
      for (var i = 0; i < str.length; i++) {
        var char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash |= 0;
      }
      return "h_" + Math.abs(hash);
    },

    /**
     * Attach debounced autocomplete to an input element
     *
     * @param {HTMLInputElement} input
     * @param {Object} options
     * @param {Function} onPlaceSelected
     */
    initAutocomplete: function (input, options, onPlaceSelected) {
      var self = this;
      var $input = $(input);
      var debounceTimer = null;

      // Create dropdown container
      var dropdownId = "wgm_nom_dropdown_" + Math.random().toString(36).substr(2, 9);
      var $dropdown = $(
        '<div id="' + dropdownId + '" class="wgm-nominatim-autocomplete-list" style="display:none;position:absolute;z-index:999999;background:#fff;border:1px solid #ddd;border-radius:4px;box-shadow:0 4px 10px rgba(0,0,0,0.15);width:100%;max-height:220px;overflow-y:auto;left:0;top:100%;font-size:13px;"></div>'
      );

      $input.parent().css({ position: "relative", overflow: "visible" }).append($dropdown);

      $input.on("input", function () {
        $input.removeAttr("data-lat").removeAttr("data-lng");
        var query = $input.val().trim();
        if (query.length < 3) {
          $dropdown.empty().hide();
          return;
        }

        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () {
          self.searchSuggestions(query, function (results) {
            $dropdown.empty();
            if (!results || results.length === 0) {
              $dropdown.hide();
              return;
            }

            results.forEach(function (item) {
              var $row = $(
                '<div class="wgm-nom-suggestion-item" style="padding:8px 12px;cursor:pointer;border-bottom:1px solid #f0f0f0;line-height:1.4;">' +
                  item.display_name +
                "</div>"
              );

              $row.on("mouseenter", function () {
                $(this).css("background-color", "#f5f5f5");
              }).on("mouseleave", function () {
                $(this).css("background-color", "#fff");
              });

              $row.on("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                $input.val(item.display_name).attr("data-lat", item.lat).attr("data-lng", item.lng).trigger("change");
                $dropdown.empty().hide();

                if (typeof onPlaceSelected === "function") {
                  onPlaceSelected({
                    lat: item.lat,
                    lng: item.lng,
                    name: item.display_name,
                    address: item.display_name,
                    formatted_address: item.display_name,
                    geometry: {
                      location: {
                        lat: function () { return item.lat; },
                        lng: function () { return item.lng; },
                      },
                    },
                  });
                }
              });

              $dropdown.append($row);
            });

            $dropdown.show();
          });
        }, 550);
      });

      // Close dropdown when clicking outside
      $(document).on("click", function (e) {
        if (!$(e.target).closest($input.parent()).length) {
          $dropdown.hide();
        }
      });

      return {
        destroy: function () {
          $dropdown.remove();
        },
      };
    },

    /**
     * Search suggestions with 2-tier caching
     *
     * @param {string} query
     * @param {Function} callback
     */
    searchSuggestions: function (query, callback) {
      var self = this;
      var cacheKey = self.hashString("q_" + query.toLowerCase().trim());

      // Tier 1: Check localStorage
      var cached = self.getFromClientCache(cacheKey);
      if (cached) {
        callback(cached);
        return;
      }

      // Tier 2: Call WordPress AJAX Proxy
      var data = {
        action: "wgm_nominatim_geocode",
        nonce: (window.wgm_nominatim_data && window.wgm_nominatim_data.nonce) || (window.wgm_l && window.wgm_l.nonce) || "",
        query: query,
      };

      var ajaxUrl =
        (window.wgm_nominatim_data && window.wgm_nominatim_data.ajax_url) ||
        (window.wgm_l && window.wgm_l.ajaxurl) ||
        (window.wgm_front_data && window.wgm_front_data.ajax_url) ||
        window.ajaxurl ||
        "/wp-admin/admin-ajax.php";

      if (activeGeocodeXHR && typeof activeGeocodeXHR.abort === "function") {
        activeGeocodeXHR.abort();
        activeGeocodeXHR = null;
      }

      activeGeocodeXHR = $.post(ajaxUrl, data, function (response) {
        activeGeocodeXHR = null;
        if (response && response.success && response.data && response.data.results) {
          var results = response.data.results;
          // Save in Tier 1 Client cache
          self.saveToClientCache(cacheKey, results);
          callback(results);
        } else {
          callback([]);
        }
      }).fail(function (xhr, textStatus) {
        activeGeocodeXHR = null;
        if (textStatus === "abort") return;
        callback([]);
      });
    },

    /**
     * Geocode an address string
     *
     * @param {string} address
     * @param {Function} callback
     */
    geocode: function (address, callback) {
      this.searchSuggestions(address, function (results) {
        if (results && results.length > 0) {
          callback({
            lat: results[0].lat,
            lng: results[0].lng,
            formatted_address: results[0].display_name,
          }, "OK");
        } else {
          callback(null, "ZERO_RESULTS");
        }
      });
    },

    /**
     * Reverse Geocode (Lat/Lng -> Address) with 2-tier cache
     *
     * @param {number} lat
     * @param {number} lng
     * @param {Function} callback
     */
    reverseGeocode: function (lat, lng, callback) {
      var self = this;
      var cacheKey = self.hashString("rev_" + lat.toFixed(5) + "_" + lng.toFixed(5));

      var cached = self.getFromClientCache(cacheKey);
      if (cached && cached.address) {
        callback(cached.address);
        return;
      }

      var data = {
        action: "wgm_nominatim_reverse",
        nonce: (window.wgm_nominatim_data && window.wgm_nominatim_data.nonce) || (window.wgm_l && window.wgm_l.nonce) || "",
        lat: lat,
        lng: lng,
      };

      var ajaxUrl =
        (window.wgm_nominatim_data && window.wgm_nominatim_data.ajax_url) ||
        (window.wgm_l && window.wgm_l.ajaxurl) ||
        (window.wgm_front_data && window.wgm_front_data.ajax_url) ||
        window.ajaxurl ||
        "/wp-admin/admin-ajax.php";

      $.post(ajaxUrl, data, function (response) {
        if (response && response.success && response.data && response.data.address) {
          var addr = response.data.address;
          self.saveToClientCache(cacheKey, { address: addr });
          callback(addr);
        } else {
          callback("");
        }
      }).fail(function () {
        callback("");
      });
    },
  };

  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerGeocoder("nominatim", NominatimGeocoder);
  }

  window.NominatimGeocoder = NominatimGeocoder;
})(window, jQuery);

