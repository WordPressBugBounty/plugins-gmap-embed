/**
 * Microsoft Azure Maps Geocoder Adapter
 * Includes Tier 1 Client localStorage Cache and Debounced Autocomplete.
 *
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  var CACHE_PREFIX = "wgm_az_client_";

  var AzureGeocoder = {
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
        var ttlDays = (window.wgm_azure_geocoder_data && window.wgm_azure_geocoder_data.cache_ttl) || 30;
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
        // Handle storage quota gracefully
      }
    },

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

      var dropdownId = "wgm_az_dropdown_" + Math.random().toString(36).substr(2, 9);
      var $dropdown = $(
        '<div id="' + dropdownId + '" class="wgm-azure-autocomplete-list" style="display:none;position:absolute;z-index:999999;background:#fff;border:1px solid #ddd;border-radius:4px;box-shadow:0 4px 10px rgba(0,0,0,0.15);width:100%;max-height:220px;overflow-y:auto;left:0;top:100%;font-size:13px;"></div>'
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

            results.forEach(function (place) {
              var $item = $(
                '<div class="wgm-azure-item" style="padding:8px 12px;cursor:pointer;border-bottom:1px solid #eee;color:#333;line-height:1.4;">' +
                  '<i class="fab fa-microsoft" style="color:#0d9488;margin-right:6px;"></i> ' +
                  $("<div>").text(place.display_name).html() +
                  "</div>"
              );

              $item.hover(
                function () {
                  $(this).css("background-color", "#f0fdfa");
                },
                function () {
                  $(this).css("background-color", "#fff");
                }
              );

              $item.on("click", function (e) {
                e.stopPropagation();
                $input.val(place.display_name).attr("data-lat", place.lat).attr("data-lng", place.lng).trigger("change");
                $dropdown.empty().hide();

                if (typeof onPlaceSelected === "function") {
                  onPlaceSelected({
                    name: place.display_name,
                    address: place.display_name,
                    formatted_address: place.display_name,
                    lat: parseFloat(place.lat),
                    lng: parseFloat(place.lng),
                    geometry: {
                      location: {
                        lat: function () {
                          return parseFloat(place.lat);
                        },
                        lng: function () {
                          return parseFloat(place.lng);
                        },
                      },
                    },
                    raw: place,
                  });
                }
              });

              $dropdown.append($item);
            });

            $dropdown.show();
          });
        }, 300);
      });

      $(document).on("click", function (e) {
        if (!$(e.target).closest($input).length && !$(e.target).closest($dropdown).length) {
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
     * Search suggestions for autocomplete (returns raw array)
     *
     * @param {string} query
     * @param {Function} callback
     */
    searchSuggestions: function (query, callback) {
      if (!query || query.trim() === "") {
        if (typeof callback === "function") callback([]);
        return;
      }

      var normalizedQuery = query.toLowerCase().trim();
      var cacheKey = "az_search_" + this.hashString(normalizedQuery);

      // Check Tier 1 Client localStorage Cache
      var clientCached = this.getFromClientCache(cacheKey);
      if (clientCached) {
        if (typeof callback === "function") callback(clientCached);
        return;
      }

      var self = this;
      var ajaxUrl =
        (window.wgm_azure_geocoder_data && window.wgm_azure_geocoder_data.ajax_url) ||
        (window.wgm_l && window.wgm_l.ajaxurl) ||
        (window.wgm_front_data && window.wgm_front_data.ajax_url) ||
        window.ajaxurl ||
        "/wp-admin/admin-ajax.php";
      var nonce =
        (window.wgm_azure_geocoder_data && window.wgm_azure_geocoder_data.nonce) ||
        (window.wgm_l && window.wgm_l.nonce) ||
        "";

      $.ajax({
        url: ajaxUrl,
        type: "POST",
        dataType: "json",
        data: {
          action: "wgm_azure_geocode",
          query: query,
          nonce: nonce,
        },
        success: function (res) {
          if (res.success && res.data && res.data.results) {
            self.saveToClientCache(cacheKey, res.data.results);
            if (typeof callback === "function") callback(res.data.results);
          } else {
            if (typeof callback === "function") callback([]);
          }
        },
        error: function () {
          if (typeof callback === "function") callback([]);
        },
      });
    },

    /**
     * Forward Geocode Address
     * Standard adapter interface matching Google, Nominatim, and LocationIQ
     *
     * @param {string} address
     * @param {Function} callback
     */
    geocode: function (address, callback) {
      this.searchSuggestions(address, function (results) {
        if (results && results.length > 0) {
          var first = results[0];
          callback(
            {
              lat: parseFloat(first.lat),
              lng: parseFloat(first.lng),
              formatted_address: first.display_name,
              raw: first,
            },
            "OK"
          );
        } else {
          callback(null, "ZERO_RESULTS");
        }
      });
    },

    /**
     * Reverse Geocode Coordinates
     *
     * @param {number} lat
     * @param {number} lng
     * @param {Function} callback
     */
    reverse: function (lat, lng, callback) {
      var rLat = Math.round(parseFloat(lat) * 100000) / 100000;
      var rLng = Math.round(parseFloat(lng) * 100000) / 100000;
      var cacheKey = "az_rev_" + this.hashString(rLat + "_" + rLng);

      var clientCached = this.getFromClientCache(cacheKey);
      if (clientCached) {
        if (typeof callback === "function") callback(clientCached);
        return;
      }

      var self = this;
      var ajaxUrl =
        (window.wgm_azure_geocoder_data && window.wgm_azure_geocoder_data.ajax_url) ||
        (window.wgm_l && window.wgm_l.ajaxurl) ||
        (window.wgm_front_data && window.wgm_front_data.ajax_url) ||
        window.ajaxurl ||
        "/wp-admin/admin-ajax.php";
      var nonce =
        (window.wgm_azure_geocoder_data && window.wgm_azure_geocoder_data.nonce) ||
        (window.wgm_l && window.wgm_l.nonce) ||
        "";

      $.ajax({
        url: ajaxUrl,
        type: "POST",
        dataType: "json",
        data: {
          action: "wgm_azure_reverse",
          lat: lat,
          lng: lng,
          nonce: nonce,
        },
        success: function (res) {
          if (res.success && res.data && res.data.result) {
            self.saveToClientCache(cacheKey, res.data.result);
            if (typeof callback === "function") callback(res.data.result);
          } else {
            if (typeof callback === "function") callback(null);
          }
        },
        error: function () {
          if (typeof callback === "function") callback(null);
        },
      });
    },

    reverseGeocode: function (lat, lng, callback) {
      return this.reverse(lat, lng, function (result) {
        if (typeof callback === "function") {
          var addr = result ? (result.formatted_address || result.address || "") : "";
          callback(addr, result);
        }
      });
    },
  };

  // Register Azure Geocoder with factory
  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerGeocoder("azure", AzureGeocoder);
  }

  window.AzureGeocoder = AzureGeocoder;
})(window, jQuery);

