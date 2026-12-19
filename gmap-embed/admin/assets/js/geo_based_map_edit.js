(function ($) {
  "use strict";

  /**
   * Convert YouTube <iframe> embeds in description HTML to a clickable thumbnail card.
   * Google Maps InfoWindow strips <iframe> tags silently, so we replace them with
   * a thumbnail + play-button image that opens a proper modal on click.
   *
   * @param  {string} html  Raw description HTML from TinyMCE / DB
   * @return {string}       HTML with iframes replaced by thumbnail cards
   */
  function wgm_process_youtube_in_desc(html) {
    if (!html) return html;

    /**
     * Build thumbnail card HTML for a given YouTube video ID.
     */
    function ytThumb(videoId) {
      return (
        '<div class="wgm-yt-embed" data-yt-id="' +
        videoId +
        '" role="button" tabindex="0" aria-label="Play YouTube video">' +
        '<img class="wgm-yt-thumb" src="https://img.youtube.com/vi/' +
        videoId +
        '/hqdefault.jpg" alt="YouTube video thumbnail" />' +
        '<span class="wgm-yt-play-btn" aria-hidden="true">&#9658;</span>' +
        "</div>"
      );
    }

    // Step 1: Replace YouTube <iframe> embed codes
    html = html.replace(
      /<iframe[^>]+src=["']https?:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com\/embed)\/([a-zA-Z0-9_-]{11})[^"']*["'][^>]*>[\s\S]*?<\/iframe>/gi,
      function (match, videoId) {
        return ytThumb(videoId);
      },
    );

    // Step 2: Replace <a href="youtube-url">...</a> anchor tags
    html = html.replace(
      /<a\b[^>]+href=["']https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:[^"']*[?&])?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})[^"']*["'][^>]*>[\s\S]*?<\/a>/gi,
      function (match, videoId) {
        return ytThumb(videoId);
      },
    );

    // Step 3: Replace bare YouTube URLs inside text nodes only
    // Split into alternating [text, tag, text, tag, ...] segments so we never
    // accidentally replace a URL that is already inside an HTML attribute.
    var segments = html.split(/(<[^>]*>)/);
    for (var i = 0; i < segments.length; i++) {
      if (segments[i].charAt(0) === "<") continue; // HTML tag — skip
      segments[i] = segments[i].replace(
        /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:[^\s<"']*[?&])?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})[^\s<"']*/gi,
        function (match, videoId) {
          return ytThumb(videoId);
        },
      );
    }
    return segments.join("");
  }

  /**
   * Open a full-screen YouTube modal with an autoplay iframe.
   * The modal is appended to <body> — outside the InfoWindow DOM — so the
   * browser does not apply Maps sandbox restrictions to the iframe.
   *
   * @param {string} videoId  11-character YouTube video ID
   */
  function wgm_open_youtube_modal(videoId) {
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

    // Close handlers
    modal
      .querySelector(".wgm-yt-modal-close")
      .addEventListener("click", function () {
        modal.remove();
      });
    modal
      .querySelector(".wgm-yt-modal-overlay")
      .addEventListener("click", function (e) {
        if (e.target === this) modal.remove();
      });
    document.addEventListener("keydown", function escHandler(e) {
      if (e.key === "Escape") {
        modal.remove();
        document.removeEventListener("keydown", escHandler);
      }
    });
  }

  // Delegated click/keypress handler for YouTube thumbnails inside admin InfoWindows
  $(document).on("click keypress", ".wgm-yt-embed", function (e) {
    if (e.type === "keypress" && e.which !== 13 && e.which !== 32) return;
    var videoId = $(this).data("yt-id");
    if (videoId) wgm_open_youtube_modal(videoId);
  });

  /**
   * Internal State Management
   */
  var state = {
    map: null,
    leaflet_map: null,
    is_leaflet: false,
    active_engine: "google_maps",
    infowindow: null,
    icon: "https://maps.gstatic.com/mapfiles/api-3/images/spotlight-poi2.png",
    current_markers: {},
    current_infowindows: {},
    new_marker: null,
    new_marker_infowindow: null,
    existing_marker: null,
    existing_marker_infowindow: null,
    is_marker_edit: false,
    no_of_markers: 0,
  };

  // Expose necessary functions to window for other scripts (e.g., TinyMCE, Icon Selector)
  window.wgm_admin_map = state;

  /**
   * Resolve active engine ID from form or global config
   */
  function wgm_get_active_engine_id() {
    var $select = $("#wpgmap_map_engine");
    var val = $select.length ? $select.val() : "inherit";
    if (!val || val === "inherit") {
      val =
        (window.wgm_l &&
          window.wgm_l.engine_config &&
          window.wgm_l.engine_config.active_engine) ||
        "google_maps";
    }
    return val;
  }

  /**
   * Check whether engine ID is a Leaflet variant
   */
  function wgm_is_leaflet_engine(engineId) {
    engineId = engineId || wgm_get_active_engine_id();
    return engineId.indexOf("leaflet_") === 0 || engineId === "custom_tile";
  }
  window.wgm_is_leaflet_engine = wgm_is_leaflet_engine;

  /**
   * Check whether engine ID is Azure Maps
   */
  function wgm_is_azure_engine(engineId) {
    engineId = engineId || wgm_get_active_engine_id();
    return engineId === "azure_maps";
  }
  window.wgm_is_azure_engine = wgm_is_azure_engine;

  /**
   * Dynamically adapt Admin Map Editor UI based on active engine
   */
  function wgm_update_engine_ui() {
    var engineId = wgm_get_active_engine_id();
    var isLeaflet = wgm_is_leaflet_engine(engineId);
    var $googleRows = $(".wgm-google-only-row");
    var $googleAndAzureRows = $(".wgm-google-and-azure-row");
    var $notice = $("#wgm_engine_notice");

    $("#wgm_stadia_style_row").toggle(engineId === "leaflet_stadia");
    $("#wgm_maptiler_style_row").toggle(engineId === "leaflet_maptiler");
    $("#wgm_locationiq_style_row").toggle(engineId === "leaflet_locationiq");
    $("#wgm_azure_style_row").toggle(engineId === "azure_maps");

    if (engineId === "azure_maps") {
      $googleRows.stop(true, true).slideUp(200);
      $googleAndAzureRows.stop(true, true).slideDown(200);
      if ($notice.length) {
        var noticeMsg = '<strong>Microsoft Azure Maps Active:</strong> Map preview renders using Microsoft Azure Maps Web SDK v3 vector canvas with selected style.';
        $notice
          .html('<i class="fab fa-microsoft" style="color:#0d9488;margin-right:6px;"></i> <span>' + noticeMsg + ' Google-only options (Satellite/Terrain types, Snazzy themes, Street View) are hidden.</span>')
          .stop(true, true)
          .slideDown(200);
      }
    } else if (isLeaflet) {
      $googleRows.stop(true, true).slideUp(200);
      $googleAndAzureRows.stop(true, true).slideUp(200);
      if ($notice.length) {
        var noticeMsg = '<strong>OpenStreetMap / Leaflet Engine Active:</strong> Map preview renders using free OpenStreetMap tiles (Zero API key needed).';
        if (engineId === "leaflet_stadia") {
          noticeMsg = '<strong>Stadia Maps Preset Active:</strong> Map preview renders using Stadia high-contrast tiles (Alidade Smooth, Dark, Outdoors).';
        } else if (engineId === "leaflet_maptiler") {
          noticeMsg = '<strong>MapTiler Preset Active:</strong> Map preview renders using MapTiler tiles (Streets v2, Satellite, Topo).';
        } else if (engineId === "leaflet_locationiq") {
          noticeMsg = '<strong>LocationIQ Preset Active:</strong> Map preview renders using LocationIQ tiles (Streets, Dark, Light).';
        } else if (engineId === "custom_tile") {
          noticeMsg = '<strong>Custom Tile Server Active:</strong> Map preview renders using your custom tile server URL template.';
        }
        $notice
          .html('<i class="fas fa-info-circle"></i> <span>' + noticeMsg + ' Google-only options (Satellite/Terrain types, Snazzy themes, Street View) are hidden.</span>')
          .stop(true, true)
          .slideDown(200);
      }
    } else {
      $googleRows.stop(true, true).slideDown(200);
      $googleAndAzureRows.stop(true, true).slideDown(200);
      if ($notice.length) {
        $notice.stop(true, true).slideUp(200);
      }
    }
  }
  window.wgm_update_engine_ui = wgm_update_engine_ui;

  /**
   * Get active geocoder provider instance
   */
  function wgm_get_active_geocoder() {
    var geocoderId =
      (window.wgm_l &&
        window.wgm_l.engine_config &&
        window.wgm_l.engine_config.active_geocoder) ||
      "nominatim";
    if (window.wgm_engine_factory) {
      return window.wgm_engine_factory.createGeocoder(geocoderId);
    }
    return null;
  }

  /**
   * Create Leaflet custom or default icon
   */
  function wgm_create_leaflet_icon(iconUrl) {
    if (typeof L === "undefined") return null;

    // Ensure Leaflet default image path is configured
    if (L.Icon && L.Icon.Default && !L.Icon.Default.imagePath) {
      L.Icon.Default.imagePath = (window.wgm_l && window.wgm_l.plugin_url
        ? window.wgm_l.plugin_url
        : "") + "admin/assets/third-party/leaflet/images/";
    }

    // Default pin: use Leaflet's native default pin icon
    if (!iconUrl ||
        iconUrl.indexOf("spotlight-poi2.png") !== -1 ||
        iconUrl.indexOf("admin/assets/images/markers/default.png") !== -1) {
      if (L.Icon && L.Icon.Default) {
        return new L.Icon.Default();
      }
    }

    return L.icon({
      iconUrl: iconUrl,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -32],
    });
  }

  /**
   * Extract numeric coordinates from any format (function getters, arrays, objects, strings)
   *
   * @param {any} pos
   * @return {{ lat: number, lng: number }|null}
   */
  function wgm_extract_coord(pos) {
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
    if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
      return null;
    }
    return { lat: Number(lat), lng: Number(lng) };
  }
  window.wgm_extract_coord = wgm_extract_coord;

  /**
   * Dual-accessor LatLng adapter providing numerical properties, function getters, and engine converters
   *
   * @param {number|string} lat
   * @param {number|string} lng
   * @return {object|null}
   */
  function wgm_create_lat_lng_adapter(lat, lng) {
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
  }
  window.wgm_create_lat_lng_adapter = wgm_create_lat_lng_adapter;

  /**
   * Resilient coordinate normalizer supporting Arrays, Strings, LatLngLiterals, and google.maps.LatLng
   *
   * @param {any} pos
   * @return {{ lat: number, lng: number }|null}
   */
  function wgm_normalize_lat_lng(pos) {
    return wgm_extract_coord(pos);
  }
  window.wgm_normalize_lat_lng = wgm_normalize_lat_lng;

  /**
   * Patch google.maps.Marker prototype setPosition to universally accept and normalize
   * any coordinate format (LatLng adapter, LatLngLiteral, coordinate pair, function getters)
   */
  function wgm_patch_google_marker_proto() {
    if (typeof google !== "undefined" && google.maps && google.maps.Marker && !google.maps.Marker._wgm_patched) {
      google.maps.Marker._wgm_patched = true;
      var origProtoSetPosition = google.maps.Marker.prototype.setPosition;
      google.maps.Marker.prototype.setPosition = function (pos) {
        var c = wgm_extract_coord(pos);
        if (c && typeof google.maps.LatLng === "function") {
          return origProtoSetPosition.call(this, new google.maps.LatLng(c.lat, c.lng));
        } else if (c) {
          return origProtoSetPosition.call(this, c);
        }
        return origProtoSetPosition.call(this, pos);
      };
    }
  }
  window.wgm_patch_google_marker_proto = wgm_patch_google_marker_proto;
  wgm_patch_google_marker_proto();

  /**
   * Create admin marker pin compatible with both Google and Leaflet
   */
  function wgm_create_admin_marker(options) {
    if (!options) return null;
    var norm = wgm_normalize_lat_lng(options.position);
    if (!norm) {
      console.warn("WGM: Invalid marker position", options ? options.position : null);
      return null;
    }

    if (state.is_azure && state.azure_map && typeof atlas !== "undefined") {
      var azMarkerOpts = {
        position: [norm.lng, norm.lat],
        draggable: !!options.draggable,
        text: options.title || "",
      };
      var hasCustomIcon = options.icon &&
        options.icon.indexOf("spotlight-poi2.png") === -1 &&
        options.icon.indexOf("admin/assets/images/markers/default.png") === -1;
      if (hasCustomIcon) {
        azMarkerOpts.htmlContent = '<div class="wgm-azure-marker-custom"><img src="' + options.icon + '" style="width:32px;height:32px;" /></div>';
      } else {
        azMarkerOpts.color = "#ef4444";
      }
      var azMarker = new atlas.HtmlMarker(azMarkerOpts);
      state.azure_map.markers.add(azMarker);

      azMarker.setPosition = function (pos) {
        var n = wgm_normalize_lat_lng(pos);
        if (n) {
          this.setOptions({ position: [n.lng, n.lat] });
        }
      };
      azMarker.getPosition = function () {
        var p = this.getOptions().position;
        return wgm_create_lat_lng_adapter(p[1], p[0]);
      };
      azMarker.setIcon = function (iconUrl) {
        if (iconUrl) {
          this.setOptions({ htmlContent: '<div class="wgm-azure-marker-custom"><img src="' + iconUrl + '" style="width:32px;height:32px;" /></div>' });
        }
      };
      azMarker.setDraggable = function (enable) {
        this.setOptions({ draggable: !!enable });
      };
      azMarker.setMap = function (mapInstance) {
        if (!mapInstance) {
          if (state.azure_map) state.azure_map.markers.remove(this);
        } else if (state.azure_map) {
          state.azure_map.markers.add(this);
        }
      };
      azMarker.addListener = function (eventName, handler) {
        if (eventName === "dragend") {
          state.azure_map.events.add("dragend", this, function (e) {
            var p = azMarker.getOptions().position;
            handler({
              latLng: wgm_create_lat_lng_adapter(p[1], p[0]),
            });
          });
        } else {
          state.azure_map.events.add(eventName, this, handler);
        }
      };
      return azMarker;
    }

    if (!state.is_leaflet && !state.is_azure && typeof google !== "undefined" && google.maps && google.maps.Marker) {
      wgm_patch_google_marker_proto();

      var googleOptions = $.extend({}, options);
      googleOptions.position = (typeof google.maps.LatLng === "function")
        ? new google.maps.LatLng(norm.lat, norm.lng)
        : norm;

      var gMarker = new google.maps.Marker(googleOptions);
      return gMarker;
    }

    if (typeof L === "undefined" || !state.leaflet_map) {
      console.warn("WGM: Leaflet is not initialized for admin marker.");
      return null;
    }

    var iconObj = wgm_create_leaflet_icon(options.icon);
    var lMarker = L.marker([norm.lat, norm.lng], {
      draggable: !!options.draggable,
      icon: iconObj,
      title: options.title || "",
    }).addTo(state.leaflet_map);

    // Compatibility adapter methods
    lMarker.setPosition = function (pos) {
      var n = wgm_normalize_lat_lng(pos);
      if (n) {
        this.setLatLng([n.lat, n.lng]);
      }
    };

    lMarker.getPosition = function () {
      var ll = this.getLatLng();
      return wgm_create_lat_lng_adapter(ll.lat, ll.lng);
    };

    lMarker.setIcon = function (iconUrl) {
      L.Marker.prototype.setIcon.call(this, wgm_create_leaflet_icon(iconUrl));
    };

    lMarker.setDraggable = function (enable) {
      if (this.dragging) {
        if (enable) this.dragging.enable();
        else this.dragging.disable();
      }
    };

    lMarker.setMap = function (mapInstance) {
      if (!mapInstance) {
        this.remove();
      } else if (state.leaflet_map) {
        this.addTo(state.leaflet_map);
      }
    };

    lMarker.addListener = function (eventName, handler) {
      if (eventName === "dragend") {
        this.on("dragend", function (e) {
          var ll = e.target.getLatLng();
          handler({
            latLng: {
              lat: function () {
                return ll.lat;
              },
              lng: function () {
                return ll.lng;
              },
            },
          });
        });
      } else if (eventName === "click") {
        this.on("click", function (e) {
          handler(e);
        });
      } else {
        this.on(eventName, handler);
      }
    };

    return lMarker;
  }

  /**
   * Create admin infowindow compatible with both Google and Leaflet
   */
  function wgm_create_admin_infowindow(options) {
    if (!state.is_leaflet && typeof google !== "undefined" && google.maps && google.maps.InfoWindow) {
      return new google.maps.InfoWindow(options || {});
    }

    return {
      content: (options && options.content) || "",
      anchorMarker: null,
      setContent: function (html) {
        this.content = html;
        if (this.anchorMarker) {
          if (typeof this.anchorMarker.setPopupContent === "function") {
            this.anchorMarker.setPopupContent(html);
          } else if (typeof this.anchorMarker.bindPopup === "function") {
            this.anchorMarker.bindPopup(html);
          }
        }
      },
      open: function (opts) {
        var anchor = (opts && opts.anchor) || this.anchorMarker;
        this.anchorMarker = anchor;
        if (anchor) {
          if (typeof anchor.bindPopup === "function") {
            anchor.bindPopup(this.content);
          }
          if (typeof anchor.openPopup === "function") {
            anchor.openPopup();
          }
        }
      },
      close: function () {
        if (this.anchorMarker && typeof this.anchorMarker.closePopup === "function") {
          this.anchorMarker.closePopup();
        }
      },
      getMap: function () {
        return this.anchorMarker &&
          typeof this.anchorMarker.isPopupOpen === "function" &&
          this.anchorMarker.isPopupOpen()
          ? true
          : null;
      },
    };
  }

  /**
   * Cleanly tear down the current map canvas before switching engines
   */
  function wgm_destroy_current_map() {
    var pacEl = document.getElementById("wgm_pac_input");
    if (pacEl) {
      var searchWrap = document.querySelector(".wgm-preview-search-wrap");
      var previewContainer = document.querySelector(".wp-gmap-preview");
      if (searchWrap && pacEl.parentNode !== searchWrap) {
        searchWrap.appendChild(pacEl);
      } else if (previewContainer && pacEl.parentNode !== previewContainer) {
        previewContainer.insertBefore(pacEl, previewContainer.firstChild);
      }
      $(pacEl).show();
    }

    if (state.current_markers) {
      Object.keys(state.current_markers).forEach(function (key) {
        var m = state.current_markers[key];
        if (m && typeof m.setMap === "function") m.setMap(null);
        else if (m && typeof m.remove === "function") m.remove();
      });
      state.current_markers = {};
    }
    state.current_infowindows = {};

    if (state.new_marker) {
      if (typeof state.new_marker.setMap === "function") state.new_marker.setMap(null);
      else if (typeof state.new_marker.remove === "function") state.new_marker.remove();
      state.new_marker = null;
    }
    if (state.existing_marker) {
      if (typeof state.existing_marker.setMap === "function") state.existing_marker.setMap(null);
      else if (typeof state.existing_marker.remove === "function") state.existing_marker.remove();
      state.existing_marker = null;
    }

    if (state.leaflet_map) {
      try {
        state.leaflet_map.remove();
      } catch (e) {}
      state.leaflet_map = null;
    }

    if (state.azure_map) {
      try {
        state.azure_map.dispose();
      } catch (e) {}
      state.azure_map = null;
    }

    var mapDiv = _wgm_e("wgm_map");
    if (mapDiv) {
      mapDiv._leaflet_id = null;
      mapDiv.innerHTML = "";
    }

    state.map = null;
    state.is_leaflet = false;
    state.is_azure = false;
  }

  /**
   * Select element by ID helper
   *
   * @param {string} id - The ID of the element to select
   * @return {HTMLElement|null} The DOM element or null
   * @since 1.0.0
   */
  function _wgm_e(id) {
    return document.getElementById(id);
  }

  /**
   * Attach click handler to marker
   *
   * @param {google.maps.Marker} marker - The marker object
   * @param {Function} handler - The event handler function
   * @since 1.0.0
   */
  function wgm_attachClickHandler(marker, handler) {
    marker.addListener("click", handler);
  }

  /**
   * Generates and updates infowindow content for new or existing markers.
   * Handles both visual and text editor modes for description.
   */
  window.wgm_generate_infowindow = function () {
    var markerNameVal = $("#wpgmap_marker_name").val();
    var safeMarkerName = markerNameVal
      ? $("<div>").text(markerNameVal).html()
      : "";
    var titleHtml =
      '<p class="info_content_title" style="font-size:16px;font-weight:bold;margin:0 0 5px 0;">' +
      safeMarkerName +
      "</p>";
    var descHtml = wgm_process_youtube_in_desc(
      tmce_getContent("wpgmap_marker_desc", "wpgmap_marker_desc"),
    );

    if (state.is_marker_edit) {
      var marker_id = parseInt($(".wpgmap_marker_update").attr("markerid"), 10);
      state.existing_marker_infowindow = state.current_infowindows[marker_id];

      if (!state.existing_marker_infowindow) {
        state.existing_marker_infowindow = wgm_create_admin_infowindow();
        state.current_infowindows[marker_id] = state.existing_marker_infowindow;
      }

      var editIcon =
        '<span class="wgm_marker_edit_iw" data-markerid="' +
        marker_id +
        '" style="float:right; cursor:pointer;" title="Edit Marker"><i class="dashicons dashicons-edit"></i></span>';
      state.existing_marker_infowindow.setContent(
        editIcon + titleHtml + descHtml,
      );

      if (
        state.existing_marker &&
        $("#wpgmap_marker_infowindow_show").val() === "1"
      ) {
        state.existing_marker_infowindow.open({
          anchor: state.existing_marker,
          shouldFocus: false,
        });
      }
    } else {
      if (!state.new_marker_infowindow) {
        state.new_marker_infowindow = wgm_create_admin_infowindow();
      }

      state.new_marker_infowindow.setContent(titleHtml + descHtml);

      if (
        state.new_marker &&
        $("#wpgmap_marker_infowindow_show").val() === "1"
      ) {
        state.new_marker_infowindow.open({
          anchor: state.new_marker,
          shouldFocus: false,
        });
      }
    }
  };

  /**
   * Wrapper for generating infowindow
   */
  function wgm_openInfoWindow() {
    wgm_generate_infowindow();
  }

  /**
   * Defining Map event listeners
   *
   * @param {google.maps.Map} map - The map object
   */
  function wgm_addMapListeners(map) {
    map.addListener("center_changed", function () {
      $("#wpgmap_center_lat_lng").val(
        map.center.lat() + "," + map.center.lng(),
      );
    });

    map.addListener("zoom_changed", function () {
      $("#wpgmap_map_zoom").val(map.zoom);
    });
  }

  /**
   * Initializes listeners for an already existing map instance
   */
  function wgm_generateAlreadyInitializedMap(map_type, center_lat, center_lng) {
    if (state.map && typeof state.map.setMapTypeId === "function") {
      state.map.setMapTypeId(
        google.maps.MapTypeId[map_type] || google.maps.MapTypeId.ROADMAP,
      );
      state.map.setCenter({ lat: center_lat, lng: center_lng });
      wgm_addMapListeners(state.map);
    }
  }

  /**
   * Generate map settings object based on map type
   *
   * @param {string} map_type
   * @param {number} center_lat
   * @param {number} center_lng
   * @param {number} zoom
   * @returns {object} Google Maps options object
   * @since 1.0.0
   */
  function wgm_setMapSettingsByMapType(map_type, center_lat, center_lng, zoom) {
    var wgm_gmap_settings = {
      center: { lat: center_lat, lng: center_lng },
      zoom: zoom,
      mapTypeId: google.maps.MapTypeId.ROADMAP,
    };
    if (map_type == "ROADMAP") {
      wgm_gmap_settings.mapTypeId = google.maps.MapTypeId.ROADMAP;
    } else if (map_type == "SATELLITE") {
      wgm_gmap_settings.mapTypeId = google.maps.MapTypeId.SATELLITE;
    } else if (map_type == "HYBRID") {
      wgm_gmap_settings.mapTypeId = google.maps.MapTypeId.HYBRID;
    } else if (map_type == "TERRAIN") {
      wgm_gmap_settings.mapTypeId = google.maps.MapTypeId.TERRAIN;
    }
    return wgm_gmap_settings;
  }

  /**
   * Resolve and extract map control state independent of engine SDKs
   */
  function wgm_getAdminControlState() {
    var globalDefaults = typeof wgm_l !== "undefined" ? wgm_l : {};

    function isControlEnabled(elementId, globalDisableFlag) {
      var val = $("#" + elementId).val();
      if (val === "1") return true;
      if (val === "0") return false;
      return globalDisableFlag !== "Y";
    }

    function getControlPositionRaw(posElementId, defaultPos) {
      var val = $("#" + posElementId).val();
      return val || defaultPos || "";
    }

    return {
      zoomControl: isControlEnabled("wpgmap_zoom_control", globalDefaults.d_z_c),
      zoomPosRaw: getControlPositionRaw("wpgmap_zoom_control_pos", "RIGHT_BOTTOM"),
      mapTypeControl: isControlEnabled("wpgmap_map_type_control", globalDefaults.d_m_t_c),
      mapTypePosRaw: getControlPositionRaw("wpgmap_map_type_control_pos", "TOP_LEFT"),
      streetViewControl: isControlEnabled("wpgmap_street_view_control", globalDefaults.d_s_v),
      streetViewPosRaw: getControlPositionRaw("wpgmap_street_view_control_pos", "RIGHT_BOTTOM"),
      fullscreenControl: isControlEnabled("wpgmap_fullscreen_control", globalDefaults.d_f_s_c),
      fullscreenPosRaw: getControlPositionRaw("wpgmap_fullscreen_control_pos", "RIGHT_TOP"),
      rotateControl: isControlEnabled("wpgmap_rotate_control", "N"),
      rotatePosRaw: getControlPositionRaw("wpgmap_rotate_control_pos", "RIGHT_TOP"),
      scaleControl: isControlEnabled("wpgmap_scale_control", "N"),
      scalePosRaw: getControlPositionRaw("wpgmap_scale_control_pos", "BOTTOM_LEFT"),
    };
  }
  window.wgm_getAdminControlState = wgm_getAdminControlState;

  /**
   * Convert standard position strings to Leaflet 4-corner position strings
   */
  function wgm_toLeafletControlPosition(posRaw, fallback) {
    var p = (posRaw || fallback || "topleft").toLowerCase();
    if (p.indexOf("left") !== -1 && p.indexOf("bottom") !== -1) return "bottomleft";
    if (p.indexOf("right") !== -1 && p.indexOf("bottom") !== -1) return "bottomright";
    if (p.indexOf("left") !== -1) return "topleft";
    if (p.indexOf("right") !== -1) return "topright";
    if (p.indexOf("bottom") !== -1) return "bottomleft";
    return fallback || "topleft";
  }
  window.wgm_toLeafletControlPosition = wgm_toLeafletControlPosition;

  /**
   * Convert standard position strings to Azure Maps atlas.ControlPosition
   */
  function wgm_toAzureControlPosition(posRaw, fallback) {
    if (typeof atlas === "undefined" || !atlas.ControlPosition) {
      return fallback || "top-right";
    }
    var p = (posRaw || "").toUpperCase();
    if (p.indexOf("LEFT") !== -1 && p.indexOf("BOTTOM") !== -1) return atlas.ControlPosition.BottomLeft;
    if (p.indexOf("RIGHT") !== -1 && p.indexOf("BOTTOM") !== -1) return atlas.ControlPosition.BottomRight;
    if (p.indexOf("LEFT") !== -1) return atlas.ControlPosition.TopLeft;
    if (p.indexOf("RIGHT") !== -1) return atlas.ControlPosition.TopRight;
    if (p.indexOf("BOTTOM") !== -1) return atlas.ControlPosition.BottomLeft;
    return fallback || atlas.ControlPosition.TopRight;
  }
  window.wgm_toAzureControlPosition = wgm_toAzureControlPosition;

  /**
   * Resolve and apply map control options and custom positions for Google Maps
   */
  function wgm_getAdminControlOptions() {
    var stateCtrl = wgm_getAdminControlState();
    var options = {
      zoomControl: stateCtrl.zoomControl,
      mapTypeControl: stateCtrl.mapTypeControl,
      streetViewControl: stateCtrl.streetViewControl,
      fullscreenControl: stateCtrl.fullscreenControl,
      rotateControl: stateCtrl.rotateControl,
      scaleControl: stateCtrl.scaleControl,
    };

    if (typeof google !== "undefined" && google.maps && google.maps.ControlPosition) {
      if (stateCtrl.zoomPosRaw && google.maps.ControlPosition[stateCtrl.zoomPosRaw]) {
        options.zoomControlOptions = { position: google.maps.ControlPosition[stateCtrl.zoomPosRaw] };
      }
      if (stateCtrl.mapTypePosRaw && google.maps.ControlPosition[stateCtrl.mapTypePosRaw]) {
        options.mapTypeControlOptions = { position: google.maps.ControlPosition[stateCtrl.mapTypePosRaw] };
      }
      if (stateCtrl.streetViewPosRaw && google.maps.ControlPosition[stateCtrl.streetViewPosRaw]) {
        options.streetViewControlOptions = { position: google.maps.ControlPosition[stateCtrl.streetViewPosRaw] };
      }
      if (stateCtrl.fullscreenPosRaw && google.maps.ControlPosition[stateCtrl.fullscreenPosRaw]) {
        options.fullscreenControlOptions = { position: google.maps.ControlPosition[stateCtrl.fullscreenPosRaw] };
      }
      if (stateCtrl.rotatePosRaw && google.maps.ControlPosition[stateCtrl.rotatePosRaw]) {
        options.rotateControlOptions = { position: google.maps.ControlPosition[stateCtrl.rotatePosRaw] };
      }
      if (stateCtrl.scalePosRaw && google.maps.ControlPosition[stateCtrl.scalePosRaw]) {
        options.scaleControlOptions = { position: google.maps.ControlPosition[stateCtrl.scalePosRaw] };
      }
    }

    return options;
  }
  window.wgm_getAdminControlOptions = wgm_getAdminControlOptions;

  /**
   * Apply Admin Controls to Google Maps instance
   */
  function wgm_applyGoogleAdminControls(gmap) {
    if (!gmap || typeof gmap.setOptions !== "function") return;
    try {
      var controlOptions = wgm_getAdminControlOptions();
      gmap.setOptions(controlOptions);
    } catch (e) {
      console.error("WGM: Failed to apply Google admin map control options", e);
    }
  }
  window.wgm_applyGoogleAdminControls = wgm_applyGoogleAdminControls;

  /**
   * Apply Admin Controls to Leaflet instance dynamically
   */
  function wgm_applyLeafletAdminControls(leafMap) {
    if (!leafMap || typeof L === "undefined") return;
    try {
      var stateCtrl = wgm_getAdminControlState();
      var mapDiv = leafMap.getContainer ? leafMap.getContainer() : document.getElementById("wgm_map");

      // 1. Zoom Control
      if (leafMap.zoomControl) {
        try {
          leafMap.removeControl(leafMap.zoomControl);
        } catch (e) {}
        leafMap.zoomControl = null;
      }
      if (stateCtrl.zoomControl) {
        var zPos = wgm_toLeafletControlPosition(stateCtrl.zoomPosRaw, "topleft");
        leafMap.zoomControl = L.control.zoom({ position: zPos }).addTo(leafMap);
      }

      // 2. Fullscreen Control
      if (leafMap._adminFullscreenControl) {
        try {
          leafMap.removeControl(leafMap._adminFullscreenControl);
        } catch (e) {}
        leafMap._adminFullscreenControl = null;
      }
      if (stateCtrl.fullscreenControl) {
        var fsPos = wgm_toLeafletControlPosition(stateCtrl.fullscreenPosRaw, "topright");
        var AdminFullscreen = L.Control.extend({
          options: { position: fsPos },
          onAdd: function () {
            var container = L.DomUtil.create("div", "leaflet-bar leaflet-control wgm-leaflet-fullscreen-control");
            var btn = L.DomUtil.create("a", "wgm-fullscreen-btn", container);
            btn.href = "#";
            btn.title = "Toggle Fullscreen Preview";
            btn.setAttribute("role", "button");
            btn.setAttribute("aria-label", "Toggle Fullscreen Preview");
            btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>';
            L.DomEvent.disableClickPropagation(container);
            L.DomEvent.disableScrollPropagation(container);
            L.DomEvent.on(btn, "click", function (e) {
              L.DomEvent.stop(e);
              if (!document.fullscreenElement && !document.webkitFullscreenElement) {
                if (mapDiv.requestFullscreen) mapDiv.requestFullscreen();
                else if (mapDiv.webkitRequestFullscreen) mapDiv.webkitRequestFullscreen();
              } else {
                if (document.exitFullscreen) document.exitFullscreen();
                else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
              }
            });
            return container;
          },
        });
        leafMap._adminFullscreenControl = new AdminFullscreen().addTo(leafMap);
      }

      // 3. Scale Control
      if (leafMap._adminScaleControl) {
        try {
          leafMap.removeControl(leafMap._adminScaleControl);
        } catch (e) {}
        leafMap._adminScaleControl = null;
      }
      if (stateCtrl.scaleControl) {
        var scPos = wgm_toLeafletControlPosition(stateCtrl.scalePosRaw, "bottomleft");
        leafMap._adminScaleControl = L.control.scale({ position: scPos, metric: true, imperial: true }).addTo(leafMap);
      }
    } catch (e) {
      console.error("WGM: Failed to apply Leaflet admin map control options", e);
    }
  }
  window.wgm_applyLeafletAdminControls = wgm_applyLeafletAdminControls;

  /**
   * Apply Admin Controls to Azure Maps instance dynamically
   */
  function wgm_applyAzureAdminControls(azMap) {
    if (!azMap || typeof atlas === "undefined" || !atlas.Map) return;
    try {
      if (!azMap._adminControls) {
        azMap._adminControls = {
          zoom: null,
          style: null,
          rotate: [],
          scale: null,
          fullscreen: null,
        };
      }
      var stateCtrl = wgm_getAdminControlState();
      var mapDiv = azMap.getMapContainer ? azMap.getMapContainer() : document.getElementById("wgm_map");

      // 1. Zoom Control
      if (azMap._adminControls.zoom) {
        try {
          azMap.controls.remove(azMap._adminControls.zoom);
        } catch (e) {}
        azMap._adminControls.zoom = null;
      }
      if (stateCtrl.zoomControl) {
        var zPos = wgm_toAzureControlPosition(stateCtrl.zoomPosRaw, atlas.ControlPosition.TopRight);
        azMap._adminControls.zoom = new atlas.control.ZoomControl();
        azMap.controls.add(azMap._adminControls.zoom, { position: zPos });
      }

      // 2. Map Type / Style Control
      if (azMap._adminControls.style) {
        try {
          azMap.controls.remove(azMap._adminControls.style);
        } catch (e) {}
        azMap._adminControls.style = null;
      }
      if (stateCtrl.mapTypeControl) {
        var mtPos = wgm_toAzureControlPosition(stateCtrl.mapTypePosRaw, atlas.ControlPosition.TopRight);
        azMap._adminControls.style = new atlas.control.StyleControl({
          mapStyles: [
            "road",
            "satellite",
            "satellite_road_labels",
            "grayscale_dark",
            "grayscale_light",
            "night",
            "road_shaded_relief",
            "high_contrast_dark",
          ],
        });
        azMap.controls.add(azMap._adminControls.style, { position: mtPos });
      }

      // 3. Rotate Control (Compass & Pitch)
      if (azMap._adminControls.rotate && azMap._adminControls.rotate.length) {
        azMap._adminControls.rotate.forEach(function (ctrl) {
          try {
            azMap.controls.remove(ctrl);
          } catch (e) {}
        });
        azMap._adminControls.rotate = [];
      }
      if (stateCtrl.rotateControl) {
        var rotPos = wgm_toAzureControlPosition(stateCtrl.rotatePosRaw, atlas.ControlPosition.TopRight);
        var compass = new atlas.control.CompassControl();
        var pitch = new atlas.control.PitchControl();
        azMap._adminControls.rotate = [compass, pitch];
        azMap.controls.add([compass, pitch], { position: rotPos });
      }

      // 4. Scale Control
      if (azMap._adminControls.scale) {
        try {
          azMap.controls.remove(azMap._adminControls.scale);
        } catch (e) {}
        azMap._adminControls.scale = null;
      }
      if (stateCtrl.scaleControl && atlas.control && atlas.control.ScaleControl) {
        var scPos = wgm_toAzureControlPosition(stateCtrl.scalePosRaw, atlas.ControlPosition.BottomLeft);
        azMap._adminControls.scale = new atlas.control.ScaleControl({ style: "bar" });
        azMap.controls.add(azMap._adminControls.scale, { position: scPos });
      }

      // 5. Fullscreen Control
      if (azMap._adminControls.fullscreen) {
        try {
          azMap.controls.remove(azMap._adminControls.fullscreen);
        } catch (e) {}
        azMap._adminControls.fullscreen = null;
      }
      if (stateCtrl.fullscreenControl) {
        var fsPos = wgm_toAzureControlPosition(stateCtrl.fullscreenPosRaw, atlas.ControlPosition.TopRight);
        var AzureAdminFullscreenControl = function (targetEl) {
          this._target = targetEl;
        };
        AzureAdminFullscreenControl.prototype.onAdd = function () {
          var container = document.createElement("div");
          container.className = "azure-maps-control-container wgm-azure-fullscreen-control";
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "wgm-azure-fullscreen-btn";
          btn.title = "Toggle Fullscreen Preview";
          btn.setAttribute("aria-label", "Toggle Fullscreen Preview");
          btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>';
          var target = this._target || mapDiv;
          btn.addEventListener("click", function (e) {
            e.preventDefault();
            if (!document.fullscreenElement && !document.webkitFullscreenElement) {
              if (target.requestFullscreen) target.requestFullscreen();
              else if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
            } else {
              if (document.exitFullscreen) document.exitFullscreen();
              else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
            }
          });
          container.appendChild(btn);
          this._container = container;
          return container;
        };
        AzureAdminFullscreenControl.prototype.onRemove = function () {
          if (this._container && this._container.parentNode) {
            this._container.parentNode.removeChild(this._container);
          }
        };
        azMap._adminControls.fullscreen = new AzureAdminFullscreenControl(mapDiv);
        azMap.controls.add(azMap._adminControls.fullscreen, { position: fsPos });
      }
    } catch (e) {
      console.error("WGM: Failed to apply Azure admin map control options", e);
    }
  }
  window.wgm_applyAzureAdminControls = wgm_applyAzureAdminControls;

  /**
   * Universal Admin Control Dispatcher across Google, Leaflet, and Azure Maps
   */
  function wgm_applyAdminControlOptions(targetMap) {
    var engineId = typeof wgm_get_active_engine_id === "function" ? wgm_get_active_engine_id() : "";
    var isLeaflet = (typeof wgm_is_leaflet_engine === "function" ? wgm_is_leaflet_engine(engineId) : (engineId.indexOf("leaflet_") === 0 || engineId === "custom_tile")) || state.is_leaflet;
    var isAzure = (typeof wgm_is_azure_engine === "function" ? wgm_is_azure_engine(engineId) : (engineId === "azure_maps")) || state.is_azure;

    if (isAzure) {
      var azMap = state.azure_map || (targetMap && targetMap._adminControls ? targetMap : null);
      if (azMap) {
        wgm_applyAzureAdminControls(azMap);
      }
    } else if (isLeaflet) {
      var leafMap = state.leaflet_map || (targetMap && targetMap.zoomControl !== undefined ? targetMap : null);
      if (leafMap) {
        wgm_applyLeafletAdminControls(leafMap);
      }
    } else {
      var gmap = (state.map && typeof state.map.setOptions === "function") ? state.map : targetMap;
      if (gmap && typeof gmap.setOptions === "function") {
        wgm_applyGoogleAdminControls(gmap);
      }
    }
  }
  window.wgm_applyAdminControlOptions = wgm_applyAdminControlOptions;

  /**
   * Reverse geocoding to update address field from coordinates
   */
  function wgm_reverse_geocode(latLng) {
    var lat = typeof latLng.lat === "function" ? latLng.lat() : latLng.lat;
    var lng = typeof latLng.lng === "function" ? latLng.lng() : latLng.lng;

    if (!state.is_leaflet && typeof google !== "undefined" && google.maps && google.maps.Geocoder) {
      var geocoder = new google.maps.Geocoder();
      geocoder.geocode({ location: { lat: lat, lng: lng } }, function (results, status) {
        if (status === "OK" && results && results[0]) {
          $("#wpgmap_marker_address").val(results[0].formatted_address);
        }
      });
      return;
    }

    var activeGeocoder = wgm_get_active_geocoder();
    if (activeGeocoder && typeof activeGeocoder.reverseGeocode === "function") {
      activeGeocoder.reverseGeocode(lat, lng, function (arg1, arg2) {
        var addr = "";
        if (arg2 && arg2.formatted_address) {
          addr = arg2.formatted_address;
        } else if (arg1 && arg1.formatted_address) {
          addr = arg1.formatted_address;
        } else if (typeof arg1 === "string" && arg1) {
          addr = arg1;
        }
        if (addr) {
          $("#wpgmap_marker_address").val(addr);
        }
      });
    }
  }

  /**
   * Close all open infowindows on the map
   */
  function wgm_close_all_infowindows() {
    Object.values(state.current_infowindows).forEach(function (iw) {
      if (iw && typeof iw.close === "function") iw.close();
    });
    if (state.new_marker_infowindow && typeof state.new_marker_infowindow.close === "function") {
      state.new_marker_infowindow.close();
    }
    if (state.existing_marker_infowindow && typeof state.existing_marker_infowindow.close === "function") {
      state.existing_marker_infowindow.close();
    }
  }

  /**
   * Create a new marker at a specific location
   */
  function wgm_createMarkerAt(latLng) {
    if (!state.map) return;
    var norm = wgm_normalize_lat_lng(latLng);
    if (!norm) return;

    var pos =
      !state.is_leaflet &&
      typeof google !== "undefined" &&
      google.maps &&
      typeof google.maps.LatLng === "function"
        ? new google.maps.LatLng(norm.lat, norm.lng)
        : norm;

    var baseOptions = {
      position: pos,
      draggable: true,
      map: state.map,
      animation:
        typeof google !== "undefined" && google.maps && google.maps.Animation
          ? google.maps.Animation.DROP
          : undefined,
    };

    state.new_marker = wgm_create_admin_marker(baseOptions);
    if (!state.new_marker) return;

    window.wgm_generate_infowindow();

    if (typeof state.new_marker.addListener === "function") {
      state.new_marker.addListener("click", function () {
        if (state.new_marker_infowindow) {
          var isOpen = !!state.new_marker_infowindow.getMap();
          wgm_close_all_infowindows();
          if (!isOpen) {
            state.new_marker_infowindow.open({
              map: state.map,
              anchor: state.new_marker,
              shouldFocus: false,
            });
          }
        }
      });
    }

    if (state.new_marker_infowindow) {
      wgm_close_all_infowindows();
      state.new_marker_infowindow.open({
        map: state.map,
        anchor: state.new_marker,
        shouldFocus: false,
      });
    }
    wgm_addMarkerDragendListener(state.new_marker);
  }

  /**
   * Attach dragend listener to a marker to update coordinates and address
   *
   * @param {google.maps.Marker} marker
   * @since 1.0.0
   */
  function wgm_addMarkerDragendListener(marker) {
    marker.addListener("dragend", function (markerLocation) {
      var lat = markerLocation.latLng.lat();
      var lng = markerLocation.latLng.lng();
      _wgm_e("wpgmap_marker_lat_lng").value = lat + "," + lng;
      wgm_reverse_geocode(markerLocation.latLng);
    });
  }

  /**
   * Fetch this map's markers from the server and (re)draw them as pins.
   * Clears any previously-plotted pins/infowindows first so it is safe to
   * call again after the initial load (e.g. after cloning a marker).
   *
   * @since 1.9.7
   */
  function loadMarkersOnMap() {
    var ajaxData = {
      action: "wpgmapembed_get_markers_by_map_id",
      _wpnonce: wgm_l.nonces.wpgmapembed_get_markers_by_map_id,
      data: {
        map_id: wgm_l.wgm_object.map_id,
      },
    };

    $.post(ajaxurl, ajaxData, function (response) {
      try {
        if (typeof response === "string") response = JSON.parse(response);
      } catch (e) {
        console.error("WGM: Failed to parse markers response", e);
        return;
      }

      if (!response || !response.markers) return;

      // Clear any previously plotted pins/infowindows before re-rendering.
      Object.keys(state.current_markers).forEach(function (markerId) {
        var existingMarker = state.current_markers[markerId];
        if (existingMarker && typeof existingMarker.setMap === "function") {
          existingMarker.setMap(null);
        }
      });
      state.current_markers = {};
      state.current_infowindows = {};

      state.no_of_markers = response.markers.length;

      if (state.no_of_markers === 0) {
        $(".wgm_marker_create_hints").show();
      }

      if (state.no_of_markers >= 1 && wgm_l.is_premium_user !== "1") {
        $(".add_new_marker_btn_area .add_new_marker").css({ opacity: 0.5 });
        $(".add_new_marker_btn_area .wgm-pro-label").show();
      }

      wgm_patch_google_marker_proto();

      response.markers.forEach(function (marker) {
        var norm = wgm_normalize_lat_lng(marker.lat_lng);
        if (!norm) return;

        var markerPos =
          !state.is_leaflet &&
          typeof google !== "undefined" &&
          google.maps &&
          typeof google.maps.LatLng === "function"
            ? new google.maps.LatLng(norm.lat, norm.lng)
            : norm;

        var markerOptions = {
          position: markerPos,
          title: marker.marker_name,
          map: state.map,
          animation:
            typeof google !== "undefined" && google.maps && google.maps.Animation
              ? google.maps.Animation.DROP
              : undefined,
          icon: marker.icon || undefined,
        };

        var customMarker = wgm_create_admin_marker(markerOptions);
        if (!customMarker) return;

        if (marker.have_marker_link === "1") {
          wgm_attachClickHandler(customMarker, function () {
            var target =
              marker.marker_link_new_tab === "1" ? "_blank" : "_self";
            window.open(marker.marker_link, target);
          });
        }

        if (typeof customMarker.addListener === "function") {
          customMarker.addListener("click", function () {
            var iw = state.current_infowindows[parseInt(marker.id, 10)];
            if (iw) {
              var isOpen = !!iw.getMap();
              wgm_close_all_infowindows();
              if (!isOpen) {
                iw.open({
                  map: state.map,
                  anchor: state.current_markers[parseInt(marker.id, 10)],
                  shouldFocus: false,
                });
              }
            }
          });
        }

        // Infowindow Content
        var safeName = marker.marker_name
          ? $("<div>").text(marker.marker_name).html()
          : "";
        var titleHtml =
          '<p class="info_content_title" style="font-size:16px;font-weight:bold;margin:0 0 5px 0;">' +
          safeName +
          "</p>";
        var editIcon =
          '<span class="wgm_marker_edit_iw" data-markerid="' +
          marker.id +
          '" style="float:right; cursor:pointer;" title="Edit Marker"><i class="dashicons dashicons-edit"></i></span>';

        var iw = wgm_create_admin_infowindow({
          content:
            editIcon +
            titleHtml +
            wgm_process_youtube_in_desc(marker.marker_desc),
        });

        if (marker.show_desc_by_default === "1") {
          iw.open({
            map: state.map,
            anchor: customMarker,
            shouldFocus: false,
          });
        }

        state.current_markers[parseInt(marker.id, 10)] = customMarker;
        state.current_infowindows[parseInt(marker.id, 10)] = iw;
      });
    }).fail(function (xhr, status, error) {
      console.error("WGM: Failed to load markers", error);
    });
  }
  window.loadMarkersOnMap = loadMarkersOnMap;

  /**
   * Initialize Map and Autocomplete functionality
   */
  window.wgm_initAutocomplete = function (
    id,
    input,
    center_lat,
    center_lng,
    map_type,
    zoom,
  ) {
    var engineId = wgm_get_active_engine_id();
    state.active_engine = engineId;
    var isLeaflet = wgm_is_leaflet_engine(engineId);
    var isAzure = (engineId === "azure_maps");

    var mapDiv = _wgm_e(id);
    if (!mapDiv) return;

    if (state.map) {
      if (state.is_leaflet === isLeaflet && state.is_azure === isAzure) {
        if (state.is_leaflet && state.leaflet_map) {
          state.leaflet_map.setView([center_lat, center_lng], zoom);
          return false;
        } else if (state.is_azure && state.azure_map) {
          state.azure_map.setCamera({ center: [center_lng, center_lat], zoom: zoom, type: "ease" });
          return false;
        } else if (!state.is_leaflet && !state.is_azure && typeof state.map.setCenter === "function") {
          wgm_generateAlreadyInitializedMap(map_type, center_lat, center_lng);
          return false;
        }
      } else {
        wgm_destroy_current_map();
      }
    }

    if (isAzure) {
      state.is_azure = true;
      state.is_leaflet = false;
      var subKey = (window.wgm_l && window.wgm_l.azure_key) || "";
      var azStyle = $("#wpgmap_azure_style").val() || (window.wgm_l && window.wgm_l.azure_style) || "road";

      if (mapDiv._leaflet_id) {
        mapDiv._leaflet_id = null;
      }
      mapDiv.innerHTML = "";

      if (typeof atlas === "undefined" || !atlas.Map) {
        mapDiv.innerHTML = '<div style="padding:40px 20px;text-align:center;color:#475569;background:#f8fafc;border-radius:6px;"><i class="fab fa-microsoft" style="font-size:32px;color:#0d9488;"></i><br><br><strong>Microsoft Azure Maps SDK</strong><br>Loading SDK or subscription key is not configured.<br>Please ensure your key is entered in Advanced Settings.</div>';
        return;
      }

      var azMap = new atlas.Map(mapDiv, {
        center: [center_lng, center_lat],
        zoom: zoom,
        style: azStyle,
        authOptions: {
          authType: "subscriptionKey",
          subscriptionKey: subKey,
        },
      });

      state.azure_map = azMap;

      azMap.events.add("ready", function () {
        wgm_applyAzureAdminControls(azMap);
      });

      state.map = {
        center: {
          lat: function () {
            var c = azMap.getCamera().center;
            return c[1];
          },
          lng: function () {
            var c = azMap.getCamera().center;
            return c[0];
          },
        },
        zoom: zoom,
        setOptions: function () {
          wgm_applyAdminControlOptions();
        },
        setCenter: function (pos) {
          var pLat = typeof pos.lat === "function" ? pos.lat() : (pos.lat || pos[0]);
          var pLng = typeof pos.lng === "function" ? pos.lng() : (pos.lng || pos[1]);
          azMap.setCamera({ center: [parseFloat(pLng), parseFloat(pLat)], type: "ease" });
        },
        panTo: function (pos) {
          var pLat = typeof pos.lat === "function" ? pos.lat() : (pos.lat || pos[0]);
          var pLng = typeof pos.lng === "function" ? pos.lng() : (pos.lng || pos[1]);
          azMap.setCamera({ center: [parseFloat(pLng), parseFloat(pLat)], type: "ease" });
        },
        setZoom: function (z) {
          azMap.setCamera({ zoom: z, type: "ease" });
        },
        getZoom: function () {
          return azMap.getCamera().zoom;
        },
        getCenter: function () {
          var c = azMap.getCamera().center;
          return {
            lat: function () { return c[1]; },
            lng: function () { return c[0]; },
          };
        },
        fitBounds: function (bounds) {
          azMap.setCamera({ bounds: bounds, padding: 40 });
        },
        addListener: function (eventName, cb) {
          if (eventName === "center_changed") {
            azMap.events.add("move", cb);
          } else if (eventName === "zoom_changed") {
            azMap.events.add("zoomend", cb);
          } else if (eventName === "rightclick") {
            azMap.events.add("contextmenu", function (e) {
              cb({
                latLng: {
                  lat: function () { return e.position[1]; },
                  lng: function () { return e.position[0]; },
                },
              });
            });
          } else {
            azMap.events.add(eventName, cb);
          }
        },
      };

      azMap.events.add("moveend", function () {
        var c = azMap.getCamera().center;
        $("#wpgmap_center_lat_lng").val(c[1].toFixed(6) + "," + c[0].toFixed(6));
      });

      azMap.events.add("zoomend", function () {
        $("#wpgmap_map_zoom").val(azMap.getCamera().zoom);
      });

      azMap.events.add("contextmenu", function (e) {
        var latLng = {
          lat: function () { return e.position[1]; },
          lng: function () { return e.position[0]; },
        };
        wgm_showModalForMarkerAdd(latLng);
      });

      var wgm_input = document.getElementById(input);
      if (wgm_input) {
        var azSearchWrap = document.createElement("div");
        azSearchWrap.className = "wgm-azure-search-control";
        azSearchWrap.style.cssText = "position:absolute;top:15px;left:50%;transform:translateX(-50%);z-index:100;width:90%;max-width:360px;";
        azSearchWrap.appendChild(wgm_input);
        $(wgm_input).show();
        mapDiv.appendChild(azSearchWrap);

        var azGeocoder = wgm_get_active_geocoder();
        if (azGeocoder && typeof azGeocoder.initAutocomplete === "function") {
          azGeocoder.initAutocomplete(wgm_input, {}, function (place) {
            var lat = null, lng = null;
            if (place && place.geometry && place.geometry.location) {
              lat = typeof place.geometry.location.lat === "function" ? place.geometry.location.lat() : place.geometry.location.lat;
              lng = typeof place.geometry.location.lng === "function" ? place.geometry.location.lng() : place.geometry.location.lng;
            } else if (place && place.lat !== undefined && place.lng !== undefined) {
              lat = typeof place.lat === "function" ? place.lat() : place.lat;
              lng = typeof place.lng === "function" ? place.lng() : place.lng;
            }
            if (lat === null || lng === null || isNaN(parseFloat(lat)) || isNaN(parseFloat(lng))) return;
            lat = parseFloat(lat);
            lng = parseFloat(lng);
            $("#wpgmap_latlng").val(lat + "," + lng);
            $("#wpgmap_center_lat_lng").val(lat + "," + lng);
            azMap.setCamera({ center: [parseFloat(lng), parseFloat(lat)], zoom: 15, type: "ease" });
          });
        }
      }

      var markerAddressInput = document.getElementById("wpgmap_marker_address");
      if (markerAddressInput) {
        var activeGeocoder = wgm_get_active_geocoder();
        if (activeGeocoder && typeof activeGeocoder.initAutocomplete === "function") {
          activeGeocoder.initAutocomplete(markerAddressInput, {}, function (place) {
            var lat = null, lng = null;
            if (place && place.geometry && place.geometry.location) {
              lat = typeof place.geometry.location.lat === "function" ? place.geometry.location.lat() : place.geometry.location.lat;
              lng = typeof place.geometry.location.lng === "function" ? place.geometry.location.lng() : place.geometry.location.lng;
            } else if (place && place.lat !== undefined && place.lng !== undefined) {
              lat = typeof place.lat === "function" ? place.lat() : place.lat;
              lng = typeof place.lng === "function" ? place.lng() : place.lng;
            }
            if (lat === null || lng === null || isNaN(parseFloat(lat)) || isNaN(parseFloat(lng))) return;
            lat = parseFloat(lat);
            lng = parseFloat(lng);
            $("#wpgmap_marker_lat_lng").val(lat + "," + lng).trigger("change").trigger("input");
            var latLngObj = wgm_create_lat_lng_adapter(lat, lng);
            if (state.is_marker_edit) {
              if (state.existing_marker) state.existing_marker.setPosition(latLngObj);
            } else {
              if (state.new_marker) {
                state.new_marker.setPosition(latLngObj);
              } else {
                wgm_createMarkerAt(latLngObj);
              }
            }
            azMap.setCamera({ center: [parseFloat(lng), parseFloat(lat)], type: "ease" });
          });
        }
      }

      loadMarkersOnMap();
      return;
    }

    if (isLeaflet) {
      state.is_leaflet = true;

      function isWmsUrl(url) {
        if (!url || typeof url !== "string") return false;
        if (url.indexOf("{z}") !== -1 || url.indexOf("{x}") !== -1) return false;
        var lower = url.toLowerCase();
        return (
          lower.indexOf("service=wms") !== -1 ||
          lower.indexOf("service?") !== -1 ||
          lower.indexOf("wms") !== -1 ||
          lower.indexOf("geoserver") !== -1 ||
          lower.indexOf("mapserver") !== -1 ||
          lower.indexOf("terrestris") !== -1
        );
      }

      function createLeafletTileLayer(url, options) {
        options = options || {};

        if (isWmsUrl(url)) {
          var cleanBaseUrl = url.replace(/[?&]+$/, "");
          var queryParams = {};
          var qIndex = cleanBaseUrl.indexOf("?");
          if (qIndex !== -1) {
            var qs = cleanBaseUrl.substring(qIndex + 1);
            cleanBaseUrl = cleanBaseUrl.substring(0, qIndex);
            var pairs = qs.split("&");
            for (var i = 0; i < pairs.length; i++) {
              if (pairs[i]) {
                var parts = pairs[i].split("=");
                var k = decodeURIComponent(parts[0]);
                var v = parts.length > 1 ? decodeURIComponent(parts.slice(1).join("=")) : "";
                queryParams[k.toLowerCase()] = v;
              }
            }
          }

          var isTerrestris = cleanBaseUrl.toLowerCase().indexOf("terrestris") !== -1 || url.toLowerCase().indexOf("terrestris") !== -1;
          var defaultLayers = isTerrestris ? "OSM-WMS" : "0";
          var defaultAttribution = isTerrestris
            ? '&copy; <a href="https://www.terrestris.de" target="_blank" rel="noopener">terrestris</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
            : (options.attribution || "&copy; Custom WMS Server");

          var wmsOptions = {
            layers: queryParams.layers || queryParams.layer || defaultLayers,
            styles: queryParams.styles || queryParams.style || "",
            format: queryParams.format || "image/png",
            transparent: queryParams.transparent !== "false",
            version: queryParams.version || "1.1.1",
            attribution: options.attribution || defaultAttribution,
            maxZoom: options.maxZoom || 18,
          };

          for (var paramKey in queryParams) {
            if (queryParams.hasOwnProperty(paramKey)) {
              if (!wmsOptions.hasOwnProperty(paramKey) && paramKey !== "service" && paramKey !== "request") {
                wmsOptions[paramKey] = queryParams[paramKey];
              }
            }
          }

          return L.tileLayer.wms(cleanBaseUrl, wmsOptions);
        }

        var tileOptions = {
          attribution: options.attribution || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
          maxZoom: options.maxZoom || 18,
          subdomains: options.subdomains || [],
        };
        if (url.indexOf("{r}") !== -1) {
          tileOptions.r = (window.devicePixelRatio && window.devicePixelRatio > 1) ? "@2x" : "";
        }
        return L.tileLayer(url, tileOptions);
      }

      var engineConfig = (window.wgm_l && window.wgm_l.engine_config) || {};
      var tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
      var attribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
      var subdomains = [];
      var maxZoom = 19;

      if (engineId === "leaflet_osm" || engineId === "leaflet_openfreemap") {
        tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
        subdomains = [];
        attribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
      } else if (engineId === "leaflet_stadia") {
        var stadiaKey = (window.wgm_l && window.wgm_l.stadia_key) || "";
        var stadiaStyle = $("#wpgmap_stadia_style").val() || (window.wgm_l && window.wgm_l.stadia_style) || "alidade_smooth";
        tileUrl = "https://tiles.stadiamaps.com/tiles/" + encodeURIComponent(stadiaStyle) + "/{z}/{x}/{y}{r}.png" + (stadiaKey ? "?api_key=" + encodeURIComponent(stadiaKey) : "");
        attribution = '&copy; <a href="https://stadiamaps.com/" target="_blank" rel="noopener">Stadia Maps</a>, &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> &copy; <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
        subdomains = [];
        maxZoom = 20;
      } else if (engineId === "leaflet_maptiler") {
        var maptilerKey = (window.wgm_l && window.wgm_l.maptiler_key) || "";
        var maptilerStyle = $("#wpgmap_maptiler_style").val() || (window.wgm_l && window.wgm_l.maptiler_style) || "streets-v2";
        tileUrl = "https://api.maptiler.com/maps/" + encodeURIComponent(maptilerStyle) + "/{z}/{x}/{y}{r}.png" + (maptilerKey ? "?key=" + encodeURIComponent(maptilerKey) : "");
        attribution = '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap</a> contributors';
        subdomains = [];
        maxZoom = 22;
      } else if (engineId === "leaflet_locationiq") {
        var locationiqKey = (window.wgm_l && window.wgm_l.locationiq_key) || "";
        var locationiqStyle = $("#wpgmap_locationiq_style").val() || (window.wgm_l && window.wgm_l.locationiq_style) || "streets";
        tileUrl = "https://{s}-tiles.locationiq.com/v3/" + encodeURIComponent(locationiqStyle) + "/r/{z}/{x}/{y}.png" + (locationiqKey ? "?key=" + encodeURIComponent(locationiqKey) : "");
        attribution = '&copy; <a href="https://locationiq.com/?ref=gmap-embed" target="_blank" rel="noopener">LocationIQ</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
        subdomains = ["a", "b", "c"];
        maxZoom = 19;
      } else if (engineId === "custom_tile") {
        tileUrl = engineConfig.custom_tile_url || (engineConfig.engine && engineConfig.engine.tile_url) || (window.wgm_l && window.wgm_l.custom_tile_url) || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
        attribution = engineConfig.custom_tile_attr || (engineConfig.engine && engineConfig.engine.attribution) || (window.wgm_l && window.wgm_l.custom_tile_attribution) || "&copy; Custom Tiles";
      } else if (engineConfig.engine && engineConfig.engine.tile_url) {
        tileUrl = engineConfig.engine.tile_url;
        attribution = engineConfig.engine.attribution || attribution;
        subdomains = engineConfig.engine.subdomains || subdomains;
        maxZoom = engineConfig.engine.max_zoom || maxZoom;
      }

      // Universal OpenStreetMap sanitization:
      // Completely strips {s} and {a-c} subdomains and forces subdomains = []
      if (typeof tileUrl === "string" && tileUrl.indexOf("tile.openstreetmap.org") !== -1) {
        tileUrl = tileUrl.replace(/https?:\/\/(\{[a-z0-9-]+\}\.)?tile\.openstreetmap\.org/i, "https://tile.openstreetmap.org");
        subdomains = [];
      }

      if (engineConfig.engine && engineConfig.engine.leaflet_images && typeof L !== "undefined" && L.Icon && L.Icon.Default) {
        L.Icon.Default.imagePath = engineConfig.engine.leaflet_images;
      }

      if (mapDiv._leaflet_id) {
        mapDiv._leaflet_id = null;
        mapDiv.innerHTML = "";
      }

      if (typeof L === "undefined") {
        console.error("WGM: Leaflet (L) library is not available.");
        return;
      }

      var leafMap = L.map(mapDiv, {
        center: [center_lat, center_lng],
        zoom: zoom,
        maxZoom: maxZoom,
        attributionControl: true,
        zoomControl: false,
      });

      var adminTileOptions = {
        attribution: attribution,
        maxZoom: maxZoom,
        subdomains: subdomains,
      };

      var adminTileLayer = createLeafletTileLayer(tileUrl, adminTileOptions).addTo(leafMap);
      adminTileLayer.on("tileerror", function () {
        if (!leafMap._adminFallback) {
          leafMap._adminFallback = true;
          try {
            leafMap.removeLayer(adminTileLayer);
            L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
              attribution: 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS',
              maxZoom: 18,
              subdomains: [],
            }).addTo(leafMap);
          } catch (e) {}
        }
      });

      state.leaflet_map = leafMap;

      // Leaflet Map compatibility wrapper for state.map
      state.map = {
        center: {
          lat: function () {
            return leafMap.getCenter().lat;
          },
          lng: function () {
            return leafMap.getCenter().lng;
          },
        },
        zoom: zoom,
        setOptions: function () {
          wgm_applyAdminControlOptions();
        },
        setCenter: function (pos) {
          var pLat = typeof pos.lat === "function" ? pos.lat() : (pos.lat || pos[0]);
          var pLng = typeof pos.lng === "function" ? pos.lng() : (pos.lng || pos[1]);
          leafMap.setView([parseFloat(pLat), parseFloat(pLng)]);
        },
        panTo: function (pos) {
          var pLat = typeof pos.lat === "function" ? pos.lat() : (pos.lat || pos[0]);
          var pLng = typeof pos.lng === "function" ? pos.lng() : (pos.lng || pos[1]);
          leafMap.panTo([parseFloat(pLat), parseFloat(pLng)]);
        },
        setZoom: function (z) {
          leafMap.setZoom(z);
        },
        getZoom: function () {
          return leafMap.getZoom();
        },
        getCenter: function () {
          var c = leafMap.getCenter();
          return {
            lat: function () {
              return c.lat;
            },
            lng: function () {
              return c.lng;
            },
          };
        },
        fitBounds: function (bounds) {
          leafMap.fitBounds(bounds);
        },
        addListener: function (eventName, cb) {
          if (eventName === "center_changed") {
            leafMap.on("move", cb);
          } else if (eventName === "zoom_changed") {
            leafMap.on("zoomend", cb);
          } else if (eventName === "rightclick") {
            leafMap.on("contextmenu", function (e) {
              cb({
                latLng: {
                  lat: function () {
                    return e.latlng.lat;
                  },
                  lng: function () {
                    return e.latlng.lng;
                  },
                },
              });
            });
          } else {
            leafMap.on(eventName, cb);
          }
        },
      };

      // Synchronize form center and zoom on moveend / zoomend
      leafMap.on("moveend", function () {
        var c = leafMap.getCenter();
        $("#wpgmap_center_lat_lng").val(c.lat.toFixed(6) + "," + c.lng.toFixed(6));
      });
      leafMap.on("zoomend", function () {
        $("#wpgmap_map_zoom").val(leafMap.getZoom());
      });

      // Context menu & Click for marker creation
      leafMap.on("contextmenu", function (e) {
        var eventAdapter = {
          latLng: {
            lat: function () {
              return e.latlng.lat;
            },
            lng: function () {
              return e.latlng.lng;
            },
          },
        };
        generateMarkerInfoByRightClick(eventAdapter);
      });

      leafMap.on("click", function (e) {
        if ($(".add_new_marker_form").hasClass("wgm_active") && !state.new_marker) {
          var eventAdapter = {
            latLng: {
              lat: function () {
                return e.latlng.lat;
              },
              lng: function () {
                return e.latlng.lng;
              },
            },
          };
          generateMarkerInfoByRightClick(eventAdapter);
        }
      });

      // Address Autocomplete for Marker Form (Nominatim / LocationIQ)
      var markerAddressInput = document.getElementById("wpgmap_marker_address");
      if (markerAddressInput) {
        var activeGeocoder = wgm_get_active_geocoder();
        if (activeGeocoder && typeof activeGeocoder.initAutocomplete === "function") {
          activeGeocoder.initAutocomplete(markerAddressInput, {}, function (place) {
            var lat = null, lng = null;
            if (place && place.geometry && place.geometry.location) {
              lat = typeof place.geometry.location.lat === "function" ? place.geometry.location.lat() : place.geometry.location.lat;
              lng = typeof place.geometry.location.lng === "function" ? place.geometry.location.lng() : place.geometry.location.lng;
            } else if (place && place.lat !== undefined && place.lng !== undefined) {
              lat = typeof place.lat === "function" ? place.lat() : place.lat;
              lng = typeof place.lng === "function" ? place.lng() : place.lng;
            }
            if (lat === null || lng === null || isNaN(parseFloat(lat)) || isNaN(parseFloat(lng))) return;
            lat = parseFloat(lat);
            lng = parseFloat(lng);

            $("#wpgmap_marker_lat_lng").val(lat + "," + lng).trigger("change").trigger("input");

            var latLngObj = wgm_create_lat_lng_adapter(lat, lng);

            if (state.is_marker_edit) {
              if (state.existing_marker) state.existing_marker.setPosition(latLngObj);
            } else {
              if (state.new_marker) {
                state.new_marker.setPosition(latLngObj);
              } else {
                wgm_createMarkerAt(latLngObj);
              }
            }
            leafMap.panTo([lat, lng]);
          });
        }
      }

      // Search Box In-Canvas Autocomplete for Map Search (Nominatim / LocationIQ)
      var wgm_input = document.getElementById(input);
      if (wgm_input) {
        var searchControl = L.Control.extend({
          options: { position: "topleft" },
          onAdd: function () {
            var container = L.DomUtil.create("div", "wgm-leaflet-search-control");
            container.appendChild(wgm_input);
            $(wgm_input).show();
            L.DomEvent.disableClickPropagation(container);
            L.DomEvent.disableScrollPropagation(container);
            return container;
          }
        });
        new searchControl().addTo(leafMap);

        var activeGeocoder = wgm_get_active_geocoder();
        if (activeGeocoder && typeof activeGeocoder.initAutocomplete === "function") {
          activeGeocoder.initAutocomplete(wgm_input, {}, function (place) {
            var lat = null, lng = null;
            if (place && place.geometry && place.geometry.location) {
              lat = typeof place.geometry.location.lat === "function" ? place.geometry.location.lat() : place.geometry.location.lat;
              lng = typeof place.geometry.location.lng === "function" ? place.geometry.location.lng() : place.geometry.location.lng;
            } else if (place && place.lat !== undefined && place.lng !== undefined) {
              lat = typeof place.lat === "function" ? place.lat() : place.lat;
              lng = typeof place.lng === "function" ? place.lng() : place.lng;
            }
            if (lat === null || lng === null || isNaN(parseFloat(lat)) || isNaN(parseFloat(lng))) return;
            lat = parseFloat(lat);
            lng = parseFloat(lng);

            $("#wpgmap_latlng").val(lat + "," + lng);
            $("#wpgmap_center_lat_lng").val(lat + "," + lng);
            leafMap.setView([lat, lng], 14);
          });
        }
      }

      // Configure Admin Leaflet Controls (Zoom, Fullscreen, Scale)
      wgm_applyLeafletAdminControls(leafMap);

      // Load markers on map
      loadMarkersOnMap();

      setTimeout(function () {
        if (leafMap) leafMap.invalidateSize();
      }, 250);

      return;
    }

    if (typeof google === "undefined" || !google.maps) {
      console.warn("WGM: Google Maps API is not loaded.");
      return;
    }

    state.is_leaflet = false;
    var gmapSettings = wgm_setMapSettingsByMapType(
      map_type,
      center_lat,
      center_lng,
      zoom,
    );

    state.map = new google.maps.Map(mapDiv, gmapSettings);

    // Apply Admin Map Controls & Custom Positions
    wgm_applyAdminControlOptions(state.map);

    if (typeof wgm_theme_json !== "undefined" && wgm_theme_json.length > 0) {
      try {
        state.map.setOptions({ styles: JSON.parse(wgm_theme_json) });
      } catch (e) {
        console.error("WGM: Failed to parse theme JSON", e);
      }
    }

    // Address Autocomplete for Marker Form
    var markerAddressInput = document.getElementById("wpgmap_marker_address");
    if (markerAddressInput && google.maps.places) {
      var markerAutocomplete = new google.maps.places.Autocomplete(
        markerAddressInput,
      );
      markerAutocomplete.bindTo("bounds", state.map);
      markerAutocomplete.addListener("place_changed", function () {
        var place = markerAutocomplete.getPlace();
        if (!place.geometry) return;

        var lat = place.geometry.location.lat();
        var lng = place.geometry.location.lng();
        $("#wpgmap_marker_lat_lng").val(lat + "," + lng).trigger("change").trigger("input");

        var latLng = new google.maps.LatLng(lat, lng);
        if (state.is_marker_edit) {
          if (state.existing_marker) state.existing_marker.setPosition(latLng);
        } else {
          if (state.new_marker) {
            state.new_marker.setPosition(latLng);
          } else {
            wgm_createMarkerAt(latLng);
          }
        }
        state.map.panTo(latLng);
      });
    }

    google.maps.event.addListener(state.map, "rightclick", function (event) {
      generateMarkerInfoByRightClick(event);
    });

    var wgm_input = document.getElementById(input);
    if (wgm_input && google.maps.places) {
      var wgm_searchBox = new google.maps.places.SearchBox(wgm_input);
      state.map.controls[google.maps.ControlPosition.TOP_LEFT].push(wgm_input);

      state.map.addListener("bounds_changed", function () {
        wgm_searchBox.setBounds(state.map.getBounds());
      });

      wgm_searchBox.addListener("places_changed", function () {
        var wgm_places = wgm_searchBox.getPlaces();
        if (wgm_places.length === 0) return;

        var wgm_bounds = new google.maps.LatLngBounds();
        wgm_places.forEach(function (place) {
          if (!place.geometry) return;

          $("#wpgmap_latlng").val(
            place.geometry.location.lat() + "," + place.geometry.location.lng(),
          );

          if (place.geometry.viewport) {
            wgm_bounds.union(place.geometry.viewport);
          } else {
            wgm_bounds.extend(place.geometry.location);
          }
        });
        state.map.fitBounds(wgm_bounds);
      });
    }

    // Load Markers from Server
    loadMarkersOnMap();

    wgm_addMapListeners(state.map);
  };

  /**
   * Handle Right Click on Map to Create/Edit Marker
   */
  function generateMarkerInfoByRightClick(event) {
    if (!$(".add_new_marker_form").hasClass("wgm_active")) return false;

    if (state.new_marker) {
      alert("Please save current marker first!");
      return false;
    }

    var norm = wgm_normalize_lat_lng(event.latLng);
    var lat = norm ? norm.lat : (typeof event.latLng.lat === "function" ? event.latLng.lat() : event.latLng.lat);
    var lng = norm ? norm.lng : (typeof event.latLng.lng === "function" ? event.latLng.lng() : event.latLng.lng);

    var pos =
      !state.is_leaflet &&
      typeof google !== "undefined" &&
      google.maps &&
      typeof google.maps.LatLng === "function" &&
      norm
        ? new google.maps.LatLng(norm.lat, norm.lng)
        : norm || event.latLng;

    var baseOptions = {
      position: pos,
      draggable: true,
      map: state.map,
      animation:
        typeof google !== "undefined" && google.maps && google.maps.Animation
          ? google.maps.Animation.DROP
          : undefined,
    };

    if (state.is_marker_edit) {
      if (
        state.existing_marker &&
        typeof state.existing_marker.setMap === "function"
      ) {
        state.existing_marker.setMap(null);
      }

      state.existing_marker = wgm_create_admin_marker(baseOptions);
      if (!state.existing_marker) return;

      window.wgm_generate_infowindow();

      if (typeof state.existing_marker.addListener === "function") {
        state.existing_marker.addListener("click", function () {
          if (state.existing_marker_infowindow) {
            var isOpen = !!state.existing_marker_infowindow.getMap();
            wgm_close_all_infowindows();
            if (!isOpen) {
              state.existing_marker_infowindow.open({
                map: state.map,
                anchor: state.existing_marker,
                shouldFocus: false,
              });
            }
          }
        });
      }

      if (state.existing_marker_infowindow) {
        wgm_close_all_infowindows();
        state.existing_marker_infowindow.open({
          map: state.map,
          anchor: state.existing_marker,
          shouldFocus: false,
        });
      }
      wgm_addMarkerDragendListener(state.existing_marker);
    } else {
      wgm_createMarkerAt(pos);
    }

    $("#wpgmap_marker_lat_lng").val(lat + "," + lng);
    wgm_reverse_geocode(event.latLng);
  }

  /**
   * Set content for TinyMCE editor or Textarea
   *
   * @param {string} content
   * @param {string} editor_id
   * @param {string} textarea_id
   */
  /**
   * Set content for TinyMCE editor or Textarea
   *
   * @param {string} content
   * @param {string} editor_id
   * @param {string} textarea_id
   */
  function tmce_setContent(content, editor_id, textarea_id) {
    if (typeof editor_id == "undefined") {
      editor_id = wpActiveEditor;
    }
    if (typeof textarea_id == "undefined") {
      textarea_id = editor_id;
    }
    if (content === null || typeof content === "undefined") {
      content = "";
    }

    if (
      jQuery("#wp-" + editor_id + "-wrap").hasClass("tmce-active") &&
      tinyMCE.get(editor_id)
    ) {
      content = content.replace(/&gt;/g, ">").replace(/&lt;/g, "<");
      return tinyMCE.get(editor_id).setContent(content);
    } else {
      return jQuery("#" + textarea_id).val(content);
    }
  }
  window.tmce_setContent = tmce_setContent;

  /**
   * Get content from TinyMCE editor or Textarea
   *
   * @param {string} editor_id
   * @param {string} textarea_id
   */
  function tmce_getContent(editor_id, textarea_id) {
    if (typeof editor_id == "undefined") {
      editor_id = wpActiveEditor;
    }
    if (typeof textarea_id == "undefined") {
      textarea_id = editor_id;
    }

    if (
      jQuery("#wp-" + editor_id + "-wrap").hasClass("tmce-active") &&
      tinyMCE.get(editor_id)
    ) {
      return tinyMCE.get(editor_id).getContent();
    } else {
      return jQuery("#" + textarea_id).val();
    }
  }
  window.tmce_getContent = tmce_getContent;

  /**
   * Change current marker icon
   */
  window.wpgmapChangeCurrentMarkerIcon = function (elem) {
    if (!elem || !elem.src) return;
    var icon_url = elem.src;
    $("#wpgmap_marker_icon").val(icon_url);
    $("#wpgmap_marker_icon_preview").attr("src", icon_url);
    $("#TB_closeWindowButton").click();

    if (state.is_marker_edit) {
      if (state.existing_marker) state.existing_marker.setIcon(icon_url);
    } else {
      if (state.new_marker) state.new_marker.setIcon(icon_url);
    }
  };

  /**
   * Document Ready Handler
   */
  jQuery(document).ready(function ($) {
    // Adapt UI according to initial map engine
    wgm_update_engine_ui();

    // Initialize Select2
    if ($.fn.select2) {
      $(".wgm-select2").select2({
        placeholder: "Select categories",
        allowClear: true,
        width: "100%",
      });
    }
    /**
     * On zoom level change, render map with new zoom level LIVE
     *
     * @since 1.0.0
     */
    $(document.body)
      .find("#wpgmap_map_zoom")
      .on("keyup", function (element) {
        // var point = wgm_marker1.getPosition(); // Get marker position
        if (state.map) {
          state.map.panTo(state.map.center); // Pan map to that position
          var current_zoom = parseInt(
            document.getElementById("wpgmap_map_zoom").value,
          );
          if (!isNaN(current_zoom)) {
            setTimeout(function () {
              state.map.setZoom(current_zoom);
            }, 900); // Zoom in after 900 ms
          }
        }
      });

    /**
     * On marker lat_lng field input/change, update pin location and pan map LIVE
     * @since 1.9.9
     */
    $(document.body).on("input change", "#wpgmap_marker_lat_lng", function () {
      var val = $(this).val();
      if (!val) return;
      var norm = wgm_extract_coord(val);
      if (!norm) return;

      var adapter = wgm_create_lat_lng_adapter(norm.lat, norm.lng);

      if (state.is_marker_edit && state.existing_marker) {
        state.existing_marker.setPosition(adapter);
      } else if (state.new_marker) {
        state.new_marker.setPosition(adapter);
      } else if (typeof wgm_createMarkerAt === "function") {
        wgm_createMarkerAt(adapter);
      }

      if (state.is_azure && state.azure_map) {
        state.azure_map.setCamera({ center: [norm.lng, norm.lat], type: "ease" });
      } else if (state.is_leaflet && state.leaflet_map) {
        state.leaflet_map.panTo([norm.lat, norm.lng]);
      } else if (state.map && typeof state.map.panTo === "function") {
        state.map.panTo(adapter.toGoogle());
      }
    });

    /**
     * On title field text change, update map title LIVE
     *
     * @since 1.0.0
     */
    $(document.body)
      .find("#wpgmap_title")
      .on("keyup", function (element) {
        var _wpgmap_title = $(this).val();
        $("#wpgmap_heading_preview")
          .css({ display: "block" })
          .html(
            _wpgmap_title
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;")
              .replace(/'/g, "&#039;"),
          );
      });

    /**
     * On map type change, render different types of map LIVE
     *
     * @since 1.0.0
     */
    $(document.body)
      .find("#wpgmap_map_type")
      .on("change", function (element) {
        // wgm_marker1.setMap(null);
        var map_type = $(this).val();
        if (state.map && !state.is_leaflet && typeof state.map.setMapTypeId === "function") {
          state.map.setMapTypeId(map_type.toLowerCase());
        }
      });

    /**
     * Live Map Engine Switching in Admin Editor
     */
    $(document.body).on("change", "#wpgmap_map_engine", function () {
      var centerVal =
        $("#wpgmap_center_lat_lng").val() ||
        $("#wpgmap_latlng").val() ||
        "40.7336,-74.0279";
      var parts = centerVal.split(",");
      var lat = parseFloat(parts[0]) || 40.7336;
      var lng = parseFloat(parts[1]) || -74.0279;
      var zoom = parseInt($("#wpgmap_map_zoom").val(), 10) || 10;
      var mapType = $("#wpgmap_map_type").val() || "ROADMAP";

      wgm_destroy_current_map();
      window.wgm_initAutocomplete(
        "wgm_map",
        "wgm_pac_input",
        lat,
        lng,
        mapType,
        zoom,
      );
      wgm_update_engine_ui();
    });

    /**
     * Live Map Style Switching for Stadia, MapTiler, LocationIQ & Azure in Admin Editor
     */
    $(document.body).on("change", "#wpgmap_stadia_style, #wpgmap_maptiler_style, #wpgmap_locationiq_style, #wpgmap_azure_style", function () {
      var centerVal =
        $("#wpgmap_center_lat_lng").val() ||
        $("#wpgmap_latlng").val() ||
        "40.7336,-74.0279";
      var parts = centerVal.split(",");
      var lat = parseFloat(parts[0]) || 40.7336;
      var lng = parseFloat(parts[1]) || -74.0279;
      var zoom = parseInt($("#wpgmap_map_zoom").val(), 10) || 10;
      var mapType = $("#wpgmap_map_type").val() || "ROADMAP";

      wgm_destroy_current_map();
      window.wgm_initAutocomplete(
        "wgm_map",
        "wgm_pac_input",
        lat,
        lng,
        mapType,
        zoom,
      );
      wgm_update_engine_ui();
    });

    /**
     * On map theme presets change, render different types of map based on theme
     *
     * @since 1.8.6
     */
    $(document.body)
      .find("#wpgmap_map_theme")
      .on("change", function (element) {
        if (state.map && !state.is_leaflet && typeof state.map.setOptions === "function") {
          var val = $(this).val();
          if (val) {
            try {
              var wgm_theme_json = JSON.parse(val);
              state.map.setOptions({ styles: wgm_theme_json });
              $(document.body).find("#wgm_theme_json").val(val);
            } catch (e) {
              console.error("Invalid theme JSON");
            }
          }
        }
      });

    /**
     * On map theme presets JSON blur, render different types of map based on theme
     *
     * @since 1.8.6
     */
    $(document.body)
      .find("#wgm_theme_json")
      .on("blur", function (element) {
        if (state.map) {
          var val = $(this).val();
          if (val) {
            try {
              var wgm_theme_json = JSON.parse(val);
              state.map.setOptions({ styles: wgm_theme_json });
            } catch (e) {
              console.error("Invalid theme JSON");
            }
          }
        }
      });

    /**
     * On Advanced Map Controls change (enable/disable or position), update admin preview map LIVE
     */
    $(document.body).on("change", "#wgm-map-controls-container select", function () {
      if (state.map) {
        wgm_applyAdminControlOptions(state.map);
      }
    });

    /**
     * Rendering tab contents
     *
     * @since 1.0.0
     */
    $(document.body)
      .find(".wgm_wpgmap_tab li")
      .on("click", function (e) {
        e.preventDefault();
        $(".wgm_wpgmap_tab li").removeClass("active");
        $(this).addClass("active");

        $(".wp-gmap-tab-contents").addClass("hidden");
        var wpgmap_id = $(this).attr("id");
        $("." + wpgmap_id).removeClass("hidden");
        if (wpgmap_id === "wgm_gmap_markers") {
          $(".wgm_gmap_marker_list").css("display", "block");
          $(".add_new_marker_form").css("display", "none");
        } else {
          $(".wgm_gmap_marker_list").css("display", "none");
        }
      });

    // ========================================For Media Upload in Marker===================================
    $("#wpgmap_upload_marker_icon").click(function () {
      var custom_uploader;
      if (custom_uploader) {
        custom_uploader.open();
        return;
      }

      custom_uploader = wp.media.frames.file_frame = wp.media({
        title: "Choose Image",
        button: {
          text: "Choose Image",
        },
        multiple: false,
      });

      custom_uploader.on("select", function () {
        var attachment = custom_uploader
          .state()
          .get("selection")
          .first()
          .toJSON();

        var data = {
          action: "wpgmapembed_save_marker_icon",
          _wpnonce: wgm_l.nonces.wpgmapembed_save_marker_icon,
          data: {
            icon_url: attachment.url,
          },
        };

        $.post(ajaxurl, data, function (response) {
          try {
            if (typeof response === "string") {
              response = JSON.parse(response);
            }
          } catch (e) {
            console.error("Failed to parse response", e);
            return;
          }

          $(document.body).find("#wpgmap_marker_icon").val(response.icon_url);
          $(document.body)
            .find("#wpgmap_marker_icon_preview")
            .attr("src", response.icon_url);
          var elm = {};
          elm.src = response.icon_url;
          wpgmapChangeCurrentMarkerIcon(elm);
        }).fail(function (xhr, status, error) {
          alert("Failed to save marker icon: " + error);
        });
      });

      // Open the uploader dialog
      custom_uploader.open();
    });

    // ========================================For Media Upload in Marker Image===================================
    $("#wpgmap_upload_marker_image").click(function (e) {
      e.preventDefault();

      // Check if this is a premium feature
      if ($(this).hasClass("wgm_enable_premium")) {
        return; // Let the common.js handler show the premium notice
      }

      var custom_uploader;
      if (custom_uploader) {
        custom_uploader.open();
        return;
      }

      custom_uploader = wp.media.frames.file_frame = wp.media({
        title: "Choose Marker Image",
        button: {
          text: "Choose Image",
        },
        multiple: false,
      });

      custom_uploader.on("select", function () {
        var attachment = custom_uploader
          .state()
          .get("selection")
          .first()
          .toJSON();

        $(document.body).find("#wpgmap_marker_image").val(attachment.url);
        $(document.body)
          .find("#wpgmap_marker_image_preview")
          .attr("src", attachment.url)
          .show();
        $(document.body).find("#wpgmap_remove_marker_image").show();
      });

      // Open the uploader dialog
      custom_uploader.open();
    });

    // ==============================
    // Create 'keyup_event' tinymce plugin
    if (
      typeof tinymce !== "undefined" &&
      tinymce.PluginManager &&
      typeof tinymce.PluginManager.add === "function"
    ) {
      tinymce.PluginManager.add("keyup_event", function (editor, _url) {
        if (editor.id === "wpgmap_marker_desc") {
          // Create keyup event
          editor.on("keyup", function () {
            wgm_generate_infowindow();
          });
        }
      });
    }

    $("#wpgmap_marker_name,#wpgmap_marker_desc").on(
      "keyup",
      function (element) {
        wgm_generate_infowindow();
      },
    );

    $("#wpgmap_marker_link").on("blur", function () {
      var url = $(this).val();
      if (state.is_marker_edit) {
        if (state.existing_marker) {
          state.existing_marker.url = url;
          if (typeof google !== "undefined" && google.maps && google.maps.event) {
            google.maps.event.clearListeners(state.existing_marker, "click");
          } else if (state.existing_marker.off) {
            state.existing_marker.off("click");
          }
          state.existing_marker.addListener("click", function () {
            var target = $("#wpgmap_marker_link_new_tab").is(":checked")
              ? "_blank"
              : "_self";
            window.open(this.url, target);
          });
        }
      } else {
        if (state.new_marker) {
          state.new_marker.url = url;
          if (typeof google !== "undefined" && google.maps && google.maps.event) {
            google.maps.event.clearListeners(state.new_marker, "click");
          } else if (state.new_marker.off) {
            state.new_marker.off("click");
          }
          state.new_marker.addListener("click", function () {
            var target = $("#wpgmap_marker_link_new_tab").is(":checked")
              ? "_blank"
              : "_self";
            window.open(this.url, target);
          });
        }
      }
    });

    function generateMarkersListView() {
      $("#wgm_gmap_marker_list").DataTable().ajax.reload();
    }

    // Marker delete
    $(document.body).on("click", ".wpgmap_marker_trash", function (e) {
      e.preventDefault();
      var $parent = $(this).closest("tr");
      $parent.find(".spinner").css("visibility", "visible");

      if (confirm("Are you sure to delete?")) {
        var marker_id = $(this).attr("map_marker_id");
        var ajaxData = {
          action: "wpgmapembed_delete_marker",
          _wpnonce: wgm_l.nonces.wpgmapembed_delete_marker,
          data: { marker_id: marker_id },
        };

        $.post(ajaxurl, ajaxData, function (response) {
          try {
            if (typeof response === "string") response = JSON.parse(response);
          } catch (err) {
            console.error("WGM: Invalid delete response", err);
            $parent.find(".spinner").css("visibility", "hidden");
            return;
          }

          generateMarkersListView();
          $parent.find(".spinner").css("visibility", "hidden");
          if (state.current_markers[parseInt(marker_id, 10)]) {
            state.current_markers[parseInt(marker_id, 10)].setMap(null);
          }
          $("#marker_success").html("Marker removed successfully.");
          state.no_of_markers--;

          if (state.no_of_markers === 0 && wgm_l.is_premium_user !== "1") {
            $(".add_new_marker_btn_area .add_new_marker").css({ opacity: 1 });
            $(".add_new_marker_btn_area .wgm-pro-label").hide();
          }
        }).fail(function (xhr, status, error) {
          $parent.find(".spinner").css("visibility", "hidden");
          alert("Failed to delete marker: " + error);
        });
      } else {
        $parent.find(".spinner").css("visibility", "hidden");
      }
    });

    // Marker view
    $(document.body).on("click", ".wpgmap_marker_view", function (e) {
      e.preventDefault();
      var id = $(this).attr("map_marker_id");
      var marker = state.current_markers[id];
      if (marker && state.map) {
        state.map.panTo(marker.getPosition());
      }
    });

    // Generic Marker Data Loader
    function wgm_load_marker_data(marker_id, $spinner_context) {
      if ($spinner_context) {
        $spinner_context.css("visibility", "visible");
      }

      state.is_marker_edit = true;
      state.existing_marker = state.current_markers[marker_id];

      var ajaxData = {
        action: "wpgmapembed_get_marker_data_by_marker_id",
        _wpnonce: wgm_l.nonces.wpgmapembed_get_marker_data_by_marker_id,
        data: { marker_id: marker_id },
      };

      $.post(ajaxurl, ajaxData, function (response) {
        try {
          if (typeof response === "string") response = JSON.parse(response);
        } catch (err) {
          console.error("WGM: Invalid marker data response", err);
          if ($spinner_context) {
            $spinner_context.css("visibility", "hidden");
          }
          return;
        }

        $("#wpgmap_marker_name").val(response.marker_name);
        $("#wpgmap_marker_address").val(response.address);
        $("#wpgmap_marker_lat_lng").val(response.lat_lng);
        $("#wpgmap_marker_link").val(response.marker_link);
        $("#wpgmap_marker_icon").val(response.icon);
        $("#wpgmap_marker_image").val(response.marker_image);

        if (response.marker_image) {
          $("#wpgmap_marker_image_preview")
            .attr("src", response.marker_image)
            .show();
          $("#wpgmap_remove_marker_image").show();
        } else {
          $("#wpgmap_marker_image_preview").hide();
          $("#wpgmap_remove_marker_image").hide();
        }

        if (response.have_marker_link === "1") {
          $("#wpgmap_marker_link_area").show();
        } else {
          $("#wpgmap_marker_link_area").hide();
        }

        $("#wpgmap_marker_link_new_tab").prop(
          "checked",
          response.marker_link_new_tab === "1",
        );
        $("#wpgmap_marker_animation").val(response.animation);

        if (response.category_id) {
          var selectedCats = response.category_id.toString().split(",");
          $("#wpgmap_marker_category").val(selectedCats).trigger("change");
        } else {
          $("#wpgmap_marker_category").val([]).trigger("change");
        }

        $("#wpgmap_marker_infowindow_show")
          .val(response.show_desc_by_default)
          .change();
        $("#wpgmap_have_marker_link").val(response.have_marker_link).change();

        $(".wpgmap_marker_add,.wpgmap_marker_update").attr(
          "markerid",
          marker_id,
        );
        $(".wpgmap_marker_add")
          .removeClass("wpgmap_marker_add")
          .addClass("wpgmap_marker_update")
          .css("background-color", "#00a2f3")
          .html(
            '<i class="dashicons dashicons-location" style="line-height: 1.6;"></i><b>Update Marker</b>',
          );

        tmce_setContent(
          response.marker_desc,
          "wpgmap_marker_desc",
          "wpgmap_marker_desc",
        );

        if ($spinner_context) {
          $spinner_context.css("visibility", "hidden");
        }

        // Switch to General tab or show form based on context
        $(".wgm_wpgmap_tab li").removeClass("active");
        $("#wgm_gmap_markers").addClass("active");

        $(".wp-gmap-tab-contents").addClass("hidden");
        $(".wgm_gmap_markers").removeClass("hidden");

        $(".add_new_marker_form").show();
        $(".wgm_gmap_marker_list").hide();
        $("#marker_errors,#marker_success").html("");
        $("#wpgmap_marker_icon_preview").attr("src", response.icon);

        if (state.existing_marker) {
          state.map.panTo(state.existing_marker.getPosition());
          state.existing_marker.setDraggable(true);
          wgm_addMarkerDragendListener(state.existing_marker);
        }

        state.existing_marker_infowindow = wgm_create_admin_infowindow({
          content:
            '<p class="info_content_title" style="font-size:16px;font-weight:bold;">' +
            response.marker_name +
            "</p>" +
            response.address,
        });
      }).fail(function (xhr, status, error) {
        if ($spinner_context) {
          $spinner_context.css("visibility", "hidden");
        }
        alert("Failed to load marker data: " + error);
      });
    }

    // Marker Edit via List
    $(document.body).on("click", ".wpgmap_marker_edit", function (e) {
      e.preventDefault();
      var $parent = $(this).closest("tr");
      var marker_id = $(this).attr("map_marker_id");
      wgm_load_marker_data(marker_id, $parent.find(".spinner"));
    });

    // Marker Edit via InfoWindow
    $(document.body).on("click", ".wgm_marker_edit_iw", function (e) {
      e.preventDefault();
      var marker_id = $(this).data("markerid");
      wgm_load_marker_data(marker_id, null);
    });
  });
})(jQuery);
