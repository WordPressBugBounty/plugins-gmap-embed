/**
 * Google Directions Routing Adapter
 * Strictly native Google Maps DirectionsService & DirectionsRenderer
 * @since 2.0.0
 */
(function (window) {
  "use strict";

  /**
   * Normalize an origin, destination, or waypoint location for Google DirectionsService
   * Accepts google.maps.LatLng, { lat, lng }, { lat, lng, address }, or string addresses
   *
   * @param {any} p
   * @return {google.maps.LatLng|{lat: number, lng: number}|string}
   */
  function normalizePoint(p) {
    if (!p) return p;
    if (typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function" && p instanceof google.maps.LatLng) {
      return p;
    }
    if (typeof p === "object" && p.lat !== undefined && p.lng !== undefined) {
      var lat = typeof p.lat === "function" ? p.lat() : parseFloat(p.lat);
      var lng = typeof p.lng === "function" ? p.lng() : parseFloat(p.lng);
      if (!isNaN(lat) && !isNaN(lng)) {
        if (typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function") {
          return new google.maps.LatLng(lat, lng);
        }
        return { lat: lat, lng: lng };
      }
    }
    if (typeof p === "object" && typeof p.address === "string" && p.address.trim()) {
      return p.address.trim();
    }
    return typeof p === "string" ? p.trim() : p;
  }

  var GoogleDirections = {
    /**
     * Create a new directions renderer bound to map & panel
     * @param {google.maps.Map} nativeMap
     * @param {HTMLElement} panelElement
     * @param {Object} options
     * @returns {Object} Wrapper matching google.maps.DirectionsRenderer interface
     */
    createRenderer: function (nativeMap, panelElement, options) {
      if (typeof google === "undefined" || !google.maps) return null;

      var rendererOptions = Object.assign({
        map: nativeMap,
        suppressMarkers: false,
      }, options || {});

      if (panelElement) {
        rendererOptions.panel = panelElement;
      }

      var googleRenderer = new google.maps.DirectionsRenderer(rendererOptions);

      var wrapper = {
        _renderer: googleRenderer,
        setDirections: function (result) {
          googleRenderer.setDirections(result);

          if (panelElement && typeof document !== "undefined" && result && result._isBicyclingWalkingFallback && result._fallbackNotice) {
            setTimeout(function () {
              if (typeof document === "undefined") return;
              var existingNotice = panelElement.querySelector ? panelElement.querySelector(".wgm-google-walking-fallback-notice") : null;
              if (!existingNotice) {
                var noticeDiv = document.createElement("div");
                noticeDiv.className = "wgm-google-walking-fallback-notice";
                noticeDiv.style.cssText = "font-size: 12px; color: #78350f; background: #fef3c7; border-left: 3px solid #f59e0b; padding: 8px 12px; margin: 8px 0; border-radius: 3px; line-height: 1.4;";
                noticeDiv.innerHTML = "<strong>Notice:</strong> " + result._fallbackNotice;
                panelElement.insertBefore(noticeDiv, panelElement.firstChild);
              }
            }, 100);
          }
        },
        getDirections: function () {
          return googleRenderer.getDirections();
        },
        setMap: function (m) {
          googleRenderer.setMap(m);
        },
        setPanel: function (p) {
          googleRenderer.setPanel(p);
        }
      };

      return wrapper;
    },

    /**
     * Calculate route via DirectionsService
     * @param {Object} params { origin, destination, travelMode, waypoints, avoidTolls, avoidHighways, avoidFerries }
     * @param {Function} callback
     */
    route: function (params, callback) {
      if (typeof google === "undefined" || !google.maps || !google.maps.DirectionsService) {
        if (typeof callback === "function") callback(null, "NO_API");
        return;
      }

      var rawMode = (params.travelMode || "DRIVING").toUpperCase();
      var modeKey = "DRIVING";
      if (rawMode === "BICYCLING" || rawMode === "CYCLING" || rawMode === "BIKE" || rawMode === "BICYCLE") {
        modeKey = "BICYCLING";
      } else if (rawMode === "WALKING" || rawMode === "FOOT" || rawMode === "PEDESTRIAN") {
        modeKey = "WALKING";
      } else if (rawMode === "TRANSIT" || rawMode === "BUS" || rawMode === "TRAIN") {
        modeKey = "TRANSIT";
      }

      var travelMode = (google.maps.TravelMode && google.maps.TravelMode[modeKey]) || google.maps.TravelMode.DRIVING;
      var isDriving = (modeKey === "DRIVING");

      var request = {
        origin: normalizePoint(params.origin),
        destination: normalizePoint(params.destination),
        travelMode: travelMode,
        avoidTolls: isDriving ? !!params.avoidTolls : false,
        avoidHighways: isDriving ? !!params.avoidHighways : false,
        avoidFerries: !!params.avoidFerries,
      };

      if (params.waypoints && params.waypoints.length > 0) {
        request.waypoints = params.waypoints.map(function (wp) {
          if (typeof wp === "string") return { location: normalizePoint(wp), stopover: true };
          if (wp && wp.location) return { location: normalizePoint(wp.location), stopover: wp.stopover !== false };
          return wp;
        });
      }

      var directionsService = new google.maps.DirectionsService();

      directionsService.route(request, function (result, status) {
        if (status === "OK" && result) {
          if (typeof callback === "function") {
            callback(result, status);
          }
        } else if (modeKey === "BICYCLING" && (status === "ZERO_RESULTS" || status === "NOT_FOUND")) {
          // Google Maps does not have dedicated cycling infrastructure in this region.
          // Gracefully fall back to native Google WALKING route while remaining strictly in Google Maps.
          var walkingRequest = Object.assign({}, request, {
            travelMode: google.maps.TravelMode.WALKING
          });

          directionsService.route(walkingRequest, function (walkResult, walkStatus) {
            if (walkStatus === "OK" && walkResult) {
              walkResult._isBicyclingWalkingFallback = true;
              walkResult._fallbackNotice = "Google Maps cycling directions are unavailable in this region; displaying walking route.";
              if (typeof callback === "function") {
                callback(walkResult, "OK");
              }
            } else {
              if (typeof callback === "function") {
                callback(result, "ZERO_RESULTS_BICYCLING");
              }
            }
          });
        } else {
          if (typeof callback === "function") {
            callback(result, status);
          }
        }
      });
    }
  };

  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerRouter("google", GoogleDirections);
  }

  window.GoogleDirections = GoogleDirections;
})(window);
