/**
 * Easy Map Builder Frontend Logic
 * Centralized script to handle map initialization, search, and directions.
 * @since 1.9.1
 */

(function ($) {
  "use strict";

  if (typeof window.wgm_extract_coord !== "function") {
    window.wgm_extract_coord = function (pos) {
      if (!pos) return null;
      var lat = null, lng = null;
      if (typeof pos.lat === "function" && typeof pos.lng === "function") {
        lat = pos.lat();
        lng = pos.lng();
      } else if (Array.isArray(pos)) {
        lat = parseFloat(pos[0]);
        lng = parseFloat(pos[1]);
      } else if (typeof pos.lat !== "undefined" && typeof pos.lng !== "undefined") {
        lat = typeof pos.lat === "function" ? pos.lat() : parseFloat(pos.lat);
        lng = typeof pos.lng === "function" ? pos.lng() : parseFloat(pos.lng);
      } else if (typeof pos === "string" && pos.indexOf(",") !== -1) {
        var parts = pos.split(",");
        lat = parseFloat(parts[0]);
        lng = parseFloat(parts[1]);
      }
      if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) return null;
      return { lat: Number(lat), lng: Number(lng) };
    };
  }

  if (typeof window.wgm_create_lat_lng_adapter !== "function") {
    window.wgm_create_lat_lng_adapter = function (lat, lng) {
      var latNum = Number(parseFloat(lat));
      var lngNum = Number(parseFloat(lng));
      if (isNaN(latNum) || isNaN(lngNum)) return null;

      if (typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function") {
        try {
          var gLatLng = new google.maps.LatLng(latNum, lngNum);
          gLatLng.toLeaflet = function () { return [latNum, lngNum]; };
          gLatLng.toAzure = function () { return [lngNum, latNum]; };
          return gLatLng;
        } catch (e) {}
      }

      var adapter = {
        lat: latNum,
        lng: lngNum,
        toGoogle: function () {
          return (typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function")
            ? new google.maps.LatLng(latNum, lngNum)
            : { lat: latNum, lng: lngNum };
        },
        toLeaflet: function () { return [latNum, lngNum]; },
        toAzure: function () { return [lngNum, latNum]; }
      };

      return adapter;
    };
  }

  window.wgm_front = {
    instances: {},
    markersCache: {},
    inFlightRequests: {},

    init: function (data) {
      var self = this;
      var id = data.count;
      this.instances[id] = data;

      // Define legacy config early for themes/templates
      window["wgm_config_" + id] = data.config;

      $(document).ready(function () {
        self.initMap(id);
        self.initLightbox(id);
        self.initSelect2();
        self.initYoutube(id);
      });
    },

    /**
     * Escape HTML strings to prevent XSS
     * @param {string} str
     * @returns {string}
     */
  /**
   * Convert YouTube <iframe> embeds in description HTML to a clickable thumbnail card.
   * Google Maps InfoWindow strips <iframe> tags silently, so we replace them with
   * a thumbnail + play-button image that opens a proper modal on click.
   *
   * @param  {string} html  Raw description HTML from TinyMCE / DB
   * @return {string}       HTML with iframes replaced by thumbnail cards
   */
  wgm_process_youtube_in_desc: function (html) {
    if (!html) return html;

    function ytThumb(videoId) {
      return (
        '<div class="wgm-yt-embed" data-yt-id="' + videoId + '" role="button" tabindex="0" aria-label="Play YouTube video">' +
        '<img class="wgm-yt-thumb" src="https://img.youtube.com/vi/' + videoId + '/hqdefault.jpg" alt="YouTube video thumbnail" />' +
        '<span class="wgm-yt-play-btn" aria-hidden="true">&#9658;</span>' +
        '</div>'
      );
    }

    // Step 1: Replace YouTube <iframe> embed codes
    html = html.replace(
      /<iframe[^>]+src=["']https?:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com\/embed)\/([a-zA-Z0-9_-]{11})[^"']*["'][^>]*>[\s\S]*?<\/iframe>/gi,
      function (match, videoId) { return ytThumb(videoId); }
    );

    // Step 2: Replace <a href="youtube-url">...</a> anchor tags
    html = html.replace(
      /<a\b[^>]+href=["']https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:[^"']*[?&])?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})[^"']*["'][^>]*>[\s\S]*?<\/a>/gi,
      function (match, videoId) { return ytThumb(videoId); }
    );

    // Step 3: Replace bare YouTube URLs in text nodes only (skip HTML attributes)
    var segments = html.split(/(<[^>]*>)/);
    for (var i = 0; i < segments.length; i++) {
      if (segments[i].charAt(0) === '<') continue;
      segments[i] = segments[i].replace(
        /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:[^\s<"']*[?&])?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})[^\s<"']*/gi,
        function (match, videoId) { return ytThumb(videoId); }
      );
    }
    return segments.join('');
  },

  /**
   * Open a full-screen YouTube modal with an autoplay iframe.
   * The modal is appended to <body> — outside the InfoWindow DOM — so the
   * browser does not apply Maps sandbox restrictions to the iframe.
   *
   * @param {string} videoId  11-character YouTube video ID
   */
  wgm_open_youtube_modal: function (videoId) {
    var existing = document.getElementById("wgm-yt-modal");
    if (existing) existing.remove();

    var modal = document.createElement("div");
    modal.id = "wgm-yt-modal";
    modal.innerHTML =
      '<div class="wgm-yt-modal-overlay">' +
      '<div class="wgm-yt-modal-inner">' +
      '<button class="wgm-yt-modal-close" title="Close">&times;</button>' +
      '<div class="wgm-yt-modal-frame-wrap">' +
      '<iframe src="https://www.youtube.com/embed/' +
      videoId +
      '?autoplay=1" frameborder="0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>' +
      "</div></div></div>";

    document.body.appendChild(modal);

    modal.querySelector(".wgm-yt-modal-close").addEventListener("click", function () {
      modal.remove();
    });
    modal.querySelector(".wgm-yt-modal-overlay").addEventListener("click", function (e) {
      if (e.target === this) modal.remove();
    });
    document.addEventListener("keydown", function escHandler(e) {
      if (e.key === "Escape") {
        modal.remove();
        document.removeEventListener("keydown", escHandler);
      }
    });
  },
    escapeHTML: function (str) {
      if (!str) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    },

    /**
     * Remove theme-injected classes that might interfere with design
     * @param {string} selector
     * @param {string[]} allowed
     */
    sanitizeClasses: function (selector, allowed) {
      $(selector).each(function () {
        var $el = $(this);
        var classes = ($el.attr("class") || "").split(/\s+/);
        var filtered = classes.filter(function (c) {
          return (
            allowed.indexOf(c) !== -1 ||
            (c && c.indexOf("wgm-") === 0) ||
            (c && c.indexOf("wpgmap_") === 0)
          );
        });
        $el.attr("class", filtered.join(" "));
      });
    },

    initSelect2: function () {
      if ($.fn.select2) {
        $(".wgm-select2").each(function () {
          var $this = $(this);
          if (!$this.hasClass("select2-hidden-accessible")) {
            $this.select2({
              allowClear: true,
              width: "100%",
            });
          }
        });
      }
    },

    initMap: function (id) {
      var data = this.instances[id];
      var self = this;
      var engineType = data.engine || (window.wgm_l && window.wgm_l.engine_config && window.wgm_l.engine_config.active_engine) || "google_maps";

      var initFn = function () {
        var mapDiv = document.getElementById("srm_gmp_embed_" + id);
        if (!mapDiv) {
          console.error("WGM: Map container not found: srm_gmp_embed_" + id);
          return;
        }

        try {
          var mapAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createEngine(engineType) : null;

          if (mapAdapter) {
            mapAdapter.init(mapDiv, data);
            data.mapAdapter = mapAdapter;
            data.map = mapAdapter.getNativeMap();
          } else {
            // Direct Google Maps fallback if factory is not present
            if (typeof google !== "object" || typeof google.maps !== "object") {
              console.warn("WGM: Google Maps API not ready yet inside fallback initFn.");
              return;
            }
            var mapOptions = {
              center: new google.maps.LatLng(
                data.map_center.lat,
                data.map_center.lng
              ),
              zoom: parseInt(data.map_zoom),
              mapTypeId: google.maps.MapTypeId[data.map_type],
              scrollwheel: data.options.disable_mouse_wheel_zoom !== "Y",
              zoomControl: !!data.options.zoom_control,
              mapTypeControl: !!data.options.map_type_control,
              streetViewControl: !!data.options.street_view_control,
              fullscreenControl: !!data.options.fullscreen_control,
              rotateControl: !!data.options.rotate_control,
              scaleControl: !!data.options.scale_control,
              draggable: data.options.disable_mouse_dragging !== "Y",
              disableDoubleClickZoom:
                data.options.disable_mouse_double_click_zooming === "Y",
            };

            if (data.options.zoom_control_pos && google.maps.ControlPosition[data.options.zoom_control_pos]) {
              mapOptions.zoomControlOptions = {
                position: google.maps.ControlPosition[data.options.zoom_control_pos],
              };
            }
            if (data.options.map_type_control_pos && google.maps.ControlPosition[data.options.map_type_control_pos]) {
              mapOptions.mapTypeControlOptions = {
                position: google.maps.ControlPosition[data.options.map_type_control_pos],
              };
            }
            if (data.options.street_view_control_pos && google.maps.ControlPosition[data.options.street_view_control_pos]) {
              mapOptions.streetViewControlOptions = {
                position: google.maps.ControlPosition[data.options.street_view_control_pos],
              };
            }
            if (data.options.fullscreen_control_pos && google.maps.ControlPosition[data.options.fullscreen_control_pos]) {
              mapOptions.fullscreenControlOptions = {
                position: google.maps.ControlPosition[data.options.fullscreen_control_pos],
              };
            }
            if (data.options.rotate_control_pos && google.maps.ControlPosition[data.options.rotate_control_pos]) {
              mapOptions.rotateControlOptions = {
                position: google.maps.ControlPosition[data.options.rotate_control_pos],
              };
            }
            if (data.options.scale_control_pos && google.maps.ControlPosition[data.options.scale_control_pos]) {
              mapOptions.scaleControlOptions = {
                position: google.maps.ControlPosition[data.options.scale_control_pos],
              };
            }

            var map = new google.maps.Map(mapDiv, mapOptions);
            data.map = map;

            // Apply Theme
            if (data.theme_json) {
              try {
                map.setOptions({ styles: JSON.parse(data.theme_json) });
              } catch (e) {
                console.error("WGM: Invalid map theme JSON:", e);
              }
            }
          }

          window["wgm_map_" + id] = data.map; // For legacy/theme compatibility

          // Load Markers
          self.loadMarkers(id);

          // Initialize Search and Directions once map is ready
          self.initSearch(id);
          self.initDirections(id);

          // Trigger hooks for themes or other extensions
          $(window).trigger("wgm_map_init_" + id, { map: data.map, data: data, adapter: mapAdapter });
        } catch (e) {
          console.error("WGM: Error during map initialization:", e);
        }
      };

      if (engineType === "google_maps") {
        if (typeof google === "object" && typeof google.maps === "object") {
          initFn();
        } else {
          window.wgm_map_queue = window.wgm_map_queue || [];
          window.wgm_map_queue.push(initFn);
        }
      } else {
        initFn();
      }
    },

    /**
     * Centralized single-flight marker loader with promise aggregation and caching.
     * Prevents duplicate network requests across map canvas and marker listings.
     *
     * @param {number|string} id Shortcode instance count ID
     * @param {Object|Function} [options] Options or callback
     * @param {Function} [callback] Callback receiving array of markers
     * @returns {jQuery.Promise}
     */
    fetchMarkers: function (id, options, callback) {
      if (typeof options === "function") {
        callback = options;
        options = {};
      }
      options = options || {};
      var data = this.instances[id] || {};
      var mapId = String(options.map_id || data.map_id || id);

      var ajaxUrl =
        (options && options.ajax_url) ||
        (data && data.ajax_url) ||
        (window.wgm_data && window.wgm_data.ajax_url) ||
        (typeof ajaxurl !== "undefined" ? ajaxurl : "/wp-admin/admin-ajax.php");

      var nonce =
        (options && options.nonce) ||
        (data && data.nonces && data.nonces.marker_render) ||
        (window.wgm_data && window.wgm_data.nonces && window.wgm_data.nonces.marker_render) ||
        "";

      // 1. Return from in-memory cache if available
      if (this.markersCache && this.markersCache[mapId]) {
        var cachedMarkers = this.markersCache[mapId];
        if (typeof callback === "function") {
          try {
            callback(cachedMarkers);
          } catch (err) {
            console.error("WGM: Error in fetchMarkers cached callback:", err);
          }
        }
        var resolvedDfd = $.Deferred();
        resolvedDfd.resolve(cachedMarkers);
        return resolvedDfd.promise();
      }

      // 2. Return from in-flight request if already pending
      if (this.inFlightRequests && this.inFlightRequests[mapId]) {
        var inFlightDfd = this.inFlightRequests[mapId];
        if (typeof callback === "function") {
          inFlightDfd.done(callback);
        }
        return inFlightDfd.promise();
      }

      // 3. Initiate single-flight AJAX request
      this.markersCache = this.markersCache || {};
      this.inFlightRequests = this.inFlightRequests || {};
      var dfd = $.Deferred();
      this.inFlightRequests[mapId] = dfd;

      var self = this;
      var ajaxData = {
        action: "wpgmapembed_p_get_markers_by_map_id",
        _wgm_p_nonce: nonce,
        data: {
          map_id: mapId,
        },
      };

      $.post(ajaxUrl, ajaxData, function (response) {
        try {
          response =
            typeof response === "string" ? JSON.parse(response) : response;
        } catch (e) {
          console.error("WGM: Failed to parse markers response", e);
          response = { markers: [] };
        }

        var markers = (response && response.markers) ? response.markers : [];
        self.markersCache[mapId] = markers;
        delete self.inFlightRequests[mapId];

        dfd.resolve(markers);
      }).fail(function (xhr, status, error) {
        console.error("WGM: Failed to load markers: " + error);
        delete self.inFlightRequests[mapId];
        dfd.reject(error);
      });

      if (typeof callback === "function") {
        dfd.done(callback);
      }
      return dfd.promise();
    },

    loadMarkers: function (id) {
      var data = this.instances[id];
      var self = this;

      this.fetchMarkers(id, function (markers) {
        if (!markers || markers.length === 0) {
          return;
        }

        if (!window.custom_markers) window.custom_markers = {};
        if (!window.custom_marker_infowindows)
          window.custom_marker_infowindows = {};
        window.custom_markers[id] = [];
        window.custom_marker_infowindows[id] = [];

        // Legacy config global for themes
        window["wgm_config_" + id] = data.config;

        markers.forEach(function (markerData, i) {
          markerData.marker_idx = i;
          self.addMarker(id, markerData, i);
        });

        // Trigger event for themes/templates to consume markers
        $(window).trigger("wgm_markers_loaded_" + id, {
          markers: markers,
        });

        // Search pre-fill logic if single marker
        if (
          markers.length === 1 &&
          data.config &&
          data.config.enable_modern_direction
        ) {
          var singleAddr = markers[0].address || markers[0].marker_name || "";
          var cleanAddr = self.escapeHTML(singleAddr.replace(/(<([^>]+)>)/gi, ""));
          var mCoords = String(markers[0].lat_lng || "").split(",");
          var $legacyTo = $("#srm_gmap_to_" + id).val(cleanAddr);
          var $modernTo = $("#wgm_dir_to_" + id).val(cleanAddr);
          if (mCoords.length === 2 && !isNaN(parseFloat(mCoords[0])) && !isNaN(parseFloat(mCoords[1]))) {
            $legacyTo.attr("data-lat", parseFloat(mCoords[0])).attr("data-lng", parseFloat(mCoords[1]));
            $modernTo.attr("data-lat", parseFloat(mCoords[0])).attr("data-lng", parseFloat(mCoords[1]));
          }
        }
      });
    },

    addMarker: function (id, markerData, index) {
      var data = this.instances[id];
      var self = this;
      var latlng = (markerData.lat_lng || "0,0").split(",");
      if (latlng.length < 2) {
        console.warn("WGM: Invalid coordinates for marker", markerData);
        return;
      }

      var anim = null;
      if (typeof google !== "undefined" && google.maps && google.maps.Animation) {
        if (markerData.animation === "BOUNCE") anim = google.maps.Animation.BOUNCE;
        if (markerData.animation === "DROP") anim = google.maps.Animation.DROP;
      }

      var marker;
      var onMarkerClickAction = function () {
        if (markerData.have_marker_link === "1") {
          var target =
            markerData.marker_link_new_tab === "1" ? "_blank" : "_self";
          window.open(markerData.marker_link, target);
        } else {
          openIW();
        }
      };

      if (data.mapAdapter && typeof data.mapAdapter.addMarker === "function") {
        marker = data.mapAdapter.addMarker({
          lat: parseFloat(latlng[0]),
          lng: parseFloat(latlng[1]),
          lat_lng: markerData.lat_lng,
          marker_name: self.escapeHTML(markerData.marker_name),
          animation: markerData.animation,
          icon: markerData.icon === "" ? data.default_icon : markerData.icon,
          id: markerData.id || index,
          marker_idx: index,
        }, onMarkerClickAction);
      } else if (typeof google !== "undefined" && google.maps) {
        marker = new google.maps.Marker({
          position: new google.maps.LatLng(
            parseFloat(latlng[0]),
            parseFloat(latlng[1])
          ),
          title: self.escapeHTML(markerData.marker_name),
          animation: anim,
          icon: markerData.icon === "" ? data.default_icon : markerData.icon,
          visible: !data.config.hide_markers,
          map: data.map,
        });
      }

      if (data.config.hide_markers && marker) {
        if (typeof marker.setVisible === "function") marker.setVisible(false);
      }

      if (marker) {
        marker.wgm_data = markerData;
        window.custom_markers[id][index] = marker;
      }

      // Infowindow preparation
      var iwContent = self.getInfoWindowContent(id, markerData);
      var infowindow = null;

      if (typeof google !== "undefined" && google.maps && google.maps.InfoWindow) {
        infowindow = new google.maps.InfoWindow({
          content: iwContent,
          maxWidth: 320,
        });
        window.custom_marker_infowindows[id][index] = infowindow;
      } else {
        window.custom_marker_infowindows[id][index] = {
          open: function (opts) {
            var anchor = (opts && opts.anchor) || marker;
            if (data.mapAdapter && typeof data.mapAdapter.openInfoWindow === "function") {
              data.mapAdapter.openInfoWindow((markerData && markerData.id) || index, iwContent, anchor);
            } else if (anchor && typeof anchor.openPopup === "function") {
              anchor.openPopup();
            }
          },
          close: function () {
            if (marker && typeof marker.closePopup === "function") {
              marker.closePopup();
            }
          }
        };
      }

      var openIW = function () {
        self.closeAllInfoWindows(id);
        if (data.mapAdapter && typeof data.mapAdapter.openInfoWindow === "function") {
          data.mapAdapter.openInfoWindow(markerData.id || index, iwContent, marker);
        } else if (infowindow) {
          infowindow.open({ anchor: marker, shouldFocus: false });
        }
      };

      // Auto-open infowindow if configured
      if (markerData.show_desc_by_default === "1") {
        openIW();
      }

      // Handle marker click behavior
      if (markerData.have_marker_link === "1") {
        // If marker has a link, navigate to it on click
        var onMarkerClick = function () {
          var target =
            markerData.marker_link_new_tab === "1" ? "_blank" : "_self";
          window.open(markerData.marker_link, target);
        };
        if (marker && marker.addListener) {
          marker.addListener("click", onMarkerClick);
        } else if (marker && marker.on) {
          marker.on("click", onMarkerClick);
        }
      } else {
        // If no link, always open infowindow on click (regardless of show_desc_by_default)
        if (marker && marker.addListener) {
          marker.addListener("click", openIW);
        } else if (marker && marker.on) {
          marker.on("click", openIW);
        }
      }
    },

    getInfoWindowContent: function (id, markerData) {
      var data = this.instances[id];
      var self = this;
      var hasImg = markerData.marker_image && markerData.marker_image !== "";
      if (data.marker_listing_type === "basic_list") hasImg = false;

      var imgHtml = hasImg
        ? '<div class="wgm-iw-img-wrap"><img src="' +
          markerData.marker_image +
          '" class="wgm-infowindow-img wgm-lightbox-trigger" /></div>'
        : "";
      var titleHtml = markerData.marker_name
        ? '<p class="info_content_title wgm-infowindow-title">' +
          self.escapeHTML(markerData.marker_name) +
          "</p>"
        : "";

      var dirLink = "";
      if (data.config.enable_direction_link) {
        var dirAddr = (markerData.address || markerData.lat_lng || "").replace(
          /'/g,
          "&#39;"
        );
        var dirLat = "";
        var dirLng = "";
        if (markerData.lat !== undefined && markerData.lng !== undefined) {
          dirLat = markerData.lat;
          dirLng = markerData.lng;
        } else if (markerData.lat_lng) {
          var mCoords = String(markerData.lat_lng).split(",");
          dirLat = mCoords[0] || "";
          dirLng = mCoords[1] || "";
        }
        dirLink =
          '<br><a href="#" class="wgm-get-dir-link wgm-dir-link-' +
          id +
          '" data-addr="' +
          dirAddr +
          '" data-lat="' +
          dirLat +
          '" data-lng="' +
          dirLng +
          '" style="display:inline-block;margin-top:5px;font-size:13px;">' +
          data.i18n.get_directions +
          "</a>";
      }

      var wrapperClass =
        "wgm-infowindow-wrapper" + (hasImg ? " wgm-has-img" : " wgm-no-img");
      return (
        '<div class="' +
        wrapperClass +
        '">' +
        imgHtml +
        '<div class="wgm-infowindow-content">' +
        titleHtml +
        '<div class="wgm-iw-desc">' +
        self.wgm_process_youtube_in_desc(markerData.marker_desc) +
        "</div>" +
        dirLink +
        "</div>" +
        "</div>"
      );
    },

    closeAllInfoWindows: function (id) {
      var data = this.instances[id];
      if (data && data.mapAdapter && typeof data.mapAdapter.closeAllInfoWindows === "function") {
        data.mapAdapter.closeAllInfoWindows();
      }
      if (
        window.custom_marker_infowindows &&
        window.custom_marker_infowindows[id]
      ) {
        window.custom_marker_infowindows[id].forEach(function (iw) {
          if (iw && typeof iw.close === "function") iw.close();
        });
      }
    },

    /**
     * Universal marker focus handler (pans, zooms, and opens infowindow/popup across all engines)
     *
     * @param {string|number} id Map instance ID
     * @param {number} idx Marker index in custom_markers
     * @param {Object} options Optional settings { zoom, bounce, skipInfoWindow }
     */
    focusMarker: function (id, idx, options) {
      var self = this;
      var data = this.instances[id];
      if (!data || !window.custom_markers || !window.custom_markers[id]) return;
      var markerObj = window.custom_markers[id][idx];
      if (!markerObj) return;

      var lat = null, lng = null;
      if (typeof markerObj.getLatLng === "function") {
        var ll = markerObj.getLatLng();
        lat = ll.lat;
        lng = ll.lng;
      } else if (typeof markerObj.getPosition === "function") {
        var pos = markerObj.getPosition();
        if (pos) {
          lat = typeof pos.lat === "function" ? pos.lat() : pos.lat;
          lng = typeof pos.lng === "function" ? pos.lng() : pos.lng;
        }
      }

      if ((lat === null || lng === null || isNaN(lat) || isNaN(lng)) && markerObj.wgm_data) {
        var coords = markerObj.wgm_data.lat_lng ? String(markerObj.wgm_data.lat_lng).split(",") : [markerObj.wgm_data.lat, markerObj.wgm_data.lng];
        lat = parseFloat(coords[0]);
        lng = parseFloat(coords[1]);
      }

      if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) return;

      var targetZoom = (options && options.zoom) || 15;

      // 1. Pan and zoom via map adapter or native map instance atomically
      if (data.mapAdapter && typeof data.mapAdapter.setView === "function") {
        data.mapAdapter.setView(lat, lng, targetZoom);
      } else if (data.mapAdapter && typeof data.mapAdapter.setCenter === "function") {
        data.mapAdapter.setCenter(lat, lng, targetZoom);
      } else if (data.map) {
        if (typeof data.map.setView === "function") {
          data.map.setView([lat, lng], targetZoom, { animate: true });
        } else if (typeof data.map.panTo === "function") {
          try {
            data.map.panTo([lat, lng]);
          } catch (e1) {
            try {
              data.map.panTo(new google.maps.LatLng(lat, lng));
            } catch (e2) {}
          }
          if (typeof data.map.setZoom === "function") data.map.setZoom(targetZoom);
        }
      }

      // Optional bounce animation on Google Maps
      if (options && options.bounce && markerObj.setAnimation && typeof google !== "undefined" && google.maps && google.maps.Animation) {
        markerObj.setAnimation(google.maps.Animation.BOUNCE);
        setTimeout(function () {
          markerObj.setAnimation(null);
        }, 700);
      }

      // 2. Open infowindow / popup unless specifically skipped
      if (!options || !options.skipInfoWindow) {
        self.closeAllInfoWindows(id);
        var iwContent = self.getInfoWindowContent(id, markerObj.wgm_data || {});
        if (data.mapAdapter && typeof data.mapAdapter.openInfoWindow === "function") {
          data.mapAdapter.openInfoWindow((markerObj.wgm_data && markerObj.wgm_data.id) || idx, iwContent, markerObj);
        } else if (typeof markerObj.openPopup === "function") {
          markerObj.openPopup();
        } else if (window.custom_marker_infowindows && window.custom_marker_infowindows[id] && window.custom_marker_infowindows[id][idx]) {
          var iw = window.custom_marker_infowindows[id][idx];
          if (typeof iw.open === "function") iw.open({ anchor: markerObj, shouldFocus: false });
        }
      }
    },

    initSearch: function (id) {
      var data = this.instances[id];
      var self = this;
      var controlDiv = document.getElementById("wpgmap_search_control_" + id);
      var mapWrapper = document.getElementById("srm_gmp_embed_" + id);

      if (!controlDiv || !mapWrapper) return;

      // Sanitize classes to remove theme injection
      self.sanitizeClasses(controlDiv, ["wgm-search-control-container"]);
      var $cd = $(controlDiv);
      self.sanitizeClasses($cd.find(".wpgmap_search_box"), [
        "wpgmap_search_box",
      ]);
      self.sanitizeClasses($cd.find(".wpgmap_search_input"), [
        "wpgmap_search_input",
      ]);
      self.sanitizeClasses($cd.find(".wpgmap_search_select"), [
        "wpgmap_search_select",
      ]);
      self.sanitizeClasses($cd.find(".wpgmap_search_btn"), [
        "wpgmap_search_btn",
      ]);
      self.sanitizeClasses($cd.find(".wpgmap_search_clear"), [
        "wpgmap_search_clear",
      ]);

      // Placement logic
      if (data.config.placement === "above_map") {
        $(mapWrapper).before(controlDiv);
        $(controlDiv).show();
      } else if (data.config.placement === "below_map") {
        $(mapWrapper).after(controlDiv);
        $(controlDiv).show();
      } else {
        if (data.map && data.map.controls && typeof google !== "undefined" && google.maps && google.maps.ControlPosition) {
          data.map.controls[google.maps.ControlPosition.TOP_CENTER].push(
            controlDiv
          );
        } else {
          $(mapWrapper).prepend(controlDiv);
          $(controlDiv).css({ position: "absolute", top: "10px", left: "50%", transform: "translateX(-50%)", "z-index": 1000 });
        }
        $(controlDiv).show();
      }

      var btn = $("#wpgmap_search_btn_" + id);
      var locInput = $("#wpgmap_search_loc_" + id);
      var keyInput = $("#wpgmap_search_key_" + id);
      var radSelect = $("#wpgmap_search_radius_" + id);

      var catInput = $("#wpgmap_search_cat_" + id);
      var catPanel = $("#wpgmap_filter_panel_" + id);
      var catToggle = $("#wpgmap_filter_toggle_" + id);

      var spinner = $("#wpgmap_search_spinner_" + id);
      var notFoundMsg = $("#wpgmap_not_found_msg_" + id);

      // Bind Close Event Globally for this instance
      notFoundMsg.find(".wgm-not-found-close").on("click", function (e) {
        e.preventDefault();
        notFoundMsg.stop(true, false).animate({ opacity: 0 }, 500, function () {
          $(this).removeClass("wgm-show").css("opacity", "");
        });
        if (window["wgm_not_found_timer_" + id]) {
          clearTimeout(window["wgm_not_found_timer_" + id]);
        }
      });
      var searchCircle = null;

      var adjustWidth = function () {
        var container = $(mapWrapper).closest(".wgm-map-listing-container");
        var containerWidth = container.width();
        var mapWidth = mapWrapper.offsetWidth;

        // Adjust input visibility based on map width
        var container = $(mapWrapper).closest(".wgm-map-listing-container");
        var containerWidth = container.width();
        var mapWidth = mapWrapper.offsetWidth;

        // Container-Aware Stacking Logic
        if (containerWidth < 600) {
          container.addClass("wgm-force-stack");
        } else {
          container.removeClass("wgm-force-stack");
        }

        if (mapWidth < 480) {
          if (keyInput.length) keyInput.hide();
        } else {
          if (keyInput.length) keyInput.show();
        }
        if (mapWidth < 380) {
          if (radSelect.length) radSelect.hide();
          if (catToggle.length) catToggle.hide();
        } else {
          if (radSelect.length) radSelect.show();
          if (catToggle.length) catToggle.show();
        }
      };

      adjustWidth();

      // Use ResizeObserver if available for better performance and theme compatibility
      if (typeof ResizeObserver !== "undefined") {
        var ro = new ResizeObserver(function () {
          adjustWidth();
        });
        ro.observe(mapWrapper);
      } else {
        $(window).on("resize", adjustWidth);
      }

      if (typeof google !== "undefined" && google.maps && google.maps.event) {
        google.maps.event.addListenerOnce(data.map, "idle", adjustWidth);
      } else if (data.map && typeof data.map.once === "function") {
        data.map.once("load", adjustWidth);
      }

      if (locInput.length) {
        var isAzureEngine = data.engine === "azure" || data.engine === "azure_maps";
        var isLeafletEngine = data.engine && data.engine.indexOf("leaflet") !== -1;
        var geocoderProvider = data.geocoder || (window.wgm_l && window.wgm_l.engine_config && window.wgm_l.engine_config.active_geocoder) || "google";
        if (isLeafletEngine && geocoderProvider === "google") {
          geocoderProvider = (data.engine === "leaflet_locationiq") ? "locationiq" : "nominatim";
        } else if (isAzureEngine && geocoderProvider === "google") {
          geocoderProvider = "azure";
        }
        var geocoderAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createGeocoder(geocoderProvider) : null;
        if (geocoderAdapter && typeof geocoderAdapter.initAutocomplete === "function") {
          geocoderAdapter.initAutocomplete(locInput[0], { bounds: (data.map && typeof data.map.getBounds === "function") ? data.map.getBounds() : undefined }, function (place) {
            if (place && place.lat !== undefined && place.lng !== undefined) {
              var pLat = typeof place.lat === "function" ? place.lat() : place.lat;
              var pLng = typeof place.lng === "function" ? place.lng() : place.lng;
              locInput.attr("data-lat", pLat).attr("data-lng", pLng);
            }
          });
        } else if (typeof google !== "undefined" && google.maps && google.maps.places) {
          var autocomplete = new google.maps.places.Autocomplete(locInput[0]);
          autocomplete.bindTo("bounds", data.map);
          autocomplete.addListener("place_changed", function () {
            var p = autocomplete.getPlace();
            if (p && p.geometry && p.geometry.location) {
              locInput.attr("data-lat", p.geometry.location.lat()).attr("data-lng", p.geometry.location.lng());
            }
          });
        }
      }

      var getDistance = function (lat1, lon1, lat2, lon2) {
        var R = 6371; // km
        var dLat = ((lat2 - lat1) * Math.PI) / 180;
        var dLon = ((lon2 - lon1) * Math.PI) / 180;
        var a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };

      var updateMapAndList = function (
        centerLat,
        centerLng,
        radius,
        keyword,
        catId
      ) {
        var markers = window.custom_markers[id] || [];
        var filteredData = [];
        var isGoogleEngine = (!data.mapAdapter || data.engine === "google_maps");
        var bounds = (isGoogleEngine && typeof google !== "undefined" && google.maps && google.maps.LatLngBounds) ? new google.maps.LatLngBounds() : null;
        var hasVisible = false;
        var hasLocation = centerLat !== null && centerLng !== null;

        if (searchCircle) {
          if (data.mapAdapter && typeof data.mapAdapter.removeCircle === "function") {
            data.mapAdapter.removeCircle();
          } else if (searchCircle.setMap) {
            searchCircle.setMap(null);
          }
          searchCircle = null;
        }
        if (window["wgm_center_marker_" + id]) {
          var cm = window["wgm_center_marker_" + id];
          if (typeof cm.setMap === "function") {
            cm.setMap(null);
          } else if (typeof cm.remove === "function") {
            cm.remove();
          } else if (typeof cm.setVisible === "function") {
            cm.setVisible(false);
          }
          window["wgm_center_marker_" + id] = null;
        }

        if (hasLocation) {
          if (radius) {
            if (data.mapAdapter && typeof data.mapAdapter.drawCircle === "function") {
              searchCircle = data.mapAdapter.drawCircle(centerLat, centerLng, radius, {
                stroke_color: data.circle.stroke_color,
                stroke_opacity: data.circle.stroke_opacity,
                stroke_weight: data.circle.stroke_weight,
                fill_color: data.circle.fill_color,
                fill_opacity: data.circle.fill_opacity,
              });
            } else if (typeof google !== "undefined" && google.maps && google.maps.Circle) {
              searchCircle = new google.maps.Circle({
                strokeColor: data.circle.stroke_color,
                strokeOpacity: data.circle.stroke_opacity,
                strokeWeight: data.circle.stroke_weight,
                fillColor: data.circle.fill_color,
                fillOpacity: data.circle.fill_opacity,
                map: data.map,
                center: { lat: centerLat, lng: centerLng },
                radius: radius * 1000,
              });
            }
          }
          if (data.config.show_center_icon) {
            if (data.mapAdapter && typeof data.mapAdapter.addMarker === "function") {
              window["wgm_center_marker_" + id] = data.mapAdapter.addMarker({
                lat: centerLat,
                lng: centerLng,
                marker_name: "Search Center",
                icon: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
              });
            } else if (typeof google !== "undefined" && google.maps && google.maps.Marker) {
              window["wgm_center_marker_" + id] = new google.maps.Marker({
                position: new google.maps.LatLng(centerLat, centerLng),
                map: data.map,
                title: "Search Center",
                icon: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
              });
            }
          }
        }

        markers.forEach(function (m, i) {
          var d = Object.assign({}, m.wgm_data);
          d.marker_idx = i;
          var isVisible = true;
          var distVal = 0;

          if (hasLocation) {
            var mLatLng = m.getPosition ? m.getPosition() : (m.getLatLng ? m.getLatLng() : null);
            var mLat = mLatLng ? (typeof mLatLng.lat === "function" ? mLatLng.lat() : mLatLng.lat) : parseFloat(d.lat || 0);
            var mLng = mLatLng ? (typeof mLatLng.lng === "function" ? mLatLng.lng() : mLatLng.lng) : parseFloat(d.lng || 0);
            var distKm = getDistance(
              centerLat,
              centerLng,
              mLat,
              mLng
            );
            if (radius && distKm > radius) isVisible = false;

            if (isVisible && data.config.show_distance) {
              distVal =
                data.config.distance_unit === "miles"
                  ? distKm * 0.621371
                  : distKm;
              var unit = data.config.distance_unit === "miles" ? "miles" : "km";
              d.distance = distVal.toFixed(2) + " " + unit;
              d.distance_html =
                '<span class="wgm-distance-badge">' + d.distance + "</span>";
            }
          }

          if (isVisible && keyword) {
            var hay = (
              (d.marker_name || "") +
              " " +
              (d.marker_desc || "") +
              " " +
              (d.address || "")
            ).toLowerCase();
            if (hay.indexOf(keyword) === -1) isVisible = false;
          }

          if (isVisible && catId && catId.length > 0) {
            var markerCats = d.category_id
              ? d.category_id.toString().split(",")
              : [];
            var selectedCats = Array.isArray(catId)
              ? catId
              : [catId.toString()];
            var logic = data.config.category_selection_logic || "OR";

            if (logic === "AND") {
              // Show if marker has ALL selected categories
              for (var j = 0; j < selectedCats.length; j++) {
                if (markerCats.indexOf(selectedCats[j].toString()) === -1) {
                  isVisible = false;
                  break;
                }
              }
            } else {
              // OR logic: Show if marker has ANY of the selected categories
              var found = false;
              for (var k = 0; k < selectedCats.length; k++) {
                if (markerCats.indexOf(selectedCats[k].toString()) !== -1) {
                  found = true;
                  break;
                }
              }
              if (!found) isVisible = false;
            }
          }

          if (typeof m.setVisible === "function") {
            m.setVisible(isVisible);
          }
          if (isVisible) {
            filteredData.push(d);
            if (bounds && m.getPosition) {
              var pos = m.getPosition();
              if (pos) {
                var pLat = typeof pos.lat === "function" ? pos.lat() : pos.lat;
                var pLng = typeof pos.lng === "function" ? pos.lng() : pos.lng;
                if (!isNaN(pLat) && !isNaN(pLng) && typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function") {
                  bounds.extend(new google.maps.LatLng(Number(pLat), Number(pLng)));
                }
              }
            }
            hasVisible = true;
          }
        });

        if (hasLocation && data.config.sort_by_distance) {
          filteredData.sort(function (a, b) {
            return (
              (parseFloat(a.distance) || 0) - (parseFloat(b.distance) || 0)
            );
          });
        }

        $(window).trigger("wgm_search_update_" + id, { markers: filteredData });

        if (hasVisible) {
          notFoundMsg.removeClass("wgm-show");
          if (hasLocation && radius && searchCircle && typeof searchCircle.getBounds === "function" && typeof data.map.fitBounds === "function") {
            data.map.fitBounds(searchCircle.getBounds());
          } else if (data.mapAdapter && typeof data.mapAdapter.fitBounds === "function") {
            var visibleMarkers = markers.filter(function (m) {
              return m.getVisible ? m.getVisible() : true;
            });
            data.mapAdapter.fitBounds(visibleMarkers);
            if (data.map && data.map.getZoom && data.map.getZoom() > 15) data.map.setZoom(15);
          } else if (bounds && data.map && typeof data.map.fitBounds === "function") {
            data.map.fitBounds(bounds);
            if (data.map.getZoom && data.map.getZoom() > 15) data.map.setZoom(15);
          }
        } else {
          notFoundMsg.addClass("wgm-show");

          // Clear any existing timeout
          if (window["wgm_not_found_timer_" + id]) {
            clearTimeout(window["wgm_not_found_timer_" + id]);
          }

          // Set 8s auto-hide timer
          window["wgm_not_found_timer_" + id] = setTimeout(function () {
            notFoundMsg
              .stop(true, false)
              .animate({ opacity: 0 }, 500, function () {
                $(this).removeClass("wgm-show").css("opacity", "");
              });
          }, 8000);

          if (hasLocation) {
            if (data.mapAdapter && typeof data.mapAdapter.setCenter === "function") {
              data.mapAdapter.setCenter(centerLat, centerLng, 10);
            } else if (data.map) {
              if (typeof data.map.setCenter === "function") {
                data.map.setCenter({ lat: centerLat, lng: centerLng });
              }
              if (typeof data.map.setZoom === "function") {
                data.map.setZoom(10);
              }
            }
          }
        }
      };

      var executeSearch = function () {
        var loc = locInput.length ? locInput.val().trim() : "";
        var key = keyInput.length ? keyInput.val().trim().toLowerCase() : "";
        var rad =
          radSelect.length && radSelect.val()
            ? parseFloat(radSelect.val())
            : null;
        var cat =
          catInput.length && catInput.val()
            ? catInput.val().split(",") // Pass array of strings
            : null;

        if (loc) {
          // Check if coordinates were already resolved via autocomplete selection
          var preLat = locInput.length ? parseFloat(locInput.attr("data-lat")) : NaN;
          var preLng = locInput.length ? parseFloat(locInput.attr("data-lng")) : NaN;
          if (!isNaN(preLat) && !isNaN(preLng)) {
            updateMapAndList(preLat, preLng, rad, key, cat);
            return;
          }

          spinner.show();
          var isAzureEngine = data.engine === "azure" || data.engine === "azure_maps";
          var isLeafletEngine = data.engine && data.engine.indexOf("leaflet") !== -1;
          var geocoderProvider = data.geocoder || (window.wgm_l && window.wgm_l.engine_config && window.wgm_l.engine_config.active_geocoder) || "google";
          if (isLeafletEngine && geocoderProvider === "google") {
            geocoderProvider = (data.engine === "leaflet_locationiq") ? "locationiq" : "nominatim";
          } else if (isAzureEngine && geocoderProvider === "google") {
            geocoderProvider = "azure";
          }
          var geocoderAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createGeocoder(geocoderProvider) : null;

          if (geocoderAdapter && typeof geocoderAdapter.geocode === "function") {
            geocoderAdapter.geocode(loc, function (res, status) {
              spinner.hide();
              if (status === "OK" && res) {
                var resLat = typeof res.lat === "function" ? res.lat() : res.lat;
                var resLng = typeof res.lng === "function" ? res.lng() : res.lng;
                updateMapAndList(parseFloat(resLat), parseFloat(resLng), rad, key, cat);
              } else {
                alert("Geocode was not successful: " + (status || "Unknown error"));
              }
            });
          } else if (typeof google !== "undefined" && google.maps && google.maps.Geocoder) {
            var geocoder = new google.maps.Geocoder();
            geocoder.geocode({ address: loc }, function (results, status) {
              spinner.hide();
              if (status === "OK" && results && results[0]) {
                var pos = results[0].geometry.location;
                updateMapAndList(pos.lat(), pos.lng(), rad, key, cat);
              } else {
                alert("Geocode was not successful: " + (status || "Unknown error"));
              }
            });
          } else {
            spinner.hide();
          }
        } else {
          updateMapAndList(null, null, null, key, cat);
        }
      };

      btn.on("click", executeSearch);

      // Clear button functionality
      var clearBtn = $("#wpgmap_search_clear_" + id);

      // Show/hide clear button based on input values
      var toggleClearBtn = function () {
        var hasLocation = locInput.length && locInput.val().trim() !== "";
        var hasKeyword = keyInput.length && keyInput.val().trim() !== "";
        var hasRadius = radSelect.length && radSelect.val() !== "";
        var hasCategory = catInput.length && catInput.val() !== "";

        if (hasLocation || hasKeyword || hasRadius || hasCategory) {
          clearBtn.show();
        } else {
          clearBtn.hide();
        }
      };

      // Monitor input changes
      if (locInput.length) {
        locInput.on("input", function () {
          locInput.removeAttr("data-lat").removeAttr("data-lng");
          toggleClearBtn();
        });
      }
      if (keyInput.length) keyInput.on("input", toggleClearBtn);
      if (radSelect.length) radSelect.on("change", toggleClearBtn);
      if (catInput.length) catInput.on("change", toggleClearBtn);

      // Check initial values (for pre-loaded defaults)
      toggleClearBtn();

      // Clear button click handler
      clearBtn.on("click", function () {
        // Clear all inputs
        if (locInput.length) locInput.val("").removeAttr("data-lat").removeAttr("data-lng");
        if (keyInput.length) keyInput.val("");
        if (radSelect.length) radSelect.val("");
        if (catInput.length) catInput.val("");
        if (catPanel.length)
          catPanel.find(".wgm-front-cat-checkbox").prop("checked", false);

        // Hide clear button
        clearBtn.hide();

        // Remove search circle and center marker
        if (searchCircle) {
          if (data.mapAdapter && typeof data.mapAdapter.removeCircle === "function") {
            data.mapAdapter.removeCircle();
          } else if (searchCircle.setMap) {
            searchCircle.setMap(null);
          }
          searchCircle = null;
        }
        if (window["wgm_center_marker_" + id]) {
          var cm = window["wgm_center_marker_" + id];
          if (typeof cm.setMap === "function") {
            cm.setMap(null);
          } else if (typeof cm.remove === "function") {
            cm.remove();
          } else if (typeof cm.setVisible === "function") {
            cm.setVisible(false);
          }
          window["wgm_center_marker_" + id] = null;
        }

        // Reset all markers to visible
        var markers = window.custom_markers[id] || [];
        markers.forEach(function (m) {
          if (typeof m.setVisible === "function") {
            m.setVisible(true);
          }
        });

        // Hide not found message
        notFoundMsg.removeClass("wgm-show");

        // Trigger listing update with all markers
        var allMarkers = markers.map(function (m, i) {
          var d = Object.assign({}, m.wgm_data);
          d.marker_idx = i;
          return d;
        });
        $(window).trigger("wgm_search_update_" + id, { markers: allMarkers });

        // Fit bounds to show all markers
        if (markers.length > 0) {
          if (data.mapAdapter && typeof data.mapAdapter.fitBounds === "function") {
            data.mapAdapter.fitBounds(markers);
          } else if (typeof google !== "undefined" && google.maps && google.maps.LatLngBounds) {
            var bounds = new google.maps.LatLngBounds();
            markers.forEach(function (m) {
              if (m.getPosition && m.getPosition()) bounds.extend(m.getPosition());
            });
            if (data.map && typeof data.map.fitBounds === "function") {
              data.map.fitBounds(bounds);
            }
          }
        }
      });

      var triggerSearch = function (e) {
        if (e.key === "Enter") executeSearch();
      };
      locInput.on("keydown", triggerSearch);
      if (keyInput.length) keyInput.on("keydown", triggerSearch);

      // Category Tree Builder
      if (data.categories && catPanel.length) {
        var buildCategoryTree = function (parentId) {
          var html = "";
          var children = data.categories.filter(function (cat) {
            return cat.parent_id == parentId;
          });

          if (children.length > 0) {
            if (parentId != 0) {
              html += '<ul class="wgm-filter-sublist">';
            }
            children.forEach(function (cat) {
              html += '<li class="wgm-filter-item">';
              html += "<label>";
              html +=
                '<input type="checkbox" class="wgm-front-cat-checkbox" value="' +
                self.escapeHTML(cat.id) +
                '"> ';
              html +=
                '<span class="wgm-cat-name">' +
                self.escapeHTML(cat.name) +
                "</span>";
              html += "</label>";
              html += buildCategoryTree(cat.id);
              html += "</li>";
            });
            if (parentId != 0) {
              html += "</ul>";
            }
          }
          return html;
        };

        var listHtml =
          '<div class="wgm-filter-header">' +
          '<span class="wgm-filter-close" title="Close">&times;</span>' +
          "</div>" +
          '<ul class="wgm-filter-list">' +
          buildCategoryTree(0) +
          "</ul>";

        if (data.categories.length === 0)
          listHtml = '<p class="wgm-no-cats">No categories</p>';
        catPanel.html(listHtml);

        // Toggle Panel
        catToggle.on("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          catPanel.toggleClass("hidden");
        });

        // Prevent closing when clicking inside panel
        catPanel.on("click", function (e) {
          e.stopPropagation();
        });

        // Close Icon Click
        catPanel.on("click", ".wgm-filter-close", function (e) {
          e.preventDefault();
          e.stopPropagation();
          catPanel.addClass("hidden");
        });

        // Close on click outside
        // Prevent closing when clicking on labels/inputs specifically (extra safety)
        catPanel.on("click", "label, input", function (e) {
          e.stopPropagation();
        });

        // Close on click outside
        $(document).on("click", function (e) {
          if (
            $(e.target).closest("#wpgmap_filter_panel_" + id).length === 0 &&
            $(e.target).closest("#wpgmap_filter_toggle_" + id).length === 0
          ) {
            catPanel.addClass("hidden");
          }
        });

        // Handle Checkbox Change -> Update Hidden Input -> Trigger Search
        catPanel.on("change", ".wgm-front-cat-checkbox", function () {
          var $this = $(this);
          var isChecked = $this.prop("checked");
          var val = $this.val();

          // Cascading Logic: Check/Uncheck all children
          // 1. Find the parent <li> of the changed checkbox
          var $parentLi = $this.closest("li");
          // 2. Find any nested <ul> which contains children
          var $childrenList = $parentLi.find("ul");
          // 3. Find all checkboxes within that list and update them
          if ($childrenList.length) {
            $childrenList
              .find(".wgm-front-cat-checkbox")
              .prop("checked", isChecked);
          }

          var selectedIds = [];
          catPanel.find(".wgm-front-cat-checkbox:checked").each(function () {
            selectedIds.push($(this).val());
          });
          catInput.val(selectedIds.join(","));
          executeSearch(); // Trigger search/filter
        });
      }

      // Check initial values (for pre-loaded defaults)
      if (catInput.length && catInput.val()) {
        var preselected = catInput.val().split(",");
        preselected.forEach(function (pid) {
          catPanel
            .find('.wgm-front-cat-checkbox[value="' + pid + '"]')
            .prop("checked", true);
        });
        executeSearch();
      }
    },

    initDirections: function (id) {
      var data = this.instances[id];
      var self = this;
      var drawer = $("#wgm_direction_drawer_" + id);
      var legacyFromInput = $("#srm_gmap_from_" + id);
      var legacyToInput = $("#srm_gmap_to_" + id);

      // Define the open directions function for both modern drawer and legacy box
      window["wgm_open_directions_" + id] = function (destination, destCoords) {
        var lat = null, lng = null;
        if (destCoords) {
          if (typeof destCoords === "object" && destCoords.lat !== undefined && destCoords.lng !== undefined) {
            lat = typeof destCoords.lat === "function" ? destCoords.lat() : destCoords.lat;
            lng = typeof destCoords.lng === "function" ? destCoords.lng() : destCoords.lng;
          } else if (typeof destCoords === "string" && destCoords.indexOf(",") !== -1) {
            var parts = destCoords.split(",");
            lat = parseFloat(parts[0]);
            lng = parseFloat(parts[1]);
          }
        }
        lat = parseFloat(lat);
        lng = parseFloat(lng);
        var hasValidCoords = !isNaN(lat) && !isNaN(lng);

        if (drawer.length) {
          // Modern drawer exists
          var toInput = $("#wgm_dir_to_" + id);
          var fromInput = $("#wgm_dir_from_" + id);
          var toggleBtn = $("#wgm_drawer_toggle_" + id);
          toInput.val(destination || "");
          if (hasValidCoords) {
            toInput.attr("data-lat", lat).attr("data-lng", lng);
          } else {
            toInput.removeAttr("data-lat").removeAttr("data-lng");
          }
          drawer.addClass("active");
          toggleBtn.fadeOut(200);
          fromInput.focus();
        } else if (legacyToInput.length) {
          // Legacy direction box exists
          legacyToInput.val(destination || "");
          if (hasValidCoords) {
            legacyToInput.attr("data-lat", lat).attr("data-lng", lng);
          } else {
            legacyToInput.removeAttr("data-lat").removeAttr("data-lng");
          }
          legacyFromInput.focus();
          // Scroll to the legacy direction box
          $("html, body").animate(
            {
              scrollTop:
                legacyToInput.closest(".wgm-legacy-direction-box").offset()
                  .top - 20,
            },
            500
          );
        } else {
          // Direct fallback to Google Maps directions
          var destStr = destination ? String(destination).trim() : "";
          if (!destStr && hasValidCoords) {
            destStr = lat + "," + lng;
          }
          if (destStr) {
            window.open("https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destStr), "_blank");
          }
        }
      };

      // Delegate events from infowindow and listing
      $(document).on("click", ".wgm-dir-link-" + id, function (e) {
        e.preventDefault();
        self.closeAllInfoWindows(id);
        var addr = $(this).data("addr");
        var lat = $(this).data("lat") || $(this).attr("data-lat");
        var lng = $(this).data("lng") || $(this).attr("data-lng");
        var coords = (lat && lng) ? { lat: parseFloat(lat), lng: parseFloat(lng) } : null;
        window["wgm_open_directions_" + id](addr, coords);
      });

      $(document).on(
        "click",
        "#wgm_listing_area_" + id + " .wgm-get-direction-btn",
        function (e) {
          e.preventDefault();
          var idx = $(this).data("idx");
          var m = (window.custom_markers && window.custom_markers[id]) ? window.custom_markers[id][idx] : null;
          var coords = null;
          var address = "";
          if (m) {
            address = (m.wgm_data && m.wgm_data.address) ? m.wgm_data.address : "";
            if (m.getLatLng && typeof m.getLatLng === "function") {
              var ll = m.getLatLng();
              coords = { lat: ll.lat, lng: ll.lng };
            } else if (m.getPosition && typeof m.getPosition === "function") {
              var pos = m.getPosition();
              coords = { lat: typeof pos.lat === "function" ? pos.lat() : pos.lat, lng: typeof pos.lng === "function" ? pos.lng() : pos.lng };
            } else if (m.wgm_data && m.wgm_data.lat_lng) {
              var parts = m.wgm_data.lat_lng.split(",");
              coords = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
            }
            if (!address && m.wgm_data && m.wgm_data.lat_lng) {
              address = m.wgm_data.lat_lng;
            }
          } else {
            var btnLat = $(this).data("lat") || $(this).attr("data-lat");
            var btnLng = $(this).data("lng") || $(this).attr("data-lng");
            if (btnLat && btnLng) {
              coords = { lat: parseFloat(btnLat), lng: parseFloat(btnLng) };
            }
            address = $(this).data("addr") || $(this).attr("data-addr") || "";
          }
          window["wgm_open_directions_" + id](address, coords);
        }
      );

      // Modern drawer initialization
      if (!drawer.length) {
        // No modern drawer, skip to legacy directions
        this.initLegacyDirections(id);
        return;
      }

      var toggleBtn = $("#wgm_drawer_toggle_" + id);
      var fromInput = $("#wgm_dir_from_" + id);
      var toInput = $("#wgm_dir_to_" + id);
      var goBtn = drawer.find(".wgm-dir-go-btn");
      var travelMode = "DRIVING";
      var resultsPanel = $("#wgm_dir_results_" + id);

      var isLeafletEngine = (data.engine && (data.engine.indexOf("leaflet_") === 0 || data.engine === "custom_tile"));
      var isAzureEngine = (data.engine === "azure_maps");

      var defaultDir = isLeafletEngine ? (data.engine === "leaflet_locationiq" ? "locationiq" : "osrm") : (isAzureEngine ? "azure" : "google");
      var dirProvider = data.directions || defaultDir;
      if (isLeafletEngine && dirProvider === "google") {
        dirProvider = (data.engine === "leaflet_locationiq") ? "locationiq" : "osrm";
      } else if (isAzureEngine && dirProvider === "google") {
        dirProvider = "azure";
      }
      var routerAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createRouter(dirProvider) : null;
      var directionsRenderer = null;

      if (routerAdapter && typeof routerAdapter.createRenderer === "function") {
        directionsRenderer = routerAdapter.createRenderer(data.map, resultsPanel[0], { suppressMarkers: false });
      } else if (typeof google !== "undefined" && google.maps && google.maps.DirectionsRenderer) {
        directionsRenderer = new google.maps.DirectionsRenderer({
          map: data.map,
          suppressMarkers: false,
          panel: resultsPanel[0],
        });
      }

      toggleBtn.on("click", function () {
        drawer.addClass("active");
        toggleBtn.fadeOut(200);
      });
      drawer.find(".wgm-drawer-close").on("click", function () {
        drawer.removeClass("active");
        toggleBtn.fadeIn(200);
        if (directionsRenderer && typeof directionsRenderer.setDirections === "function") {
          directionsRenderer.setDirections({ routes: [] });
        }
        resultsPanel.empty().removeClass("active");
      });

      var defaultGeo = isLeafletEngine ? (data.engine === "leaflet_locationiq" ? "locationiq" : "nominatim") : (isAzureEngine ? "azure" : "google");
      var geocoderProvider = data.geocoder || defaultGeo;
      if (isLeafletEngine && geocoderProvider === "google") {
        geocoderProvider = (data.engine === "leaflet_locationiq") ? "locationiq" : "nominatim";
      } else if (isAzureEngine && geocoderProvider === "google") {
        geocoderProvider = "azure";
      }
      var geocoderAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createGeocoder(geocoderProvider) : null;

      var onFromSelected = function (place) {
        if (place && place.lat !== undefined && place.lng !== undefined) {
          var pLat = typeof place.lat === "function" ? place.lat() : place.lat;
          var pLng = typeof place.lng === "function" ? place.lng() : place.lng;
          fromInput.attr("data-lat", pLat).attr("data-lng", pLng);
        }
      };
      var onToSelected = function (place) {
        if (place && place.lat !== undefined && place.lng !== undefined) {
          var pLat = typeof place.lat === "function" ? place.lat() : place.lat;
          var pLng = typeof place.lng === "function" ? place.lng() : place.lng;
          toInput.attr("data-lat", pLat).attr("data-lng", pLng);
        }
      };

      if (geocoderAdapter && typeof geocoderAdapter.initAutocomplete === "function") {
        geocoderAdapter.initAutocomplete(fromInput[0], { bounds: (data.map && typeof data.map.getBounds === "function") ? data.map.getBounds() : undefined }, onFromSelected);
        geocoderAdapter.initAutocomplete(toInput[0], { bounds: (data.map && typeof data.map.getBounds === "function") ? data.map.getBounds() : undefined }, onToSelected);
      } else if (typeof google !== "undefined" && google.maps && google.maps.places) {
        var fromAuto = new google.maps.places.Autocomplete(fromInput[0]);
        fromAuto.bindTo("bounds", data.map);
        fromAuto.addListener("place_changed", function () {
          var p = fromAuto.getPlace();
          if (p && p.geometry && p.geometry.location) {
            fromInput.attr("data-lat", p.geometry.location.lat()).attr("data-lng", p.geometry.location.lng());
          }
        });

        var toAuto = new google.maps.places.Autocomplete(toInput[0]);
        toAuto.bindTo("bounds", data.map);
        toAuto.addListener("place_changed", function () {
          var p = toAuto.getPlace();
          if (p && p.geometry && p.geometry.location) {
            toInput.attr("data-lat", p.geometry.location.lat()).attr("data-lng", p.geometry.location.lng());
          }
        });
      }

      fromInput.on("input", function () {
        $(this).removeAttr("data-lat").removeAttr("data-lng");
      });
      toInput.on("input", function () {
        $(this).removeAttr("data-lat").removeAttr("data-lng");
      });

      drawer.find(".wgm-travel-btn").on("click", function () {
        drawer.find(".wgm-travel-btn").removeClass("active");
        $(this).addClass("active");
        var m = $(this).data("mode");
        if (m === "CYCLING" || m === "bike" || m === "bicycle") m = "BICYCLING";
        travelMode = m;
        // Live re-routing if both origin and destination have values
        if (fromInput.val().trim() && toInput.val().trim()) {
          goBtn.trigger("click");
        }
      });

      // Live re-routing when avoidance preferences change
      drawer.find(".wgm-avoid-tolls, .wgm-avoid-highways, .wgm-avoid-ferries").on("change", function () {
        if (fromInput.val().trim() && toInput.val().trim()) {
          goBtn.trigger("click");
        }
      });

      drawer.find(".wgm-dir-adv-toggle").on("click", function () {
        drawer.find(".wgm-dir-adv-options").toggleClass("active");
      });

      var waypointsContainer = $("#wgm_waypoints_container_" + id);
      $("#wgm_add_waypoint_" + id).on("click", function () {
        var wpId = "wgm_wp_" + Date.now();
        var html =
          '<div class="wgm-dir-input-group wgm-waypoint-item" id="' +
          wpId +
          '">' +
          '<div class="wgm-dir-field-wrap">' +
          '<input type="text" class="wgm-dir-input wgm-waypoint-input" autocomplete="chrome-off" data-lpignore="true" data-form-type="other" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="' +
          ((data.i18n && data.i18n.via) ? data.i18n.via : "Via...") +
          '">' +
          '<button type="button" class="wgm-remove-waypoint-btn" title="' +
          ((data.i18n && data.i18n.remove_waypoint) ? data.i18n.remove_waypoint : "Remove waypoint") +
          '">' +
          '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"></path></svg>' +
          "</button>" +
          "</div>" +
          "</div>";
        waypointsContainer.append(html);
        var wpInputEl = waypointsContainer.find("#" + wpId + " input")[0];
        if (geocoderAdapter && typeof geocoderAdapter.initAutocomplete === "function") {
          geocoderAdapter.initAutocomplete(wpInputEl, {
            bounds: (data.map && typeof data.map.getBounds === "function") ? data.map.getBounds() : undefined,
            onPlaceSelected: function (place) {
              if (place) {
                var wLat = (place.geometry && place.geometry.location && typeof place.geometry.location.lat === "function")
                  ? place.geometry.location.lat()
                  : (place.lat !== undefined ? place.lat : (place.geometry && place.geometry.location && place.geometry.location.lat));
                var wLng = (place.geometry && place.geometry.location && typeof place.geometry.location.lng === "function")
                  ? place.geometry.location.lng()
                  : (place.lng !== undefined ? place.lng : (place.geometry && place.geometry.location && place.geometry.location.lng));
                if (wLat !== undefined && wLng !== undefined) {
                  $(wpInputEl).attr("data-lat", wLat).attr("data-lng", wLng);
                }
              }
            }
          });
        } else if (typeof google !== "undefined" && google.maps && google.maps.places) {
          var wpAuto = new google.maps.places.Autocomplete(wpInputEl);
          wpAuto.bindTo("bounds", data.map);
          wpAuto.addListener("place_changed", function () {
            var pl = wpAuto.getPlace();
            if (pl && pl.geometry && pl.geometry.location) {
              $(wpInputEl).attr("data-lat", pl.geometry.location.lat()).attr("data-lng", pl.geometry.location.lng());
            }
          });
        }
        $(wpInputEl).on("input", function () {
          $(this).removeAttr("data-lat").removeAttr("data-lng");
        });
        $("#" + wpId + " .wgm-remove-waypoint-btn").on("click", function () {
          $("#" + wpId).remove();
          if (fromInput.val().trim() && toInput.val().trim()) {
            goBtn.trigger("click");
          }
        });
      });

      drawer.find(".wgm-current-loc-btn").on("click", function () {
        var btn = $(this);
        var targetInput = btn.closest(".wgm-dir-field-wrap").find("input");
        if (!targetInput.length) targetInput = btn.siblings("input");
        if (navigator.geolocation) {
          btn.css("opacity", "0.5");
          navigator.geolocation.getCurrentPosition(
            function (position) {
              btn.css("opacity", "1");
              targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
              var coordStr = position.coords.latitude.toFixed(6) + ", " + position.coords.longitude.toFixed(6);
              if (geocoderAdapter && typeof geocoderAdapter.reverseGeocode === "function") {
                geocoderAdapter.reverseGeocode(position.coords.latitude, position.coords.longitude, function (addr) {
                  targetInput.val(addr || coordStr).trigger("change");
                  targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
                });
              } else if (typeof google !== "undefined" && google.maps && google.maps.Geocoder) {
                var geocoder = new google.maps.Geocoder();
                geocoder.geocode(
                  {
                    location: {
                      lat: position.coords.latitude,
                      lng: position.coords.longitude,
                    },
                  },
                  function (results, status) {
                    if (status === "OK" && results && results[0])
                      targetInput.val(results[0].formatted_address).trigger("change");
                    else
                      targetInput.val(coordStr).trigger("change");
                    targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
                  }
                );
              } else {
                targetInput.val(coordStr).trigger("change");
                targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
              }
            },
            function (error) {
              btn.css("opacity", "1");
              console.error("Geolocation error:", error);
              alert(
                (data.i18n.geo_fail || "Unable to get your location") +
                  ": " +
                  error.message
              );
            }
          );
        } else {
          alert(data.i18n.geo_not_supported);
        }
      });

      goBtn.on("click", function () {
        var origin = fromInput.val().trim();
        var destination = toInput.val().trim();
        var waypoints = [];
        drawer.find(".wgm-waypoint-input").each(function () {
          var val = $(this).val().trim();
          if (val) waypoints.push({ location: val, stopover: true });
        });

        if (!origin || !destination) {
          alert(data.i18n.origin_dest_required);
          return;
        }

        var originLat = parseFloat(fromInput.attr("data-lat"));
        var originLng = parseFloat(fromInput.attr("data-lng"));
        var originReq = origin;
        if (!isNaN(originLat) && !isNaN(originLng)) {
          originReq = { lat: originLat, lng: originLng, address: origin };
        }

        var destLat = parseFloat(toInput.attr("data-lat"));
        var destLng = parseFloat(toInput.attr("data-lng"));
        var destReq = destination;
        if (!isNaN(destLat) && !isNaN(destLng)) {
          destReq = { lat: destLat, lng: destLng, address: destination };
        }

        drawer.addClass("wgm-dir-loading");
        goBtn.addClass("wgm-loading");
        drawer.find(".wgm-travel-btn.active").addClass("wgm-loading");

        var removeLoading = function () {
          drawer.removeClass("wgm-dir-loading");
          goBtn.removeClass("wgm-loading");
          drawer.find(".wgm-travel-btn").removeClass("wgm-loading");
        };

        var rawMode = (travelMode || "DRIVING").toUpperCase();
        var modeKey = "DRIVING";
        if (rawMode === "BICYCLING" || rawMode === "CYCLING" || rawMode === "BIKE" || rawMode === "BICYCLE") {
          modeKey = "BICYCLING";
        } else if (rawMode === "WALKING" || rawMode === "FOOT" || rawMode === "PEDESTRIAN") {
          modeKey = "WALKING";
        } else if (rawMode === "TRANSIT" || rawMode === "BUS" || rawMode === "TRAIN") {
          modeKey = "TRANSIT";
        }

        var travelModeVal = (typeof google !== "undefined" && google.maps && google.maps.TravelMode && google.maps.TravelMode[modeKey])
          ? google.maps.TravelMode[modeKey]
          : modeKey;

        var request = {
          origin: originReq,
          destination: destReq,
          waypoints: waypoints,
          optimizeWaypoints: true,
          travelMode: travelModeVal,
          avoidTolls: drawer.find(".wgm-avoid-tolls").is(":checked"),
          avoidHighways: drawer.find(".wgm-avoid-highways").is(":checked"),
          avoidFerries: drawer.find(".wgm-avoid-ferries").is(":checked"),
        };

        if (routerAdapter && typeof routerAdapter.route === "function") {
          routerAdapter.route(request, function (result, status) {
            removeLoading();
            if (status === "OK" && result) {
              if (directionsRenderer && typeof directionsRenderer.setDirections === "function") {
                directionsRenderer.setDirections(result);
              }
              resultsPanel.addClass("active");
            } else {
              if (status === "ZERO_RESULTS_BICYCLING") {
                alert("Google Maps cycling directions are not available in this region. Please select Driving or Walking mode.");
              } else {
                alert("Directions request failed: " + status);
              }
            }
          });
        } else if (typeof google !== "undefined" && google.maps && google.maps.DirectionsService) {
          var directionsService = new google.maps.DirectionsService();
          directionsService.route(request, function (result, status) {
            removeLoading();
            if (status == "OK") {
              if (directionsRenderer) directionsRenderer.setDirections(result);
              resultsPanel.addClass("active");
            } else {
              if (status === "ZERO_RESULTS_BICYCLING") {
                alert("Google Maps cycling directions are not available in this region. Please select Driving or Walking mode.");
              } else {
                alert("Directions request failed: " + status);
              }
            }
          });
        } else {
          removeLoading();
        }
      });

      this.initLegacyDirections(id);
    },

    initLegacyDirections: function (id) {
      var data = this.instances[id];
      var legacySubmit = $("#wp_gmap_submit_" + id);

      if (legacySubmit.length) {
        var isLeafletEngine = (data.engine && (data.engine.indexOf("leaflet_") === 0 || data.engine === "custom_tile"));
        var isAzureEngine = (data.engine === "azure_maps");

        var defaultDir = isLeafletEngine ? (data.engine === "leaflet_locationiq" ? "locationiq" : "osrm") : (isAzureEngine ? "azure" : "google");
        var dirProvider = data.directions || defaultDir;
        if (isLeafletEngine && dirProvider === "google") {
          dirProvider = (data.engine === "leaflet_locationiq") ? "locationiq" : "osrm";
        } else if (isAzureEngine && dirProvider === "google") {
          dirProvider = "azure";
        }
        var routerAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createRouter(dirProvider) : null;
        var legacyRenderer = null;

        if (routerAdapter && typeof routerAdapter.createRenderer === "function") {
          legacyRenderer = routerAdapter.createRenderer(data.map, document.getElementById("wp_gmap_directions_" + id));
        } else if (typeof google !== "undefined" && google.maps && google.maps.DirectionsRenderer) {
          legacyRenderer = new google.maps.DirectionsRenderer({
            map: data.map,
            panel: document.getElementById("wp_gmap_directions_" + id),
          });
        }

        // Initialize Google Places Autocomplete on inputs (if Places API is available)
        var fromInput = document.getElementById("srm_gmap_from_" + id);
        var toInput = document.getElementById("srm_gmap_to_" + id);

        var defaultGeo = isLeafletEngine ? (data.engine === "leaflet_locationiq" ? "locationiq" : "nominatim") : (isAzureEngine ? "azure" : "google");
        var geocoderProvider = data.geocoder || defaultGeo;
        if (isLeafletEngine && geocoderProvider === "google") {
          geocoderProvider = (data.engine === "leaflet_locationiq") ? "locationiq" : "nominatim";
        } else if (isAzureEngine && geocoderProvider === "google") {
          geocoderProvider = "azure";
        }
        var geocoderAdapter = window.wgm_engine_factory ? window.wgm_engine_factory.createGeocoder(geocoderProvider) : null;

        var onLegacyFromSelected = function (place) {
          if (place && place.lat !== undefined && place.lng !== undefined) {
            var pLat = typeof place.lat === "function" ? place.lat() : place.lat;
            var pLng = typeof place.lng === "function" ? place.lng() : place.lng;
            $(fromInput).attr("data-lat", pLat).attr("data-lng", pLng);
          }
        };
        var onLegacyToSelected = function (place) {
          if (place && place.lat !== undefined && place.lng !== undefined) {
            var pLat = typeof place.lat === "function" ? place.lat() : place.lat;
            var pLng = typeof place.lng === "function" ? place.lng() : place.lng;
            $(toInput).attr("data-lat", pLat).attr("data-lng", pLng);
          }
        };

        // Enable autocomplete on legacy direction inputs
        if (data.options.enable_direction_form_auto_complete || data.options.enable_direction_form_auto_complete === undefined || data.options.enable_direction_form_auto_complete === "Y") {
          if (geocoderAdapter && typeof geocoderAdapter.initAutocomplete === "function") {
            if (fromInput) geocoderAdapter.initAutocomplete(fromInput, { bounds: (data.map && typeof data.map.getBounds === "function") ? data.map.getBounds() : undefined }, onLegacyFromSelected);
            if (toInput) geocoderAdapter.initAutocomplete(toInput, { bounds: (data.map && typeof data.map.getBounds === "function") ? data.map.getBounds() : undefined }, onLegacyToSelected);
          } else if (typeof google !== "undefined" && google.maps && google.maps.places) {
            if (fromInput) {
              var fromAutocomplete = new google.maps.places.Autocomplete(
                fromInput,
                {
                  fields: ["formatted_address", "geometry", "name"],
                }
              );
              fromAutocomplete.bindTo("bounds", data.map);
              fromAutocomplete.addListener("place_changed", function () {
                var p = fromAutocomplete.getPlace();
                if (p && p.geometry && p.geometry.location) {
                  $(fromInput).attr("data-lat", p.geometry.location.lat()).attr("data-lng", p.geometry.location.lng());
                }
              });
            }

            if (toInput) {
              var toAutocomplete = new google.maps.places.Autocomplete(toInput, {
                fields: ["formatted_address", "geometry", "name"],
              });
              toAutocomplete.bindTo("bounds", data.map);
              toAutocomplete.addListener("place_changed", function () {
                var p = toAutocomplete.getPlace();
                if (p && p.geometry && p.geometry.location) {
                  $(toInput).attr("data-lat", p.geometry.location.lat()).attr("data-lng", p.geometry.location.lng());
                }
              });
            }
          }
        }

        if (fromInput) {
          $(fromInput).on("input", function () {
            $(this).removeAttr("data-lat").removeAttr("data-lng");
          });
        }
        if (toInput) {
          $(toInput).on("input", function () {
            $(this).removeAttr("data-lat").removeAttr("data-lng");
          });
        }

        // Travel mode switcher for legacy box
        $("#wp_gmap_directions_" + id + " .wgm-legacy-travel-btn, .wgm-legacy-travel-btn").on("click", function () {
          $(".wgm-legacy-travel-btn").removeClass("active");
          $(this).addClass("active");
          var mode = $(this).data("mode");
          if (mode === "CYCLING" || mode === "bike" || mode === "bicycle") mode = "BICYCLING";
          $("#srm_gmap_mode_" + id).val(mode);
          if ($("#srm_gmap_from_" + id).val().trim() && $("#srm_gmap_to_" + id).val().trim()) {
            legacySubmit.trigger("click");
          }
        });

        // Location buttons for legacy box
        $(".wgm-legacy-loc-btn").on("click", function () {
          var btn = $(this);
          var targetInput = btn.closest(".wgm-legacy-field-wrap").find("input");
          if (!targetInput.length) targetInput = btn.siblings("input");
          if (navigator.geolocation) {
            btn.css("opacity", "0.5");
            navigator.geolocation.getCurrentPosition(
              function (position) {
                btn.css("opacity", "1");
                targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
                var coordStr = position.coords.latitude.toFixed(6) + ", " + position.coords.longitude.toFixed(6);
                if (geocoderAdapter && typeof geocoderAdapter.reverseGeocode === "function") {
                  geocoderAdapter.reverseGeocode(position.coords.latitude, position.coords.longitude, function (addr) {
                    targetInput.val(addr || coordStr).trigger("change");
                  });
                } else if (typeof google !== "undefined" && google.maps && google.maps.Geocoder) {
                  var geocoder = new google.maps.Geocoder();
                  geocoder.geocode(
                    {
                      location: {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude,
                      },
                    },
                    function (results, status) {
                      if (status === "OK" && results && results[0])
                        targetInput.val(results[0].formatted_address).trigger("change");
                      else
                        targetInput.val(coordStr).trigger("change");
                      targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
                    }
                  );
                } else {
                  targetInput.val(coordStr).trigger("change");
                  targetInput.attr("data-lat", position.coords.latitude).attr("data-lng", position.coords.longitude);
                }
              },
              function (error) {
                btn.css("opacity", "1");
                console.error("Geolocation error:", error);
                alert(
                  (data.i18n.geo_fail || "Unable to get your location") +
                    ": " +
                    error.message
                );
              }
            );
          } else {
            alert(
              data.i18n.geo_not_supported || "Geolocation is not supported"
            );
          }
        });

        legacySubmit.on("click", function () {
          var mode = $("#srm_gmap_mode_" + id).val(),
            from = $("#srm_gmap_from_" + id).val(),
            to = $("#srm_gmap_to_" + id).val();
          if (!from || !to) {
            $("#wp_gmap_results_" + id).hide();
            return;
          }

          var fromLat = parseFloat($("#srm_gmap_from_" + id).attr("data-lat"));
          var fromLng = parseFloat($("#srm_gmap_from_" + id).attr("data-lng"));
          var fromReq = from;
          if (!isNaN(fromLat) && !isNaN(fromLng)) {
            fromReq = { lat: fromLat, lng: fromLng, address: from };
          }

          var toLat = parseFloat($("#srm_gmap_to_" + id).attr("data-lat"));
          var toLng = parseFloat($("#srm_gmap_to_" + id).attr("data-lng"));
          var toReq = to;
          if (!isNaN(toLat) && !isNaN(toLng)) {
            toReq = { lat: toLat, lng: toLng, address: to };
          }

          $("#wp_gmap_loading_" + id).addClass("wgm-show");

          if (routerAdapter && typeof routerAdapter.route === "function") {
            routerAdapter.route({
              origin: fromReq,
              destination: toReq,
              travelMode: mode,
            }, function (response, status) {
              $("#wp_gmap_loading_" + id).removeClass("wgm-show");
              if (status === "OK" && response) {
                if (legacyRenderer && typeof legacyRenderer.setDirections === "function") {
                  legacyRenderer.setDirections(response);
                }
                $("#wp_gmap_results_" + id).show();
              } else {
                $("#wp_gmap_results_" + id).hide();
                alert("Directions request failed: " + status);
              }
            });
          } else if (typeof google !== "undefined" && google.maps && google.maps.DirectionsService) {
            var directionsService = new google.maps.DirectionsService();
            var rawLegacyMode = (mode || "DRIVING").toUpperCase();
            if (rawLegacyMode === "CYCLING" || rawLegacyMode === "BIKE" || rawLegacyMode === "BICYCLE") rawLegacyMode = "BICYCLING";
            var googleMode = (google.maps.TravelMode && google.maps.TravelMode[rawLegacyMode]) ? google.maps.TravelMode[rawLegacyMode] : rawLegacyMode;
            directionsService.route(
              {
                origin: fromReq,
                destination: toReq,
                travelMode: googleMode,
                unitSystem:
                  data.distance_unit_system === "METRIC"
                    ? (google.maps.UnitSystem ? google.maps.UnitSystem.METRIC : 0)
                    : (google.maps.UnitSystem ? google.maps.UnitSystem.IMPERIAL : 1),
              },
              function (response, status) {
                $("#wp_gmap_loading_" + id).removeClass("wgm-show");
                if (status === "OK") {
                  if (legacyRenderer) legacyRenderer.setDirections(response);
                  $("#wp_gmap_results_" + id).show();
                } else {
                  $("#wp_gmap_results_" + id).hide();
                  alert("Directions request failed: " + status);
                }
              }
            );
          }
        });
      }
    },

    initLightbox: function (id) {
      var data = this.instances[id];
      var overlay = $("#wgm-lightbox-overlay_" + id);
      var img = $("#wgm-lightbox-img_" + id);
      if (!overlay.length) return;

      // Scope to this instance's container to prevent conflicts with multiple maps
      var container = $(".wgm-map-id-" + data.map_id).eq(
        $(".wgm-map-id-" + data.map_id).index(
          $("#srm_gmp_embed_" + id).closest(".wgm-map-id-" + data.map_id)
        )
      );

      // Use instance-specific container instead of document
      container.on("click", ".wgm-lightbox-trigger", function (e) {
        e.stopPropagation();
        img.attr("src", $(this).attr("src"));
        overlay.addClass("show");
      });

      overlay.on("click", function (e) {
        if (e.target !== img[0]) overlay.removeClass("show");
      });
      overlay.find(".wgm-lightbox-close").on("click", function () {
        overlay.removeClass("show");
      });
      $(document).on("keydown", function (e) {
        if (e.key === "Escape") overlay.removeClass("show");
      });
    },

    /**
     * Initialize YouTube thumbnail click handler for this map instance.
     * Uses event delegation on the document so it works when InfoWindows
     * are opened/closed dynamically.
     *
     * @param {string|number} id  Map instance ID
     */
    initYoutube: function (id) {
      var self = this;
      // Use a namespaced event to avoid duplicate bindings across multiple map instances
      $(document).off("click.wgm_yt_" + id + " keypress.wgm_yt_" + id, ".wgm-yt-embed");
      $(document).on("click.wgm_yt_" + id + " keypress.wgm_yt_" + id, ".wgm-yt-embed", function (e) {
        if (e.type === "keypress" && e.which !== 13 && e.which !== 32) return;
        var videoId = $(this).data("yt-id");
        if (videoId) self.wgm_open_youtube_modal(videoId);
      });
    },
  };
})(jQuery);
