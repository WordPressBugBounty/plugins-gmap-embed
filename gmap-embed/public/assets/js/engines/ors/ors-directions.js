/**
 * OpenRouteService (ORS) Routing Adapter
 * Implements WGMRouterAdapter with cross-engine polyline and turn-by-turn renderer.
 *
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  var ORSDirections = {
    /**
     * Resolve location string into { lat, lng }
     *
     * @param {string|Object} loc
     * @param {Function} callback
     */
    resolveCoordinates: function (loc, callback) {
      if (!loc) {
        callback(null);
        return;
      }

      if (typeof loc === "object" && loc.location !== undefined) {
        loc = loc.location;
      }

      if (typeof loc === "object" && loc !== null) {
        var lat = typeof loc.lat === "function" ? loc.lat() : loc.lat;
        var lng = typeof loc.lng === "function" ? loc.lng() : loc.lng;
        if (lat !== undefined && lng !== undefined && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
          callback({ lat: parseFloat(lat), lng: parseFloat(lng) });
          return;
        }
      }

      if (typeof loc === "string") {
        var parts = loc.split(",");
        if (parts.length === 2 && !isNaN(parseFloat(parts[0])) && !isNaN(parseFloat(parts[1]))) {
          callback({ lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) });
          return;
        }
      }

      // Geocode using active geocoder
      var geocoderType = (window.wgm_l && window.wgm_l.engine_config && window.wgm_l.engine_config.active_geocoder) || "nominatim";
      var geocoder = window.wgm_engine_factory ? window.wgm_engine_factory.createGeocoder(geocoderType) : null;

      if (geocoder && typeof geocoder.geocode === "function") {
        geocoder.geocode(loc, function (res, status) {
          if (status === "OK" && res) {
            callback({ lat: res.lat, lng: res.lng });
          } else {
            callback(null);
          }
        });
      } else {
        callback(null);
      }
    },

    /**
     * Calculate route via server-side ORS proxy
     *
     * @param {Object} params { origin, destination, travelMode, waypoints, distance_unit_system }
     * @param {Function} callback
     */
    route: function (params, callback) {
      var self = this;

      self.resolveCoordinates(params.origin, function (startCoords) {
        if (!startCoords) {
          callback(null, "NOT_FOUND_ORIGIN");
          return;
        }

        var resolveDest = function () {
          self.resolveCoordinates(params.destination, function (endCoords) {
            if (!endCoords) {
              callback(null, "NOT_FOUND_DESTINATION");
              return;
            }

            var rawWaypoints = (params.waypoints && Array.isArray(params.waypoints)) ? params.waypoints : [];
            var resolvedWaypoints = [];

            var resolveNextWaypoint = function (index) {
              if (index >= rawWaypoints.length) {
                var ajaxData = {
                  action: "wgm_ors_directions",
                  nonce: (window.wgm_ors_data && window.wgm_ors_data.nonce) || (window.wgm_l && window.wgm_l.nonce) || "",
                  start_lat: startCoords.lat,
                  start_lng: startCoords.lng,
                  end_lat: endCoords.lat,
                  end_lng: endCoords.lng,
                  travel_mode: params.travelMode || "DRIVING",
                  unit_system: params.distance_unit_system || "METRIC",
                  waypoints: resolvedWaypoints,
                };

                var ajaxUrl = (window.wgm_ors_data && window.wgm_ors_data.ajax_url)
                  || (window.wgm_l && window.wgm_l.ajaxurl)
                  || (window.wgm_front_data && window.wgm_front_data.ajax_url)
                  || window.ajaxurl
                  || "/wp-admin/admin-ajax.php";

                $.post(ajaxUrl, ajaxData, function (response) {
                  if (response && response.success && response.data && response.data.route) {
                    response.data.route.origin = startCoords;
                    response.data.route.destination = endCoords;
                    response.data.route.waypoints = resolvedWaypoints;
                    callback(response.data, "OK");
                  } else {
                    var msg = (response && response.data && response.data.message) || "ZERO_RESULTS";
                    callback(null, msg);
                  }
                }).fail(function (jqXHR, textStatus, errorThrown) {
                  var errMsg = (jqXHR.responseJSON && jqXHR.responseJSON.data && jqXHR.responseJSON.data.message)
                    || jqXHR.responseText
                    || textStatus
                    || "SERVER_ERROR";
                  console.error("WGM: ORS Directions AJAX failed:", textStatus, errorThrown, jqXHR.status, jqXHR.responseText);
                  callback(null, errMsg);
                });
                return;
              }

              self.resolveCoordinates(rawWaypoints[index], function (wpCoords) {
                if (wpCoords) {
                  resolvedWaypoints.push(wpCoords);
                }
                setTimeout(function () {
                  resolveNextWaypoint(index + 1);
                }, 300);
              });
            };

            resolveNextWaypoint(0);
          });
        };

        if (typeof params.origin === "string" && typeof params.destination === "string" && isNaN(parseFloat(params.destination))) {
          setTimeout(resolveDest, 300);
        } else {
          resolveDest();
        }
      });
    },

    /**
     * Create a universal renderer supporting Leaflet and Google Maps
     *
     * @param {Object} map Native map instance (L.map or google.maps.Map)
     * @param {HTMLElement} panelElement Container for turn-by-turn steps
     * @param {Object} options
     * @returns {Object} Renderer interface
     */
    createRenderer: function (map, panelElement, options) {
      var polyline = null;
      var routeMarkers = [];

      var clearMarkers = function () {
        routeMarkers.forEach(function (m) {
          if (typeof m.remove === "function") m.remove();
          else if (typeof m.setMap === "function") m.setMap(null);
        });
        routeMarkers = [];
      };

      var createPinBadge = function (label, bgColor) {
        return L.divIcon({
          className: "wgm-route-pin-badge",
          html: '<div style="background:' + bgColor + ';color:#ffffff;border:2px solid #ffffff;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-family:sans-serif;line-height:1;">' + label + '</div>',
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        });
      };

      return {
        setDirections: function (result) {
          // Clear previous polyline
          if (polyline) {
            if (typeof polyline.remove === "function") {
              polyline.remove(); // Leaflet
            } else if (typeof polyline.setMap === "function") {
              polyline.setMap(null); // Google Maps
            }
            polyline = null;
          }

          // Clear previous route markers
          clearMarkers();

          // Empty panel
          if (panelElement) {
            $(panelElement).empty();
          }

          if (!result || !result.route || !result.route.coordinates || result.route.coordinates.length === 0) {
            return;
          }

          var route = result.route;

          var strokeColor = (options && options.strokeColor);
          if (!strokeColor) {
            if (route.mode === "WALKING") strokeColor = "#0F9D58";
            else if (route.mode === "BICYCLING") strokeColor = "#9C27B0";
            else if (route.mode === "TRANSIT") strokeColor = "#F2994A";
            else strokeColor = "#4285F4";
          }

          // Render on Leaflet map
          if (typeof L !== "undefined" && map instanceof L.Map) {
            polyline = L.polyline(route.coordinates, {
              color: strokeColor,
              weight: 5,
              opacity: 0.85,
              lineJoin: "round",
            }).addTo(map);

            var startPt = route.origin || (route.coordinates && route.coordinates[0] ? { lat: route.coordinates[0][0], lng: route.coordinates[0][1] } : null);
            var endPt = route.destination || (route.coordinates && route.coordinates.length > 0 ? { lat: route.coordinates[route.coordinates.length - 1][0], lng: route.coordinates[route.coordinates.length - 1][1] } : null);

            // Add Start marker (A - Green)
            if (startPt) {
              var startPin = L.marker([startPt.lat, startPt.lng], {
                icon: createPinBadge("A", "#0F9D58"),
                title: "Start"
              }).bindTooltip("Start: A", { direction: "top" }).addTo(map);
              routeMarkers.push(startPin);
            }

            // Add Waypoint markers (B, C, ... - Blue)
            if (route.waypoints && Array.isArray(route.waypoints)) {
              var alphabet = "BCDEFGHIJKLMNOPQRSTUVWXYZ";
              route.waypoints.forEach(function (wp, idx) {
                var letter = idx < alphabet.length ? alphabet[idx] : String(idx + 1);
                var wpPin = L.marker([wp.lat, wp.lng], {
                  icon: createPinBadge(letter, "#1A73E8"),
                  title: "Waypoint " + letter
                }).bindTooltip("Waypoint " + letter, { direction: "top" }).addTo(map);
                routeMarkers.push(wpPin);
              });
            }

            // Add Destination marker (Final letter - Red)
            if (endPt) {
              var totalStops = 1 + (route.waypoints ? route.waypoints.length : 0);
              var fullAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
              var destLetter = totalStops < fullAlphabet.length ? fullAlphabet[totalStops] : "Z";
              var endPin = L.marker([endPt.lat, endPt.lng], {
                icon: createPinBadge(destLetter, "#EA4335"),
                title: "Destination"
              }).bindTooltip("Destination: " + destLetter, { direction: "top" }).addTo(map);
              routeMarkers.push(endPin);
            }

            if (route.bounds) {
              map.fitBounds([
                [route.bounds.southwest.lat, route.bounds.southwest.lng],
                [route.bounds.northeast.lat, route.bounds.northeast.lng]
              ], { padding: [40, 40] });
            }
          }
          // Render on Google Maps
          else if (typeof google !== "undefined" && google.maps && map instanceof google.maps.Map) {
            var googlePath = route.coordinates.map(function (c) {
              return new google.maps.LatLng(c[0], c[1]);
            });

            polyline = new google.maps.Polyline({
              path: googlePath,
              strokeColor: (options && options.strokeColor) || "#4285F4",
              strokeWeight: 5,
              strokeOpacity: 0.85,
              map: map,
            });

            if (route.bounds) {
              var b = new google.maps.LatLngBounds(
                new google.maps.LatLng(route.bounds.southwest.lat, route.bounds.southwest.lng),
                new google.maps.LatLng(route.bounds.northeast.lat, route.bounds.northeast.lng)
              );
              map.fitBounds(b);
            }
          }

          // Render Turn-by-Turn Panel
          if (panelElement) {
            var $panel = $(panelElement);

            var modeTitle = route.mode_title || "Route Summary (OpenRouteService)";
            var modeIcon = "🚗 ";
            if (route.mode === "WALKING") modeIcon = "🚶 ";
            else if (route.mode === "BICYCLING") modeIcon = "🚲 ";
            else if (route.mode === "TRANSIT") modeIcon = "🚌 ";

            var transitBannerHtml = "";
            if (route.transit_notice) {
              transitBannerHtml =
                '<div class="wgm-transit-notice" style="background:#e8f0fe;border-left:4px solid #1a73e8;padding:8px 12px;margin:8px 0;border-radius:4px;font-size:12px;color:#174ea6;line-height:1.4;">' +
                '<div>' + route.transit_notice + '</div>' +
                (route.external_transit_url
                  ? '<div style="margin-top:6px;"><a href="' + route.external_transit_url + '" target="_blank" rel="noopener noreferrer" style="color:#1a73e8;font-weight:600;text-decoration:underline;">View live transit schedule on Google Maps &rarr;</a></div>'
                  : '') +
                '</div>';
            }

            var summaryHtml =
              '<div class="wgm-route-summary" style="padding:10px 14px;background:#f0f5ff;border:1px solid #d0e2ff;border-radius:6px;margin-bottom:14px;font-size:13px;line-height:1.4;">' +
              '<div style="font-weight:600;color:#185abc;font-size:14px;margin-bottom:2px;">' + modeIcon + modeTitle + '</div>' +
              '<div style="color:#3c4043;">' +
              '<span><strong>Distance:</strong> ' + route.distance.text + '</span> &bull; ' +
              '<span><strong>Duration:</strong> ' + route.duration.text + '</span>' +
              '</div>' +
              transitBannerHtml +
              '</div>';

            var stepsHtml = '<ol class="wgm-route-steps" style="margin:0;padding-left:20px;font-size:13px;">';
            if (route.steps && route.steps.length > 0) {
              route.steps.forEach(function (step) {
                stepsHtml +=
                  '<li style="padding:7px 0;border-bottom:1px solid #eee;color:#202124;">' +
                  '<span>' + step.instruction + '</span>' +
                  (step.distance ? ' <span style="color:#70757a;font-size:11px;margin-left:4px;">(' + step.distance + ')</span>' : '') +
                  '</li>';
              });
            }
            stepsHtml += '</ol>';

            $panel.html(summaryHtml + stepsHtml);
          }
        },
      };
    },
  };

  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerRouter("openrouteservice", ORSDirections);
  }

  window.ORSDirections = ORSDirections;
})(window, jQuery);

