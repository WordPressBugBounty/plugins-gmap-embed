/**
 * Microsoft Azure Maps Route Directions Adapter
 * Implements Turn-by-Turn Guidance & Universal Map Canvas Polyline Rendering
 *
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  var activePolyline = null;
  var activeAzureSource = null;
  var activeAzureLayer = null;

  var AzureDirections = {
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

      var geocoderType =
        (window.wgm_l && window.wgm_l.engine_config && window.wgm_l.engine_config.active_geocoder) || "azure";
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
     * Calculate route via server-side Azure Route Directions API
     *
     * @param {Object} options
     * @param {Function} callback
     */
    route: function (options, callback) {
      var self = this;
      if (!options || !options.origin || !options.destination) {
        if (typeof callback === "function") callback(null, "INVALID_REQUEST");
        return;
      }

      self.resolveCoordinates(options.origin, function (startCoords) {
        if (!startCoords) {
          if (typeof callback === "function") callback(null, "NOT_FOUND_ORIGIN");
          return;
        }

        var resolveDest = function () {
          self.resolveCoordinates(options.destination, function (endCoords) {
            if (!endCoords) {
              if (typeof callback === "function") callback(null, "NOT_FOUND_DESTINATION");
              return;
            }

            var rawWaypoints = (options.waypoints && Array.isArray(options.waypoints)) ? options.waypoints : [];
            var resolvedWaypoints = [];

            var resolveNextWaypoint = function (index) {
              if (index >= rawWaypoints.length) {
                var ajaxUrl =
                  (window.wgm_azure_directions_data && window.wgm_azure_directions_data.ajax_url) ||
                  (window.wgm_l && window.wgm_l.ajaxurl) ||
                  (window.wgm_front_data && window.wgm_front_data.ajax_url) ||
                  window.ajaxurl ||
                  "/wp-admin/admin-ajax.php";
                var nonce = (window.wgm_azure_directions_data && window.wgm_azure_directions_data.nonce)
                  || (window.wgm_l && window.wgm_l.nonce)
                  || "";

                $.ajax({
                  url: ajaxUrl,
                  type: "POST",
                  dataType: "json",
                  data: {
                    action: "wgm_azure_directions",
                    start_lat: startCoords.lat,
                    start_lng: startCoords.lng,
                    end_lat: endCoords.lat,
                    end_lng: endCoords.lng,
                    travel_mode: options.travelMode || "DRIVING",
                    waypoints: resolvedWaypoints,
                    nonce: nonce,
                  },
                  success: function (res) {
                    if (res.success && res.data && res.data.route) {
                      res.data.route.origin = startCoords;
                      res.data.route.destination = endCoords;
                      res.data.route.waypoints = resolvedWaypoints;
                      if (typeof callback === "function") callback(res.data.route, "OK");
                    } else {
                      var msg = (res.data && res.data.message) || "ZERO_RESULTS";
                      if (typeof callback === "function") callback(null, msg);
                    }
                  },
                  error: function (xhr, status, err) {
                    var errMsg = (xhr.responseJSON && xhr.responseJSON.data && xhr.responseJSON.data.message)
                      || xhr.responseText
                      || status
                      || "REQUEST_FAILED";
                    console.error("WGM: Azure Directions AJAX failed:", status, err, xhr.status, xhr.responseText);
                    if (typeof callback === "function") callback(null, errMsg);
                  },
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

        if (typeof options.origin === "string" && typeof options.destination === "string" && isNaN(parseFloat(options.destination))) {
          setTimeout(resolveDest, 300);
        } else {
          resolveDest();
        }
      });
    },

    /**
     * Create universal directions renderer
     *
     * @param {Object} map Native map instance
     * @param {HTMLElement} panelElement Container for steps
     * @param {Object} options
     * @returns {Object} Renderer interface
     */
    createRenderer: function (map, panelElement, options) {
      var self = this;
      var routeMarkers = [];

      var clearMarkers = function () {
        routeMarkers.forEach(function (m) {
          if (typeof m.remove === "function") m.remove();
          else if (typeof m.setMap === "function") m.setMap(null);
        });
        routeMarkers = [];
      };

      var createPinBadge = function (label, bgColor) {
        if (typeof L !== "undefined" && L.divIcon) {
          return L.divIcon({
            className: "wgm-route-pin-badge",
            html: '<div style="background:' + bgColor + ';color:#ffffff;border:2px solid #ffffff;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-family:sans-serif;line-height:1;">' + label + '</div>',
            iconSize: [26, 26],
            iconAnchor: [13, 13]
          });
        }
        return null;
      };

      return {
        setDirections: function (result) {
          var adapterObj = { map: map };
          self.renderRoute(adapterObj, result, panelElement);

          clearMarkers();
          if (!result || !result.coordinates || result.coordinates.length === 0) return;

          // If Leaflet map, add route letter pins
          if (typeof L !== "undefined" && map instanceof L.Map) {
            var startPt = result.origin || { lat: result.coordinates[0][0], lng: result.coordinates[0][1] };
            var endPt = result.destination || { lat: result.coordinates[result.coordinates.length - 1][0], lng: result.coordinates[result.coordinates.length - 1][1] };

            if (startPt) {
              var sPin = L.marker([startPt.lat, startPt.lng], {
                icon: createPinBadge("A", "#0F9D58"),
                title: "Start"
              }).bindTooltip("Start: A", { direction: "top" }).addTo(map);
              routeMarkers.push(sPin);
            }

            if (result.waypoints && Array.isArray(result.waypoints)) {
              var alphabet = "BCDEFGHIJKLMNOPQRSTUVWXYZ";
              result.waypoints.forEach(function (wp, idx) {
                var letter = idx < alphabet.length ? alphabet[idx] : String(idx + 1);
                var wpPin = L.marker([wp.lat, wp.lng], {
                  icon: createPinBadge(letter, "#1A73E8"),
                  title: "Waypoint " + letter
                }).bindTooltip("Waypoint " + letter, { direction: "top" }).addTo(map);
                routeMarkers.push(wpPin);
              });
            }

            if (endPt) {
              var totalStops = 1 + (result.waypoints ? result.waypoints.length : 0);
              var fullAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
              var destLetter = totalStops < fullAlphabet.length ? fullAlphabet[totalStops] : "Z";
              var ePin = L.marker([endPt.lat, endPt.lng], {
                icon: createPinBadge(destLetter, "#EA4335"),
                title: "Destination"
              }).bindTooltip("Destination: " + destLetter, { direction: "top" }).addTo(map);
              routeMarkers.push(ePin);
            }
          }
        }
      };
    },

    /**
     * Render route polyline on map canvas & populate step-by-step guidance list
     * Supports Azure Maps Web SDK, Leaflet, and Google Maps canvases
     *
     * @param {Object} mapAdapter
     * @param {Object} routeData
     * @param {HTMLElement|string} containerDiv
     */
    renderRoute: function (mapAdapter, routeData, containerDiv) {
      this.clearRoute(mapAdapter);

      if (!routeData || !routeData.coordinates || routeData.coordinates.length === 0) {
        return;
      }

      var coords = routeData.coordinates; // [[lat, lng], ...]

      // 1. Azure Maps Web SDK vector canvas
      if (mapAdapter && mapAdapter.map && typeof atlas !== "undefined" && mapAdapter.map instanceof atlas.Map) {
        var atlasPoints = coords.map(function (c) {
          return [c[1], c[0]]; // GeoJSON [lng, lat]
        });

        activeAzureSource = new atlas.source.DataSource();
        mapAdapter.map.sources.add(activeAzureSource);

        var lineString = new atlas.data.LineString(atlasPoints);
        activeAzureSource.add(new atlas.data.Feature(lineString));

        activeAzureLayer = new atlas.layer.LineLayer(activeAzureSource, null, {
          strokeColor: "#0d9488",
          strokeWidth: 5,
          strokeOpacity: 0.85,
        });

        mapAdapter.map.layers.add(activeAzureLayer);

        // Fit Camera
        if (routeData.bounds) {
          var bbox = [
            routeData.bounds.minLng,
            routeData.bounds.minLat,
            routeData.bounds.maxLng,
            routeData.bounds.maxLat,
          ];
          mapAdapter.map.setCamera({
            bounds: bbox,
            padding: 50,
            type: "ease",
          });
        }
      }
      // 2. Leaflet canvas
      else if (mapAdapter && mapAdapter.map && typeof L !== "undefined" && mapAdapter.map instanceof L.Map) {
        activePolyline = L.polyline(coords, {
          color: "#0d9488",
          weight: 5,
          opacity: 0.85,
          smoothFactor: 1,
        }).addTo(mapAdapter.map);

        if (routeData.bounds) {
          mapAdapter.map.fitBounds([
            [routeData.bounds.minLat, routeData.bounds.minLng],
            [routeData.bounds.maxLat, routeData.bounds.maxLng],
          ], { padding: [50, 50] });
        }
      }
      // 3. Google Maps canvas
      else if (mapAdapter && mapAdapter.map && typeof google !== "undefined" && google.maps && mapAdapter.map instanceof google.maps.Map) {
        var gCoords = coords.map(function (c) {
          return new google.maps.LatLng(c[0], c[1]);
        });

        activePolyline = new google.maps.Polyline({
          path: gCoords,
          geodesic: true,
          strokeColor: "#0d9488",
          strokeOpacity: 0.85,
          strokeWeight: 5,
          map: mapAdapter.map,
        });

        if (routeData.bounds) {
          var gBounds = new google.maps.LatLngBounds(
            new google.maps.LatLng(routeData.bounds.minLat, routeData.bounds.minLng),
            new google.maps.LatLng(routeData.bounds.maxLat, routeData.bounds.maxLng)
          );
          mapAdapter.map.fitBounds(gBounds, 50);
        }
      }

      // 4. Populate Directions Steps Container
      if (containerDiv) {
        var $c = typeof containerDiv === "string" ? $(containerDiv) : $(containerDiv);
        $c.empty();

        var $summary = $(
          '<div class="wgm-directions-summary" style="padding:12px;background:#f0fdfa;border:1px solid #ccfbf1;border-radius:6px;margin-bottom:12px;font-size:14px;color:#0f766e;">' +
            '<strong><i class="fab fa-microsoft" style="color:#0d9488;"></i> Azure Route: </strong>' +
            (routeData.distance ? routeData.distance.text : "") +
            " &bull; " +
            (routeData.duration ? routeData.duration.text : "") +
            "</div>"
        );
        $c.append($summary);

        if (routeData.steps && routeData.steps.length > 0) {
          var $list = $('<ol class="wgm-directions-step-list" style="margin:0;padding-left:20px;"></ol>');
          routeData.steps.forEach(function (step) {
            var $li = $(
              '<li style="margin-bottom:8px;line-height:1.4;color:#374151;">' +
                '<span class="wgm-step-instruction">' +
                step.instruction +
                "</span>" +
                (step.distance ? ' <span style="color:#6b7280;font-size:12px;">(' + step.distance.text + ")</span>" : "") +
                "</li>"
            );
            $list.append($li);
          });
          $c.append($list);
        }
        $c.slideDown(200);
      }
    },

    /**
     * Clear active polyline and layers
     *
     * @param {Object} mapAdapter
     */
    clearRoute: function (mapAdapter) {
      if (activePolyline) {
        if (typeof activePolyline.remove === "function") {
          activePolyline.remove(); // Leaflet
        } else if (typeof activePolyline.setMap === "function") {
          activePolyline.setMap(null); // Google
        }
        activePolyline = null;
      }

      if (mapAdapter && mapAdapter.map && typeof atlas !== "undefined") {
        if (activeAzureLayer) {
          try {
            mapAdapter.map.layers.remove(activeAzureLayer);
          } catch (e) {}
          activeAzureLayer = null;
        }
        if (activeAzureSource) {
          try {
            mapAdapter.map.sources.remove(activeAzureSource);
          } catch (e) {}
          activeAzureSource = null;
        }
      }
    },
  };

  // Register Azure Directions router with factory
  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerRouter("azure", AzureDirections);
  }

  window.AzureDirections = AzureDirections;
})(window, jQuery);

